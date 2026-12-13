import fs from 'node:fs';
import path from 'node:path';
import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { readStoreDb } from './storeDb';
import {
  deriveAesKeyFromSecret,
  encryptAesGcm,
  generateAdminRsaKeypair,
  normalizeDigits,
  randomHex,
  sha256Hex,
} from '../src/utils/cloudCrypto';

export async function bootstrapFirestoreFromServer(): Promise<void> {
  const rawPasscode = process.env.ADMIN_PASSCODE || '';
  const passcode = normalizeDigits(rawPasscode);
  if (!passcode) return;

  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (!fs.existsSync(configPath)) return;

  const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
    projectId: string;
    appId: string;
    apiKey: string;
    authDomain: string;
    firestoreDatabaseId: string;
  };

  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

  let verifier = '';
  const publicRef = doc(db, 'adminGate', 'public');
  const publicSnap = await getDoc(publicRef);

  if (!publicSnap.exists()) {
    const salt = randomHex(16);
    verifier = await sha256Hex(`${salt}:${passcode}`);
    const { publicKeyJwk, privateKeyJwk } = await generateAdminRsaKeypair();
    const aesKey = await deriveAesKeyFromSecret(passcode, salt);
    const encrypted = await encryptAesGcm(privateKeyJwk, aesKey);

    const gateBatch = writeBatch(db);
    gateBatch.set(publicRef, {
      salt,
      rsaPublicKeyJwk: publicKeyJwk,
      createdAt: serverTimestamp(),
    });
    gateBatch.set(doc(db, 'adminGate', 'secret'), {
      verifier,
      createdAt: serverTimestamp(),
    });
    gateBatch.set(doc(db, 'adminVault', verifier), {
      encryptedPrivateKey: encrypted.cipher,
      iv: encrypted.iv,
      createdAt: serverTimestamp(),
    });
    await gateBatch.commit();
    console.log('Firestore admin gate initialized from runtime environment.');
  } else {
    const { salt } = publicSnap.data() as { salt?: string };
    if (salt) {
      verifier = await sha256Hex(`${salt}:${passcode}`);
    }
  }

  if (!verifier) return;

  const settingsRef = doc(db, 'settings', 'store');
  const settingsSnap = await getDoc(settingsRef);
  if (settingsSnap.exists()) return;

  const localDb = readStoreDb();
  const seedBatch = writeBatch(db);
  seedBatch.set(doc(db, 'adminProofs', 'current'), {
    verifier,
    ts: serverTimestamp(),
  });

  const { updatedAt: _omitUpdated, ...settingsPayload } = localDb.settings;
  seedBatch.set(settingsRef, {
    ...settingsPayload,
    updatedAt: serverTimestamp(),
  });

  for (const cat of localDb.categories.slice(0, 25)) {
    const { id, createdAt: _c, updatedAt: _u, ...rest } = cat;
    seedBatch.set(doc(db, 'categories', id), {
      ...rest,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const prod of localDb.products.slice(0, 50)) {
    const { id, createdAt: _c, updatedAt: _u, ...rest } = prod;
    const safeImages = (rest.images || []).filter(
      (img) => !img.startsWith('/uploads/'),
    );
    seedBatch.set(doc(db, 'products', id), {
      ...rest,
      images: safeImages,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  await seedBatch.commit();
  console.log('Firestore storefront catalog and settings seeded cleanly.');
}
