import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  setDoc,
  type Firestore,
} from 'firebase/firestore';
import { firestoreDb } from '../config/firebase';
import type {
  CloudinaryMediaRef,
  MediaAssetDoc,
  MediaReferenceUsage,
  MediaSlot,
} from '../types/media';
import type { BannerItem, CategoryItem, Product, StoreSettings } from '../types/store';

function encodeDocIdFromPublicId(publicId: string): string {
  return publicId.replace(/[^a-zA-Z0-9_-]/g, '__');
}

function stripUndefinedFields<T extends object>(obj: T): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(obj as Record<string, unknown>).filter(([, value]) => value !== undefined),
  );
}

export async function saveProductImagesToFirestore(
  product: Product,
  images: CloudinaryMediaRef[],
  db: Firestore | null = firestoreDb,
): Promise<void> {
  if (!db) return;
  const payload = stripUndefinedFields({
    ...product,
    images,
    updatedAt: new Date().toISOString(),
  });
  await setDoc(doc(db, 'products', product.id), payload, { merge: true });
}

export async function saveCategoryToFirestore(
  category: CategoryItem,
  db: Firestore | null = firestoreDb,
): Promise<void> {
  if (!db) return;
  const payload = stripUndefinedFields({
    ...category,
    updatedAt: new Date().toISOString(),
  });
  await setDoc(doc(db, 'categories', category.id), payload, { merge: true });
}

export async function saveBannerToFirestore(
  banner: BannerItem,
  db: Firestore | null = firestoreDb,
): Promise<void> {
  if (!db) return;
  const payload = stripUndefinedFields({
    ...banner,
    updatedAt: new Date().toISOString(),
  });
  await setDoc(doc(db, 'banners', banner.id), payload, { merge: true });
}

export async function deleteBannerFromFirestore(
  bannerId: string,
  db: Firestore | null = firestoreDb,
): Promise<void> {
  if (!db) return;
  await deleteDoc(doc(db, 'banners', bannerId));
}

export async function saveStoreSettingsToFirestore(
  settings: StoreSettings,
  db: Firestore | null = firestoreDb,
): Promise<void> {
  if (!db) return;
  const payload = stripUndefinedFields({
    ...settings,
    updatedAt: new Date().toISOString(),
  });
  await setDoc(doc(db, 'publicSettings', 'store'), payload, { merge: true });
}

export async function upsertMediaAssetToFirestore(
  media: CloudinaryMediaRef,
  slot: MediaSlot,
  usage: MediaReferenceUsage,
  existingAssets: MediaAssetDoc[],
  db: Firestore | null = firestoreDb,
): Promise<MediaAssetDoc> {
  const now = new Date().toISOString();
  const docId = encodeDocIdFromPublicId(media.public_id);
  const existing = existingAssets.find((item) => item.public_id === media.public_id);
  const references = existing ? [...existing.references] : [];

  const alreadyExists = references.some(
    (ref) => ref.targetType === usage.targetType && ref.targetId === usage.targetId,
  );
  if (!alreadyExists) {
    references.push(usage);
  }

  const assetDoc: MediaAssetDoc = {
    id: docId,
    url: media.url,
    public_id: media.public_id,
    resource_type: media.resource_type,
    version: media.version,
    width: media.width,
    height: media.height,
    bytes: media.bytes || 0,
    format: media.format || 'jpg',
    alt: media.alt,
    slot,
    references,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  if (db) {
    await setDoc(doc(db, 'mediaAssets', docId), assetDoc, { merge: true });
  }

  return assetDoc;
}

export async function detachMediaAssetReferenceInFirestore(
  publicId: string,
  targetType: MediaSlot,
  targetId: string,
  existingAssets: MediaAssetDoc[],
  db: Firestore | null = firestoreDb,
): Promise<MediaAssetDoc | null> {
  const existing = existingAssets.find((item) => item.public_id === publicId);
  if (!existing) return null;

  const updated: MediaAssetDoc = {
    ...existing,
    references: existing.references.filter(
      (ref) => !(ref.targetType === targetType && ref.targetId === targetId),
    ),
    updatedAt: new Date().toISOString(),
  };

  if (db) {
    await setDoc(doc(db, 'mediaAssets', existing.id), updated, { merge: true });
  }
  return updated;
}

export async function removeMediaAssetDocFromFirestore(
  assetId: string,
  db: Firestore | null = firestoreDb,
): Promise<void> {
  if (!db) return;
  await deleteDoc(doc(db, 'mediaAssets', assetId));
}

export async function fetchAllMediaAssetsFromFirestore(
  db: Firestore | null = firestoreDb,
): Promise<MediaAssetDoc[]> {
  if (!db) return [];
  const snap = await getDocs(collection(db, 'mediaAssets'));
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MediaAssetDoc, 'id'>) }));
}
