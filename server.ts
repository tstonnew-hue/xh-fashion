import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { readStoreDb, StoredCustomerRecord, writeStoreDb } from './server/storeDb';
import { bootstrapFirestoreFromServer } from './server/bootstrapFirestore';
import {
  Category,
  EditorialPost,
  HeroLayout,
  HomeSectionId,
  Order,
  OrderStatus,
  PopupAnimation,
  Product,
  ThemePreset,
} from './src/types';

dotenv.config();

const PORT = 3000;
const PIN_STORE_PATH = path.resolve(process.cwd(), '.admin-pin.json');
const UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');
const SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

interface StoredPinRecord {
  salt: string;
  hash: string;
  claimedAt: string;
}

const failedAttempts = new Map<string, { count: number; resetAt: number }>();

function normalizeDigits(raw: string): string {
  const bengaliDigits = '০১২৩৪৫৬৭৮৯';
  return raw
    .trim()
    .replace(/[০-৯]/g, (ch) => String(bengaliDigits.indexOf(ch)));
}

function isSafeUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function readStoredPin(): StoredPinRecord | null {
  try {
    if (!fs.existsSync(PIN_STORE_PATH)) return null;
    const parsed = JSON.parse(
      fs.readFileSync(PIN_STORE_PATH, 'utf8'),
    ) as Partial<StoredPinRecord>;
    if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      return {
        salt: parsed.salt,
        hash: parsed.hash,
        claimedAt: String(parsed.claimedAt || ''),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function getPinConfigState(): {
  configured: boolean;
  mode: 'env' | 'claimed' | 'unset';
} {
  const envPin = process.env.ADMIN_PASSCODE
    ? normalizeDigits(process.env.ADMIN_PASSCODE)
    : '';
  if (envPin.length > 0) {
    return { configured: true, mode: 'env' };
  }
  if (readStoredPin()) {
    return { configured: true, mode: 'claimed' };
  }
  return { configured: false, mode: 'unset' };
}

interface TokenPayload {
  role: 'admin_pin' | 'customer';
  sub?: string;
  exp: number;
  nonce: string;
}

function signToken(role: 'admin_pin' | 'customer', sub?: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      role,
      sub,
      exp: Date.now() + SESSION_TTL_MS,
      nonce: crypto.randomBytes(8).toString('hex'),
    } satisfies TokenPayload),
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(
  token: string,
  expectedRole: 'admin_pin' | 'customer',
): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8'),
    ) as Partial<TokenPayload>;
    if (
      parsed.role === expectedRole &&
      typeof parsed.exp === 'number' &&
      parsed.exp > Date.now()
    ) {
      return parsed as TokenPayload;
    }
    return null;
  } catch {
    return null;
  }
}

function getBearerToken(req: Request): string {
  const authHeader = req.headers.authorization || '';
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction) {
  const token = getBearerToken(req);
  if (!token || !verifyToken(token, 'admin_pin')) {
    res.status(401).json({ error: 'Unauthorized admin session.' });
    return;
  }
  next();
}

function timingSafeCompareString(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function sanitizeCustomer(c: StoredCustomerRecord) {
  return {
    id: c.id,
    name: c.name,
    phone: c.phone,
    email: c.email,
    createdAt: c.createdAt,
  };
}

async function startServer() {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  readStoreDb();
  bootstrapFirestoreFromServer().catch((err) => {
    console.warn('Firestore bootstrap skipped:', err instanceof Error ? err.message : err);
  });

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '8mb' }));
  app.use('/uploads', express.static(UPLOADS_DIR));
  app.use(
    '/src/assets/images',
    express.static(path.resolve(process.cwd(), 'src', 'assets', 'images')),
  );

  // ---------- PUBLIC STOREFRONT ROUTES ----------
  app.get('/api/store', (_req, res) => {
    const db = readStoreDb();
    res.json({
      products: db.products,
      categories: [...db.categories].sort((a, b) => a.sortOrder - b.sortOrder),
      settings: db.settings,
    });
  });

  app.post('/api/orders', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const customerName =
      typeof body.customerName === 'string' ? body.customerName.trim() : '';
    const phone =
      typeof body.phone === 'string'
        ? normalizeDigits(body.phone).replace(/[\s-]/g, '')
        : '';
    const address =
      typeof body.address === 'string' ? body.address.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const paymentMethod = body.paymentMethod === 'DBBL' ? 'DBBL' : 'COD';
    const transactionId =
      typeof body.transactionId === 'string' ? body.transactionId.trim() : '';
    const items = Array.isArray(body.items) ? body.items : [];

    if (customerName.length < 2 || customerName.length > 120) {
      res.status(400).json({ error: 'Valid customer name is required.' });
      return;
    }
    if (!/^01[3-9][0-9]{8}$/.test(phone)) {
      res
        .status(400)
        .json({ error: 'Valid 11-digit Bangladeshi phone number is required.' });
      return;
    }
    if (address.length < 5 || address.length > 500) {
      res.status(400).json({ error: 'Full delivery address is required.' });
      return;
    }
    if (paymentMethod === 'DBBL' && transactionId.length < 3) {
      res
        .status(400)
        .json({ error: 'DBBL Transaction ID / Sender number is required.' });
      return;
    }
    if (items.length === 0 || items.length > 50) {
      res.status(400).json({ error: 'Order must contain 1 to 50 items.' });
      return;
    }

    const token = getBearerToken(req);
    const customerPayload = token ? verifyToken(token, 'customer') : null;

    const db = readStoreDb();
    const orderId =
      typeof body.id === 'string' && /^[a-zA-Z0-9_-]{3,128}$/.test(body.id)
        ? body.id
        : `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const orderNumber =
      typeof body.orderNumber === 'string' && body.orderNumber.trim().length >= 4
        ? body.orderNumber.trim().slice(0, 40)
        : `XH-${Math.floor(100000 + Math.random() * 900000)}`;

    const sanitizedItems = items.map((raw) => {
      const it = raw as Record<string, unknown>;
      return {
        productId: String(it.productId ?? ''),
        name: String(it.name ?? '').slice(0, 160),
        price: Math.max(0, Number(it.price) || 0),
        quantity: Math.max(1, Math.min(99, Math.round(Number(it.quantity) || 1))),
        size: String(it.size ?? 'Standard').slice(0, 40),
        color: String(it.color ?? 'Default').slice(0, 60),
        image: isSafeUrl(it.image) ? it.image : '',
      };
    });

    const subtotal = sanitizedItems.reduce(
      (sum, it) => sum + it.price * it.quantity,
      0,
    );
    const isFree =
      db.settings.freeShippingThreshold > 0 &&
      subtotal >= db.settings.freeShippingThreshold;
    const deliveryCharge = isFree ? 0 : Math.max(0, db.settings.deliveryCharge);
    const total = subtotal + deliveryCharge;
    const nowIso = new Date().toISOString();

    const order: Order = {
      id: orderId,
      orderNumber,
      customerId: customerPayload?.sub || '',
      customerName: customerName.slice(0, 120),
      phone,
      address: address.slice(0, 500),
      email: email.slice(0, 160),
      paymentMethod,
      transactionId: paymentMethod === 'DBBL' ? transactionId.slice(0, 120) : '',
      items: sanitizedItems,
      subtotal,
      deliveryCharge,
      total,
      status: 'Pending',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.orders.unshift(order);
    writeStoreDb(db);
    res.status(201).json({ order });
  });

  // ---------- CUSTOMER ACCOUNT & ORDER TRACKING ----------
  app.post('/api/customer/register', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const phone =
      typeof body.phone === 'string'
        ? normalizeDigits(body.phone).replace(/[\s-]/g, '')
        : '';
    const email =
      typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (name.length < 2 || name.length > 120) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!/^01[3-9][0-9]{8}$/.test(phone)) {
      res
        .status(400)
        .json({ error: 'Enter a valid 11-digit Bangladeshi phone (01XXXXXXXXX).' });
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res
        .status(400)
        .json({ error: 'Password must be at least 6 characters long.' });
      return;
    }

    const db = readStoreDb();
    const duplicatePhone = db.customers.find((c) => c.phone === phone);
    if (duplicatePhone) {
      res
        .status(409)
        .json({ error: 'An account with this phone number already exists.' });
      return;
    }
    if (email && db.customers.some((c) => c.email === email)) {
      res
        .status(409)
        .json({ error: 'An account with this email already exists.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    const customer: StoredCustomerRecord = {
      id: `cust_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: name.slice(0, 120),
      phone,
      email: email.slice(0, 160),
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
    };

    db.customers.push(customer);
    writeStoreDb(db);

    const token = signToken('customer', customer.id);
    res.status(201).json({ token, customer: sanitizeCustomer(customer) });
  });

  app.post('/api/customer/login', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const identifier =
      typeof body.identifier === 'string'
        ? normalizeDigits(body.identifier).trim().toLowerCase()
        : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!identifier || !password) {
      res
        .status(400)
        .json({ error: 'Phone/Email and password are required.' });
      return;
    }

    const db = readStoreDb();
    const cleanPhone = identifier.replace(/[\s-]/g, '');
    const customer = db.customers.find(
      (c) =>
        c.phone === cleanPhone ||
        (c.email && c.email.toLowerCase() === identifier),
    );

    if (!customer) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    const derived = crypto.scryptSync(password, customer.passwordSalt, 64);
    const expected = Buffer.from(customer.passwordHash, 'hex');
    if (
      derived.length !== expected.length ||
      !crypto.timingSafeEqual(derived, expected)
    ) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    const token = signToken('customer', customer.id);
    res.json({ token, customer: sanitizeCustomer(customer) });
  });

  app.get('/api/customer/me', (req, res) => {
    const token = getBearerToken(req);
    const payload = token ? verifyToken(token, 'customer') : null;
    if (!payload?.sub) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const db = readStoreDb();
    const customer = db.customers.find((c) => c.id === payload.sub);
    if (!customer) {
      res.status(401).json({ error: 'Customer not found' });
      return;
    }
    res.json({ customer: sanitizeCustomer(customer) });
  });

  app.get('/api/customer/orders', (req, res) => {
    const token = getBearerToken(req);
    const payload = token ? verifyToken(token, 'customer') : null;
    if (!payload?.sub) {
      res.status(401).json({ error: 'Please sign in to view your orders.' });
      return;
    }
    const db = readStoreDb();
    const customer = db.customers.find((c) => c.id === payload.sub);
    if (!customer) {
      res.status(401).json({ error: 'Customer not found' });
      return;
    }

    const orders = db.orders.filter(
      (o) => o.customerId === customer.id || o.phone === customer.phone,
    );
    res.json({ orders });
  });

  // ---------- ADMIN PIN GATE ----------
  app.get('/api/admin/pin-status', (_req, res) => {
    res.json(getPinConfigState());
  });

  app.post('/api/admin/claim-pin', (req, res) => {
    const state = getPinConfigState();
    if (state.configured) {
      res.status(409).json({ error: 'Access code is already configured.' });
      return;
    }

    const rawPin = typeof req.body?.pin === 'string' ? req.body.pin : '';
    const pin = normalizeDigits(rawPin);
    if (pin.length < 4 || pin.length > 20) {
      res
        .status(400)
        .json({ error: 'Access code must be between 4 and 20 characters.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(pin, salt, 64).toString('hex');
    const record: StoredPinRecord = {
      salt,
      hash,
      claimedAt: new Date().toISOString(),
    };

    try {
      fs.writeFileSync(PIN_STORE_PATH, JSON.stringify(record), {
        flag: 'wx',
        mode: 0o600,
      });
    } catch {
      res.status(409).json({ error: 'Access code is already configured.' });
      return;
    }

    res.json({ ok: true, token: signToken('admin_pin', 'admin') });
  });

  app.post('/api/admin/verify-pin', (req, res) => {
    const clientIp = req.ip || 'unknown';
    const now = Date.now();
    const record = failedAttempts.get(clientIp);
    if (record && record.resetAt > now && record.count >= 10) {
      res
        .status(429)
        .json({ error: 'Too many attempts. Please wait a few minutes.' });
      return;
    }

    const rawPin = typeof req.body?.pin === 'string' ? req.body.pin : '';
    const pin = normalizeDigits(rawPin);
    if (!pin || pin.length > 32) {
      res.status(400).json({ error: 'Invalid access code.' });
      return;
    }

    const envPin = process.env.ADMIN_PASSCODE
      ? normalizeDigits(process.env.ADMIN_PASSCODE)
      : '';

    let matched = false;
    if (envPin.length > 0) {
      matched = timingSafeCompareString(pin, envPin);
    } else {
      const stored = readStoredPin();
      if (!stored) {
        res.status(400).json({ error: 'Access code is not initialized yet.' });
        return;
      }
      const derived = crypto.scryptSync(pin, stored.salt, 64);
      const expected = Buffer.from(stored.hash, 'hex');
      if (derived.length === expected.length) {
        matched = crypto.timingSafeEqual(derived, expected);
      }
    }

    if (!matched) {
      const nextCount =
        record && record.resetAt > now ? record.count + 1 : 1;
      failedAttempts.set(clientIp, {
        count: nextCount,
        resetAt: now + 5 * 60 * 1000,
      });
      res.status(401).json({ error: 'Incorrect access code.' });
      return;
    }

    failedAttempts.delete(clientIp);
    res.json({ ok: true, token: signToken('admin_pin', 'admin') });
  });

  app.get('/api/admin/session', (req, res) => {
    const token = getBearerToken(req);
    if (!token || !verifyToken(token, 'admin_pin')) {
      res.status(401).json({ valid: false });
      return;
    }
    res.json({ valid: true });
  });

  // ---------- ADMIN CONTROL PANEL CRUD (PROTECTED BY PIN TOKEN) ----------
  app.post('/api/admin/upload', requireAdminAuth, (req, res) => {
    const body = req.body as { dataUrl?: unknown };
    if (typeof body.dataUrl !== 'string') {
      res.status(400).json({ error: 'Missing image payload.' });
      return;
    }

    const match = body.dataUrl.match(
      /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/,
    );
    if (!match) {
      res
        .status(400)
        .json({ error: 'Only PNG, JPG, WebP, or GIF images are allowed.' });
      return;
    }

    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
      res.status(400).json({ error: 'Image must be under 5 MB.' });
      return;
    }

    const filename = `${Date.now()}_${crypto.randomUUID()}.${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }

    fs.writeFileSync(targetPath, buffer);
    res.json({ url: `/uploads/${filename}` });
  });

  app.post('/api/admin/products', requireAdminAuth, (req, res) => {
    const b = req.body as Record<string, unknown>;
    const name = typeof b.name === 'string' ? b.name.trim() : '';
    const category = typeof b.category === 'string' ? b.category.trim() : '';
    const price = Number(b.price);
    if (!name || !category || Number.isNaN(price) || price < 0) {
      res.status(400).json({ error: 'Valid name, category, and price required.' });
      return;
    }

    const db = readStoreDb();
    const nowIso = new Date().toISOString();
    const product: Product = {
      id: `prod_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: name.slice(0, 160),
      category: category.slice(0, 80),
      price,
      oldPrice:
        b.oldPrice !== undefined && b.oldPrice !== null && b.oldPrice !== ''
          ? Math.max(0, Number(b.oldPrice))
          : null,
      discount: Math.max(0, Math.min(99, Number(b.discount) || 0)),
      description:
        typeof b.description === 'string'
          ? b.description.trim().slice(0, 4000)
          : '',
      sizes: Array.isArray(b.sizes) ? b.sizes.map(String).slice(0, 15) : [],
      colors: Array.isArray(b.colors) ? b.colors.map(String).slice(0, 15) : [],
      images: Array.isArray(b.images)
        ? b.images.filter(isSafeUrl).slice(0, 10)
        : [],
      stock: Math.max(0, Math.round(Number(b.stock) || 0)),
      featured: Boolean(b.featured),
      newArrival: Boolean(b.newArrival),
      onSale: Boolean(b.onSale),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.products.unshift(product);
    writeStoreDb(db);
    res.status(201).json({ product });
  });

  app.put('/api/admin/products/:id', requireAdminAuth, (req, res) => {
    const { id } = req.params;
    const b = req.body as Record<string, unknown>;
    const db = readStoreDb();
    const idx = db.products.findIndex((p) => p.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const existing = db.products[idx];
    const name = typeof b.name === 'string' ? b.name.trim() : existing.name;
    const category =
      typeof b.category === 'string' ? b.category.trim() : existing.category;
    const price = b.price !== undefined ? Number(b.price) : existing.price;

    if (!name || !category || Number.isNaN(price) || price < 0) {
      res.status(400).json({ error: 'Invalid product data.' });
      return;
    }

    const updated: Product = {
      ...existing,
      name: name.slice(0, 160),
      category: category.slice(0, 80),
      price,
      oldPrice:
        b.oldPrice !== undefined
          ? b.oldPrice === null || b.oldPrice === ''
            ? null
            : Math.max(0, Number(b.oldPrice))
          : existing.oldPrice,
      discount:
        b.discount !== undefined
          ? Math.max(0, Math.min(99, Number(b.discount) || 0))
          : existing.discount,
      description:
        typeof b.description === 'string'
          ? b.description.trim().slice(0, 4000)
          : existing.description,
      sizes: Array.isArray(b.sizes)
        ? b.sizes.map(String).slice(0, 15)
        : existing.sizes,
      colors: Array.isArray(b.colors)
        ? b.colors.map(String).slice(0, 15)
        : existing.colors,
      images: Array.isArray(b.images)
        ? b.images.filter(isSafeUrl).slice(0, 10)
        : existing.images,
      stock:
        b.stock !== undefined
          ? Math.max(0, Math.round(Number(b.stock) || 0))
          : existing.stock,
      featured:
        b.featured !== undefined ? Boolean(b.featured) : existing.featured,
      newArrival:
        b.newArrival !== undefined ? Boolean(b.newArrival) : existing.newArrival,
      onSale: b.onSale !== undefined ? Boolean(b.onSale) : existing.onSale,
      updatedAt: new Date().toISOString(),
    };

    db.products[idx] = updated;
    writeStoreDb(db);
    res.json({ product: updated });
  });

  app.delete('/api/admin/products/:id', requireAdminAuth, (req, res) => {
    const { id } = req.params;
    const db = readStoreDb();
    db.products = db.products.filter((p) => p.id !== id);
    db.settings.popupProductIds = db.settings.popupProductIds.filter(
      (pid) => pid !== id,
    );
    writeStoreDb(db);
    res.json({ ok: true });
  });

  app.post('/api/admin/categories', requireAdminAuth, (req, res) => {
    const b = req.body as Record<string, unknown>;
    const name = typeof b.name === 'string' ? b.name.trim() : '';
    const slug = typeof b.slug === 'string' ? b.slug.trim() : '';
    if (!name || !slug) {
      res.status(400).json({ error: 'Name and slug are required.' });
      return;
    }
    const db = readStoreDb();
    const nowIso = new Date().toISOString();
    const cat: Category = {
      id: `cat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: name.slice(0, 80),
      slug: slug.slice(0, 80),
      imageUrl: isSafeUrl(b.imageUrl) ? b.imageUrl : '',
      sortOrder: Math.max(0, Number(b.sortOrder) || 0),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.categories.push(cat);
    writeStoreDb(db);
    res.status(201).json({ category: cat });
  });

  app.put('/api/admin/categories/:id', requireAdminAuth, (req, res) => {
    const { id } = req.params;
    const b = req.body as Record<string, unknown>;
    const db = readStoreDb();
    const idx = db.categories.findIndex((c) => c.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    const existing = db.categories[idx];
    db.categories[idx] = {
      ...existing,
      name: typeof b.name === 'string' ? b.name.trim().slice(0, 80) : existing.name,
      slug: typeof b.slug === 'string' ? b.slug.trim().slice(0, 80) : existing.slug,
      imageUrl:
        b.imageUrl === ''
          ? ''
          : isSafeUrl(b.imageUrl)
            ? b.imageUrl
            : existing.imageUrl,
      sortOrder:
        b.sortOrder !== undefined
          ? Math.max(0, Number(b.sortOrder) || 0)
          : existing.sortOrder,
      updatedAt: new Date().toISOString(),
    };
    writeStoreDb(db);
    res.json({ category: db.categories[idx] });
  });

  app.delete('/api/admin/categories/:id', requireAdminAuth, (req, res) => {
    const { id } = req.params;
    const db = readStoreDb();
    db.categories = db.categories.filter((c) => c.id !== id);
    writeStoreDb(db);
    res.json({ ok: true });
  });

  app.get('/api/admin/orders', requireAdminAuth, (_req, res) => {
    const db = readStoreDb();
    res.json({
      orders: db.orders,
      customerCount: db.customers.length,
    });
  });

  app.patch('/api/admin/orders/:id', requireAdminAuth, (req, res) => {
    const { id } = req.params;
    const status = req.body?.status as OrderStatus;
    const allowed: OrderStatus[] = [
      'Pending',
      'Processing',
      'Shipped',
      'Delivered',
      'Cancelled',
    ];
    if (!allowed.includes(status)) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }
    const db = readStoreDb();
    const idx = db.orders.findIndex((o) => o.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    db.orders[idx] = {
      ...db.orders[idx],
      status,
      updatedAt: new Date().toISOString(),
    };
    writeStoreDb(db);
    res.json({ order: db.orders[idx] });
  });

  app.delete('/api/admin/orders/:id', requireAdminAuth, (req, res) => {
    const { id } = req.params;
    const db = readStoreDb();
    db.orders = db.orders.filter((o) => o.id !== id);
    writeStoreDb(db);
    res.json({ ok: true });
  });

  app.put('/api/admin/settings', requireAdminAuth, (req, res) => {
    const b = req.body as Record<string, unknown>;
    const db = readStoreDb();

    const isHex = (val: unknown): val is string =>
      typeof val === 'string' && /^#[0-9A-Fa-f]{6}$/.test(val.trim());

    const allowedPresets: ThemePreset[] = ['navy', 'black', 'light', 'custom'];
    const allowedHeroLayouts: HeroLayout[] = [
      'split-right',
      'split-left',
      'centered',
    ];
    const allowedPopupAnims: PopupAnimation[] = [
      'slide-up',
      'scale-pop',
      'float-glow',
    ];
    const validSections: HomeSectionId[] = [
      'hero',
      'categories',
      'featured',
      'promoPost',
      'newArrivals',
      'saleItems',
    ];

    let nextOrder = db.settings.sectionOrder;
    if (Array.isArray(b.sectionOrder)) {
      const cleaned = b.sectionOrder.filter(
        (id): id is HomeSectionId =>
          typeof id === 'string' && validSections.includes(id as HomeSectionId),
      );
      const unique = Array.from(new Set(cleaned));
      for (const s of validSections) {
        if (!unique.includes(s)) unique.push(s);
      }
      nextOrder = unique;
    }

    const nextVisibility = { ...db.settings.sectionVisibility };
    if (b.sectionVisibility && typeof b.sectionVisibility === 'object') {
      const visObj = b.sectionVisibility as Record<string, unknown>;
      for (const key of validSections) {
        if (typeof visObj[key] === 'boolean') {
          nextVisibility[key] = visObj[key] as boolean;
        }
      }
    }

    const nextTitles = { ...db.settings.sectionTitles };
    if (b.sectionTitles && typeof b.sectionTitles === 'object') {
      const tObj = b.sectionTitles as Record<string, unknown>;
      for (const key of [
        'categories',
        'featured',
        'promoPost',
        'newArrivals',
        'saleItems',
      ] as const) {
        if (typeof tObj[key] === 'string' && tObj[key].trim()) {
          nextTitles[key] = (tObj[key] as string).trim().slice(0, 80);
        }
      }
    }

    let nextPosts: EditorialPost[] = db.settings.editorialPosts;
    if (Array.isArray(b.editorialPosts)) {
      nextPosts = b.editorialPosts
        .slice(0, 6)
        .map((raw, idx): EditorialPost | null => {
          if (!raw || typeof raw !== 'object') return null;
          const p = raw as Record<string, unknown>;
          const title = typeof p.title === 'string' ? p.title.trim() : '';
          if (!title) return null;
          const rawLink = typeof p.ctaLink === 'string' ? p.ctaLink.trim() : '/shop';
          const safeLink = rawLink.startsWith('/') ? rawLink : '/shop';
          return {
            id:
              typeof p.id === 'string' && p.id.trim()
                ? p.id.trim().slice(0, 60)
                : `post_${Date.now()}_${idx}`,
            tag:
              typeof p.tag === 'string'
                ? p.tag.trim().slice(0, 40)
                : 'Editorial',
            title: title.slice(0, 140),
            body:
              typeof p.body === 'string' ? p.body.trim().slice(0, 500) : '',
            imageUrl: isSafeUrl(p.imageUrl) ? p.imageUrl : '',
            ctaLabel:
              typeof p.ctaLabel === 'string' && p.ctaLabel.trim()
                ? p.ctaLabel.trim().slice(0, 40)
                : 'Explore',
            ctaLink: safeLink.slice(0, 160),
          };
        })
        .filter((p): p is EditorialPost => Boolean(p));
    }

    db.settings = {
      ...db.settings,
      deliveryCharge:
        b.deliveryCharge !== undefined
          ? Math.max(0, Number(b.deliveryCharge) || 0)
          : db.settings.deliveryCharge,
      freeShippingThreshold:
        b.freeShippingThreshold !== undefined
          ? Math.max(0, Number(b.freeShippingThreshold) || 0)
          : db.settings.freeShippingThreshold,
      dbblAccountNumber:
        typeof b.dbblAccountNumber === 'string'
          ? b.dbblAccountNumber.trim().slice(0, 80)
          : db.settings.dbblAccountNumber,
      dbblAccountName:
        typeof b.dbblAccountName === 'string'
          ? b.dbblAccountName.trim().slice(0, 120)
          : db.settings.dbblAccountName,
      bannerImages: Array.isArray(b.bannerImages)
        ? b.bannerImages.filter(isSafeUrl).slice(0, 6)
        : db.settings.bannerImages,
      heroTitle:
        typeof b.heroTitle === 'string'
          ? b.heroTitle.trim().slice(0, 160)
          : db.settings.heroTitle,
      heroSubtitle:
        typeof b.heroSubtitle === 'string'
          ? b.heroSubtitle.trim().slice(0, 320)
          : db.settings.heroSubtitle,
      announcementText:
        typeof b.announcementText === 'string'
          ? b.announcementText.trim().slice(0, 200)
          : db.settings.announcementText,
      contactPhone:
        typeof b.contactPhone === 'string'
          ? b.contactPhone.trim().slice(0, 40)
          : db.settings.contactPhone,
      contactEmail:
        typeof b.contactEmail === 'string'
          ? b.contactEmail.trim().slice(0, 160)
          : db.settings.contactEmail,
      contactAddress:
        typeof b.contactAddress === 'string'
          ? b.contactAddress.trim().slice(0, 240)
          : db.settings.contactAddress,
      popupEnabled:
        b.popupEnabled !== undefined
          ? Boolean(b.popupEnabled)
          : db.settings.popupEnabled,
      popupIntervalSeconds:
        b.popupIntervalSeconds !== undefined
          ? Math.max(5, Math.min(3600, Math.round(Number(b.popupIntervalSeconds) || 20)))
          : db.settings.popupIntervalSeconds,
      popupDurationSeconds:
        b.popupDurationSeconds !== undefined
          ? Math.max(3, Math.min(120, Math.round(Number(b.popupDurationSeconds) || 10)))
          : db.settings.popupDurationSeconds,
      popupTitle:
        typeof b.popupTitle === 'string'
          ? b.popupTitle.trim().slice(0, 80)
          : db.settings.popupTitle,
      popupOfferText:
        typeof b.popupOfferText === 'string'
          ? b.popupOfferText.trim().slice(0, 120)
          : db.settings.popupOfferText,
      popupCountdownMinutes:
        b.popupCountdownMinutes !== undefined
          ? Math.max(0, Math.min(1440, Math.round(Number(b.popupCountdownMinutes) || 0)))
          : db.settings.popupCountdownMinutes,
      popupAnimation: allowedPopupAnims.includes(b.popupAnimation as PopupAnimation)
        ? (b.popupAnimation as PopupAnimation)
        : db.settings.popupAnimation,
      popupProductIds: Array.isArray(b.popupProductIds)
        ? b.popupProductIds.map(String).slice(0, 20)
        : db.settings.popupProductIds,
      themePreset: allowedPresets.includes(b.themePreset as ThemePreset)
        ? (b.themePreset as ThemePreset)
        : db.settings.themePreset,
      themeBgColor: isHex(b.themeBgColor)
        ? b.themeBgColor.trim()
        : db.settings.themeBgColor,
      themeSurfaceColor: isHex(b.themeSurfaceColor)
        ? b.themeSurfaceColor.trim()
        : db.settings.themeSurfaceColor,
      themeAccentColor: isHex(b.themeAccentColor)
        ? b.themeAccentColor.trim()
        : db.settings.themeAccentColor,
      themeTextColor: isHex(b.themeTextColor)
        ? b.themeTextColor.trim()
        : db.settings.themeTextColor,
      heroLayout: allowedHeroLayouts.includes(b.heroLayout as HeroLayout)
        ? (b.heroLayout as HeroLayout)
        : db.settings.heroLayout,
      sectionOrder: nextOrder,
      sectionVisibility: nextVisibility,
      sectionTitles: nextTitles,
      editorialPosts: nextPosts,
      updatedAt: new Date().toISOString(),
    };
    writeStoreDb(db);
    res.json({ settings: db.settings });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`XH Fashion server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
