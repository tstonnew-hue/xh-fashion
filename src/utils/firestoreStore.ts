import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  Category,
  CustomerUser,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  Product,
  StoreSettings,
} from '../types';
import {
  computeCustomerKey,
  computeEmailHash,
  computePhoneHash,
  decryptAesGcm,
  decryptCustomerOrderPii,
  decryptHybridForAdmin,
  deriveAesKeyFromSecret,
  encryptAesGcm,
  encryptCustomerOrderPii,
  encryptHybridForAdmin,
  generateAdminRsaKeypair,
  importRsaPrivateKey,
  normalizeDigits,
  randomHex,
  sha256Hex,
} from './cloudCrypto';
import { handleFirestoreError, OperationType } from './firestoreErrors';
import {
  DBBL_ACCOUNT_DEFAULT,
  STARTER_CATEGORIES,
  STARTER_PRODUCTS,
} from '../data/starterCatalog';
import { generateSafeId, isSafeUrl } from './format';

export interface AdminSession {
  verifier: string;
  privateKey: CryptoKey;
}

interface OrderEncryptedPii {
  customerName: string;
  phone: string;
  address: string;
  email: string;
  transactionId: string;
}

function addAdminProof(
  batch: ReturnType<typeof writeBatch>,
  verifier: string,
) {
  batch.set(doc(db, 'adminProofs', 'current'), {
    verifier,
    ts: serverTimestamp(),
  });
}

function getMillis(val: unknown): number {
  if (!val) return 0;
  if (val instanceof Date) return val.getTime();
  if (
    typeof val === 'object' &&
    val !== null &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().getTime();
  }
  if (typeof val === 'number') return val;
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

export async function fetchStorefrontFromFirestore(
  defaultSettings: StoreSettings,
): Promise<{
  products: Product[];
  categories: Category[];
  settings: StoreSettings;
}> {
  try {
    const [prodSnap, catSnap, settingsSnap] = await Promise.all([
      getDocs(query(collection(db, 'products'), limit(200))),
      getDocs(query(collection(db, 'categories'), limit(50))),
      getDoc(doc(db, 'settings', 'store')),
    ]);

    const products: Product[] = prodSnap.empty
      ? STARTER_PRODUCTS
      : prodSnap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Product, 'id'>),
          }))
          .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));

    const categories: Category[] = catSnap.empty
      ? STARTER_CATEGORIES
      : catSnap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Category, 'id'>),
          }))
          .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

    const rawSettings = settingsSnap.exists()
      ? (settingsSnap.data() as Partial<StoreSettings>)
      : null;

    const settings: StoreSettings = rawSettings
      ? {
          ...defaultSettings,
          ...rawSettings,
          dbblAccountNumber:
            rawSettings.dbblAccountNumber || DBBL_ACCOUNT_DEFAULT,
          popupProductIds: Array.isArray(rawSettings.popupProductIds)
            ? rawSettings.popupProductIds
            : defaultSettings.popupProductIds,
          sectionOrder:
            Array.isArray(rawSettings.sectionOrder) &&
            rawSettings.sectionOrder.length > 0
              ? rawSettings.sectionOrder
              : defaultSettings.sectionOrder,
          sectionVisibility: {
            ...defaultSettings.sectionVisibility,
            ...(rawSettings.sectionVisibility || {}),
          },
          sectionTitles: {
            ...defaultSettings.sectionTitles,
            ...(rawSettings.sectionTitles || {}),
          },
          editorialPosts: Array.isArray(rawSettings.editorialPosts)
            ? rawSettings.editorialPosts
            : defaultSettings.editorialPosts,
        }
      : defaultSettings;

    return { products, categories, settings };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'products');
  }
}

export async function getAdminGateStatus(): Promise<{
  configured: boolean;
}> {
  try {
    const snap = await getDoc(doc(db, 'adminGate', 'public'));
    return { configured: snap.exists() };
  } catch {
    return { configured: true };
  }
}

export async function claimAdminPinInFirestore(
  rawPin: string,
): Promise<AdminSession> {
  const pin = normalizeDigits(rawPin);
  if (pin.length < 4 || pin.length > 20) {
    throw new Error('Access code must be between 4 and 20 characters.');
  }

  const salt = randomHex(16);
  const verifier = await sha256Hex(`${salt}:${pin}`);
  const { publicKeyJwk, privateKeyJwk } = await generateAdminRsaKeypair();
  const aesKey = await deriveAesKeyFromSecret(pin, salt);
  const encrypted = await encryptAesGcm(privateKeyJwk, aesKey);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'adminGate', 'public'), {
      salt,
      rsaPublicKeyJwk: publicKeyJwk,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'adminGate', 'secret'), {
      verifier,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'adminVault', verifier), {
      encryptedPrivateKey: encrypted.cipher,
      iv: encrypted.iv,
      createdAt: serverTimestamp(),
    });
    await batch.commit();

    const privateKey = await importRsaPrivateKey(privateKeyJwk);
    return { verifier, privateKey };
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.toLowerCase().includes('permission')) {
      throw new Error('Access code is already configured.');
    }
    throw err;
  }
}

export async function verifyAdminPinInFirestore(
  rawPin: string,
): Promise<AdminSession> {
  const pin = normalizeDigits(rawPin);
  if (!pin || pin.length > 32) {
    throw new Error('Invalid access code.');
  }

  let publicSnap;
  try {
    publicSnap = await getDoc(doc(db, 'adminGate', 'public'));
  } catch {
    throw new Error('Unable to reach cloud security service.');
  }

  if (!publicSnap.exists()) {
    throw new Error('Access code is not initialized yet.');
  }

  const { salt } = publicSnap.data() as { salt?: string };
  if (!salt) {
    throw new Error('Security gate configuration is incomplete.');
  }

  const verifier = await sha256Hex(`${salt}:${pin}`);

  try {
    await setDoc(doc(db, 'adminProofs', 'current'), {
      verifier,
      ts: serverTimestamp(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : '';
    if (msg.includes('permission') || msg.includes('insufficient')) {
      throw new Error('Incorrect access code.');
    }
    throw new Error('Unable to verify access code.');
  }

  const vaultSnap = await getDoc(doc(db, 'adminVault', verifier));
  if (!vaultSnap.exists()) {
    throw new Error('Admin vault missing.');
  }
  const { encryptedPrivateKey, iv } = vaultSnap.data() as {
    encryptedPrivateKey: string;
    iv: string;
  };
  const aesKey = await deriveAesKeyFromSecret(pin, salt);
  const privateKeyJwk = await decryptAesGcm(encryptedPrivateKey, iv, aesKey);
  const privateKey = await importRsaPrivateKey(privateKeyJwk);
  return { verifier, privateKey };
}

export async function saveProductInFirestore(
  session: AdminSession,
  input: {
    name: string;
    category: string;
    price: number;
    oldPrice: number | null;
    discount: number;
    description: string;
    sizes: string[];
    colors: string[];
    images: string[];
    stock: number;
    featured: boolean;
    newArrival: boolean;
    onSale: boolean;
  },
  existingId?: string,
): Promise<string> {
  const productId = existingId || generateSafeId('prod');
  const cleanPayload = {
    name: input.name.trim().slice(0, 160),
    category: input.category.trim().slice(0, 80),
    price: Math.max(0, Number(input.price) || 0),
    oldPrice:
      input.oldPrice !== null && input.oldPrice !== undefined
        ? Math.max(0, Number(input.oldPrice) || 0)
        : null,
    discount: Math.max(0, Math.min(99, Math.round(Number(input.discount) || 0))),
    description: input.description.trim().slice(0, 4000),
    sizes: input.sizes.map(String).slice(0, 15),
    colors: input.colors.map(String).slice(0, 15),
    images: input.images.filter((u) => isSafeUrl(u)).slice(0, 10),
    stock: Math.max(0, Math.round(Number(input.stock) || 0)),
    featured: Boolean(input.featured),
    newArrival: Boolean(input.newArrival),
    onSale: Boolean(input.onSale),
  };

  try {
    const batch = writeBatch(db);
    addAdminProof(batch, session.verifier);
    const ref = doc(db, 'products', productId);
    if (existingId) {
      batch.update(ref, {
        ...cleanPayload,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(ref, {
        ...cleanPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return productId;
  } catch (err) {
    handleFirestoreError(
      err,
      existingId ? OperationType.UPDATE : OperationType.CREATE,
      `products/${productId}`,
    );
  }
}

export async function deleteProductInFirestore(
  session: AdminSession,
  productId: string,
  currentSettings: StoreSettings,
): Promise<void> {
  try {
    const batch = writeBatch(db);
    addAdminProof(batch, session.verifier);
    batch.delete(doc(db, 'products', productId));
    if (currentSettings.popupProductIds?.includes(productId)) {
      const nextPopupIds = currentSettings.popupProductIds.filter(
        (id) => id !== productId,
      );
      batch.set(
        doc(db, 'settings', 'store'),
        {
          ...stripSettingsForFirestore(currentSettings),
          popupProductIds: nextPopupIds,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
  }
}

export async function saveCategoryInFirestore(
  session: AdminSession,
  input: {
    name: string;
    slug: string;
    imageUrl: string;
    sortOrder: number;
  },
  existingId?: string,
): Promise<string> {
  const categoryId = existingId || generateSafeId('cat');
  const cleanPayload = {
    name: input.name.trim().slice(0, 80),
    slug: input.slug.trim().slice(0, 80),
    imageUrl: isSafeUrl(input.imageUrl) ? input.imageUrl.trim() : '',
    sortOrder: Math.max(0, Math.round(Number(input.sortOrder) || 0)),
  };

  try {
    const batch = writeBatch(db);
    addAdminProof(batch, session.verifier);
    const ref = doc(db, 'categories', categoryId);
    if (existingId) {
      batch.update(ref, {
        ...cleanPayload,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(ref, {
        ...cleanPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return categoryId;
  } catch (err) {
    handleFirestoreError(
      err,
      existingId ? OperationType.UPDATE : OperationType.CREATE,
      `categories/${categoryId}`,
    );
  }
}

export async function deleteCategoryInFirestore(
  session: AdminSession,
  categoryId: string,
): Promise<void> {
  try {
    const batch = writeBatch(db);
    addAdminProof(batch, session.verifier);
    batch.delete(doc(db, 'categories', categoryId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `categories/${categoryId}`);
  }
}

function stripSettingsForFirestore(
  merged: StoreSettings,
): Omit<StoreSettings, 'updatedAt'> {
  return {
    deliveryCharge: Math.max(0, Number(merged.deliveryCharge) || 0),
    freeShippingThreshold: Math.max(
      0,
      Number(merged.freeShippingThreshold) || 0,
    ),
    dbblAccountNumber: String(
      merged.dbblAccountNumber || DBBL_ACCOUNT_DEFAULT,
    ).slice(0, 80),
    dbblAccountName: String(merged.dbblAccountName || '').slice(0, 120),
    bannerImages: Array.isArray(merged.bannerImages)
      ? merged.bannerImages.filter((u) => isSafeUrl(u)).slice(0, 6)
      : [],
    heroTitle: String(merged.heroTitle || '').slice(0, 160),
    heroSubtitle: String(merged.heroSubtitle || '').slice(0, 320),
    announcementText: String(merged.announcementText || '').slice(0, 200),
    contactPhone: String(merged.contactPhone || '').slice(0, 40),
    contactEmail: String(merged.contactEmail || '').slice(0, 160),
    contactAddress: String(merged.contactAddress || '').slice(0, 240),
    popupEnabled: Boolean(merged.popupEnabled),
    popupIntervalSeconds: Math.max(
      5,
      Math.min(3600, Math.round(Number(merged.popupIntervalSeconds) || 20)),
    ),
    popupDurationSeconds: Math.max(
      3,
      Math.min(120, Math.round(Number(merged.popupDurationSeconds) || 10)),
    ),
    popupTitle: String(merged.popupTitle || 'High-Demand Flash Offer').slice(
      0,
      80,
    ),
    popupOfferText: String(merged.popupOfferText || '').slice(0, 120),
    popupCountdownMinutes: Math.max(
      0,
      Math.min(1440, Math.round(Number(merged.popupCountdownMinutes) || 0)),
    ),
    popupAnimation: merged.popupAnimation || 'slide-up',
    popupProductIds: Array.isArray(merged.popupProductIds)
      ? merged.popupProductIds.map(String).slice(0, 20)
      : [],
    themePreset: merged.themePreset || 'navy',
    themeBgColor: String(merged.themeBgColor || '#0B132B').slice(0, 16),
    themeSurfaceColor: String(merged.themeSurfaceColor || '#141F3D').slice(
      0,
      16,
    ),
    themeAccentColor: String(merged.themeAccentColor || '#EC4899').slice(0, 16),
    themeTextColor: String(merged.themeTextColor || '#F8FAFC').slice(0, 16),
    heroLayout: merged.heroLayout || 'split-right',
    sectionOrder: Array.isArray(merged.sectionOrder)
      ? merged.sectionOrder.slice(0, 10)
      : [
          'hero',
          'categories',
          'featured',
          'promoPost',
          'newArrivals',
          'saleItems',
        ],
    sectionVisibility: merged.sectionVisibility || {
      hero: true,
      categories: true,
      featured: true,
      promoPost: true,
      newArrivals: true,
      saleItems: true,
    },
    sectionTitles: merged.sectionTitles || {
      categories: 'Shop by Category',
      featured: 'Featured & High-Demand',
      promoPost: 'Style Stories & Lookbook',
      newArrivals: 'New Arrivals',
      saleItems: 'Special Offers',
    },
    editorialPosts: Array.isArray(merged.editorialPosts)
      ? merged.editorialPosts.slice(0, 6).map((p) => ({
          id: String(p.id || generateSafeId('post')).slice(0, 60),
          tag: String(p.tag || 'Editorial').slice(0, 40),
          title: String(p.title || '').slice(0, 140),
          body: String(p.body || '').slice(0, 500),
          imageUrl: isSafeUrl(p.imageUrl) ? p.imageUrl.trim() : '',
          ctaLabel: String(p.ctaLabel || 'Explore').slice(0, 40),
          ctaLink:
            typeof p.ctaLink === 'string' && p.ctaLink.startsWith('/')
              ? p.ctaLink.slice(0, 160)
              : '/shop',
        }))
      : [],
  };
}

export async function saveSettingsInFirestore(
  session: AdminSession,
  patch: Partial<StoreSettings>,
  currentSettings: StoreSettings,
): Promise<void> {
  const merged: StoreSettings = {
    ...currentSettings,
    ...patch,
  };
  const clean = stripSettingsForFirestore(merged);

  try {
    const batch = writeBatch(db);
    addAdminProof(batch, session.verifier);
    batch.set(doc(db, 'settings', 'store'), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/store');
  }
}

export async function placeOrderInFirestore(input: {
  orderId: string;
  orderNumber: string;
  customerId?: string;
  customerName: string;
  phone: string;
  address: string;
  email: string;
  paymentMethod: PaymentMethod;
  transactionId: string;
  items: OrderItem[];
  subtotal: number;
  deliveryCharge: number;
  total: number;
}): Promise<{ id: string; orderNumber: string; total: number }> {
  const publicSnap = await getDoc(doc(db, 'adminGate', 'public'));
  if (!publicSnap.exists()) {
    throw new Error('Store checkout security key is not initialized yet.');
  }
  const { rsaPublicKeyJwk } = publicSnap.data() as {
    rsaPublicKeyJwk?: string;
  };
  if (!rsaPublicKeyJwk) {
    throw new Error('Store checkout security key is missing.');
  }

  const cleanPhone = normalizeDigits(input.phone).replace(/[\s-]/g, '');
  const piiPayload: OrderEncryptedPii = {
    customerName: input.customerName.trim().slice(0, 120),
    phone: cleanPhone,
    address: input.address.trim().slice(0, 500),
    email: input.email.trim().slice(0, 160),
    transactionId:
      input.paymentMethod === 'DBBL'
        ? input.transactionId.trim().slice(0, 120)
        : '',
  };
  const piiJson = JSON.stringify(piiPayload);

  const [phoneHash, encryptedForAdmin, encryptedForCustomer] =
    await Promise.all([
      computePhoneHash(cleanPhone),
      encryptHybridForAdmin(piiJson, rsaPublicKeyJwk),
      encryptCustomerOrderPii(piiJson, cleanPhone),
    ]);

  const sanitizedItems = input.items.slice(0, 50).map((it) => ({
    productId: String(it.productId || ''),
    name: String(it.name || '').slice(0, 160),
    price: Math.max(0, Math.round(Number(it.price) || 0)),
    quantity: Math.max(1, Math.min(99, Math.round(Number(it.quantity) || 1))),
    size: String(it.size || 'Standard').slice(0, 40),
    color: String(it.color || 'Default').slice(0, 60),
    image: isSafeUrl(it.image) ? it.image : '',
  }));

  try {
    await setDoc(doc(db, 'orders', input.orderId), {
      orderNumber: input.orderNumber.slice(0, 40),
      customerId: (input.customerId || '').slice(0, 128),
      phoneHash,
      encryptedForAdmin,
      encryptedForCustomer,
      paymentMethod: input.paymentMethod,
      items: sanitizedItems,
      subtotal: Math.max(0, Math.round(input.subtotal)),
      deliveryCharge: Math.max(0, Math.round(input.deliveryCharge)),
      total: Math.max(0, Math.round(input.total)),
      status: 'Pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: input.orderId,
      orderNumber: input.orderNumber,
      total: Math.round(input.total),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `orders/${input.orderId}`);
  }
}

export async function fetchAdminOrdersFromFirestore(
  session: AdminSession,
): Promise<Order[]> {
  try {
    await setDoc(doc(db, 'adminProofs', 'current'), {
      verifier: session.verifier,
      ts: serverTimestamp(),
    });
    const snap = await getDocs(query(collection(db, 'orders'), limit(200)));
    const orders = await Promise.all(
      snap.docs.map(async (d): Promise<Order> => {
        const data = d.data() as Record<string, unknown>;
        let pii: OrderEncryptedPii = {
          customerName: String(data.customerName || 'Customer'),
          phone: String(data.phone || '—'),
          address: String(data.address || '—'),
          email: String(data.email || ''),
          transactionId: String(data.transactionId || ''),
        };
        if (typeof data.encryptedForAdmin === 'string') {
          try {
            const plain = await decryptHybridForAdmin(
              data.encryptedForAdmin,
              session.privateKey,
            );
            pii = JSON.parse(plain) as OrderEncryptedPii;
          } catch {
            // Fallback to safe defaults if envelope unreadable
          }
        }
        return {
          id: d.id,
          orderNumber: String(data.orderNumber || d.id),
          customerId: String(data.customerId || ''),
          customerName: pii.customerName,
          phone: pii.phone,
          address: pii.address,
          email: pii.email,
          paymentMethod: (data.paymentMethod === 'DBBL'
            ? 'DBBL'
            : 'COD') as PaymentMethod,
          transactionId: pii.transactionId,
          items: Array.isArray(data.items) ? (data.items as OrderItem[]) : [],
          subtotal: Number(data.subtotal) || 0,
          deliveryCharge: Number(data.deliveryCharge) || 0,
          total: Number(data.total) || 0,
          status: (data.status as OrderStatus) || 'Pending',
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      }),
    );
    return orders.sort(
      (a, b) => getMillis(b.createdAt) - getMillis(a.createdAt),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'orders');
  }
}

export async function updateOrderStatusInFirestore(
  session: AdminSession,
  orderId: string,
  status: OrderStatus,
): Promise<void> {
  try {
    const batch = writeBatch(db);
    addAdminProof(batch, session.verifier);
    batch.update(doc(db, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function deleteOrderInFirestore(
  session: AdminSession,
  orderId: string,
): Promise<void> {
  try {
    const batch = writeBatch(db);
    addAdminProof(batch, session.verifier);
    batch.delete(doc(db, 'orders', orderId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `orders/${orderId}`);
  }
}

export async function registerCustomerInFirestore(input: {
  name: string;
  phone: string;
  email: string;
  password: string;
}): Promise<CustomerUser> {
  const cleanPhone = normalizeDigits(input.phone).replace(/[\s-]/g, '');
  const cleanEmail = input.email.trim().toLowerCase();
  const customerKey = await computeCustomerKey(cleanPhone);

  const existingSnap = await getDoc(doc(db, 'customers', customerKey));
  if (existingSnap.exists()) {
    throw new Error('An account with this phone number already exists.');
  }

  let emailHash = '';
  if (cleanEmail) {
    emailHash = await computeEmailHash(cleanEmail);
    const emailSnap = await getDoc(doc(db, 'customerEmailIndex', emailHash));
    if (emailSnap.exists()) {
      throw new Error('An account with this email already exists.');
    }
  }

  const salt = randomHex(16);
  const profile: CustomerUser = {
    id: customerKey,
    name: input.name.trim().slice(0, 120),
    phone: cleanPhone,
    email: cleanEmail.slice(0, 160),
    createdAt: new Date().toISOString(),
  };

  const aesKey = await deriveAesKeyFromSecret(input.password, salt);
  const { iv, cipher } = await encryptAesGcm(JSON.stringify(profile), aesKey);
  const packedProfile = `${iv}.${cipher}`;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'customers', customerKey), {
      salt,
      encryptedProfile: packedProfile,
      createdAt: serverTimestamp(),
    });
    if (emailHash) {
      batch.set(doc(db, 'customerEmailIndex', emailHash), {
        customerKey,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return profile;
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.CREATE,
      `customers/${customerKey}`,
    );
  }
}

export async function loginCustomerInFirestore(input: {
  identifier: string;
  password: string;
}): Promise<CustomerUser> {
  const cleanIdent = normalizeDigits(input.identifier).trim().toLowerCase();
  const phoneCandidate = cleanIdent.replace(/[\s-]/g, '');

  let customerKey: string;
  if (/^01[3-9][0-9]{8}$/.test(phoneCandidate)) {
    customerKey = await computeCustomerKey(phoneCandidate);
  } else if (cleanIdent.includes('@')) {
    const emailHash = await computeEmailHash(cleanIdent);
    const idxSnap = await getDoc(doc(db, 'customerEmailIndex', emailHash));
    if (!idxSnap.exists()) {
      throw new Error('Invalid credentials.');
    }
    customerKey = String(idxSnap.data().customerKey || '');
  } else {
    throw new Error('Invalid credentials.');
  }

  const custSnap = await getDoc(doc(db, 'customers', customerKey));
  if (!custSnap.exists()) {
    throw new Error('Invalid credentials.');
  }

  const { salt, encryptedProfile } = custSnap.data() as {
    salt: string;
    encryptedProfile: string;
  };
  const parts = encryptedProfile.split('.');
  if (parts.length !== 2) {
    throw new Error('Invalid account record.');
  }

  try {
    const aesKey = await deriveAesKeyFromSecret(input.password, salt);
    const json = await decryptAesGcm(parts[1], parts[0], aesKey);
    return JSON.parse(json) as CustomerUser;
  } catch {
    throw new Error('Invalid credentials.');
  }
}

export async function fetchCustomerOrdersFromFirestore(
  phone: string,
): Promise<Order[]> {
  try {
    const phoneHash = await computePhoneHash(phone);
    const snap = await getDocs(
      query(
        collection(db, 'orders'),
        where('phoneHash', '==', phoneHash),
        limit(50),
      ),
    );
    const orders = await Promise.all(
      snap.docs.map(async (d): Promise<Order> => {
        const data = d.data() as Record<string, unknown>;
        let pii: OrderEncryptedPii = {
          customerName: '',
          phone,
          address: '',
          email: '',
          transactionId: '',
        };
        if (typeof data.encryptedForCustomer === 'string') {
          try {
            const plain = await decryptCustomerOrderPii(
              data.encryptedForCustomer,
              phone,
            );
            pii = JSON.parse(plain) as OrderEncryptedPii;
          } catch {
            // Keep default
          }
        }
        return {
          id: d.id,
          orderNumber: String(data.orderNumber || d.id),
          customerId: String(data.customerId || ''),
          customerName: pii.customerName,
          phone: pii.phone,
          address: pii.address,
          email: pii.email,
          paymentMethod: (data.paymentMethod === 'DBBL'
            ? 'DBBL'
            : 'COD') as PaymentMethod,
          transactionId: pii.transactionId,
          items: Array.isArray(data.items) ? (data.items as OrderItem[]) : [],
          subtotal: Number(data.subtotal) || 0,
          deliveryCharge: Number(data.deliveryCharge) || 0,
          total: Number(data.total) || 0,
          status: (data.status as OrderStatus) || 'Pending',
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      }),
    );
    return orders.sort(
      (a, b) => getMillis(b.createdAt) - getMillis(a.createdAt),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'orders');
  }
}
