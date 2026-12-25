import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { firestoreDb, isDemoMode } from '../config/firebase';
import {
  DEMO_BANNERS,
  DEMO_CATEGORIES,
  DEMO_MEDIA_ASSETS,
  DEMO_PRODUCTS,
  DEMO_STORE_SETTINGS,
} from '../data/demoData';
import {
  deleteBannerFromFirestore,
  detachMediaAssetReferenceInFirestore,
  fetchAllMediaAssetsFromFirestore,
  removeMediaAssetDocFromFirestore,
  saveBannerToFirestore,
  saveCategoryToFirestore,
  saveProductImagesToFirestore,
  saveStoreSettingsToFirestore,
  upsertMediaAssetToFirestore,
} from '../services/mediaRepository';
import type { CloudinaryMediaRef, MediaAssetDoc, MediaSlot } from '../types/media';
import type {
  BannerItem,
  CartBundleSelection,
  CartItem,
  CategoryItem,
  InventoryRecord,
  PaymentMethod,
  Product,
  PurchaseLineItem,
  PurchaseOrder,
  PurchaseReceipt,
  SaleRecord,
  SaleReversal,
  SaleSource,
  SizeGuide,
  SizeGuideDraft,
  StockMovement,
  StoreSettings,
  SupplierPaymentStatus,
} from '../types/store';
import { getBundleUnitPrice } from '../utils/bundleStock';
import { applyPurchaseReceipt } from '../utils/purchaseEngine';
import { buildStoreBackupPayload, type StoreBackupPayload } from '../utils/reporting';
import {
  cancelPaidUnpickedSale,
  confirmSalePaid,
  confirmSalePickedUp,
  createSaleRecordDraft,
  returnPickedUpSale,
} from '../utils/salesEngine';
import { validateSizeGuideForPublish } from '../utils/sizeGuide';
import { validateStockAdjustment } from '../utils/stockAdjustment';

const CART_STORAGE_KEY = 'toko_sd_ist_cart_v1';

function buildInitialInventoryFromProducts(products: Product[]): InventoryRecord[] {
  const now = new Date().toISOString();
  return products.flatMap((product) =>
    product.variants.map((variant) => ({
      id: `${product.id}__${variant.id}`,
      productId: product.id,
      variantId: variant.id,
      productName: product.name,
      variantLabel: variant.label,
      physicalStock: variant.availableStock,
      paidUnpicked: 0,
      availableStock: variant.availableStock,
      averageCost: Math.round(variant.price * 0.72), // modal contoh demo (privat)
      lowStockThreshold: 3,
      updatedAt: now,
    })),
  );
}

function buildInitialDraftsFromProducts(products: Product[]): Record<string, SizeGuideDraft> {
  const now = new Date().toISOString();
  const drafts: Record<string, SizeGuideDraft> = {};
  for (const product of products) {
    if (product.sizeGuide) {
      drafts[product.id] = {
        ...product.sizeGuide,
        productId: product.id,
        updatedAt: now,
      };
    }
  }
  return drafts;
}

export interface StoreContextValue {
  products: Product[];
  categories: CategoryItem[];
  banners: BannerItem[];
  settings: StoreSettings;
  mediaAssets: MediaAssetDoc[];
  inventory: InventoryRecord[];
  movements: StockMovement[];
  purchases: PurchaseOrder[];
  receipts: PurchaseReceipt[];
  sales: SaleRecord[];
  reversals: SaleReversal[];
  sizeGuideDrafts: Record<string, SizeGuideDraft>;
  cart: CartItem[];
  loading: boolean;
  isDemo: boolean;
  addToCart: (
    productId: string,
    variantId: string,
    quantity: number,
    bundleSelection?: CartBundleSelection[],
  ) => void;
  updateCartQty: (productId: string, variantId: string, quantity: number) => void;
  removeFromCart: (productId: string, variantId: string) => void;
  acknowledgeCartPrices: (latestProducts: Product[]) => void;
  refreshCatalogForCheckout: () => Promise<Product[]>;
  saveProduct: (
    product: Product,
    metaByVariant?: Record<string, { averageCost?: number; lowStockThreshold?: number }>,
  ) => Promise<void>;
  toggleProductFeatured: (productId: string, featured: boolean) => Promise<void>;
  adjustVariantStock: (input: {
    productId: string;
    variantId: string;
    newPhysicalStock: number;
    reason: string;
  }) => Promise<void>;
  saveSizeGuideDraft: (productId: string, draft: SizeGuideDraft) => Promise<void>;
  publishSizeGuide: (productId: string, draft: SizeGuideDraft) => Promise<void>;
  unpublishSizeGuide: (productId: string) => Promise<void>;
  createPurchaseOrder: (input: {
    reference: string;
    supplier: string;
    purchaseDate: string;
    paymentStatus: SupplierPaymentStatus;
    items: Omit<PurchaseLineItem, 'receivedQty'>[];
    notes?: string;
  }) => Promise<PurchaseOrder>;
  updatePurchasePaymentStatus: (
    purchaseId: string,
    paymentStatus: SupplierPaymentStatus,
  ) => Promise<void>;
  recordPurchaseReceipt: (input: {
    purchaseId: string;
    receiptQuantities: Record<string, number>;
    actionId: string;
    receivedDate: string;
    notes?: string;
  }) => Promise<PurchaseReceipt>;
  createSale: (input: {
    source: SaleSource;
    paymentMethod: PaymentMethod;
    buyerName?: string;
    buyerPhone?: string;
    notes?: string;
    mode: 'unpaid' | 'paid_pending' | 'paid_and_picked';
    actionId: string;
    items: Array<{
      productId: string;
      variantId: string;
      productName: string;
      variantLabel: string;
      quantity: number;
      unitPrice: number;
    }>;
  }) => Promise<SaleRecord>;
  confirmSalePayment: (input: {
    saleId: string;
    actionId: string;
    payAndPickupNow?: boolean;
  }) => Promise<void>;
  confirmSalePickup: (input: { saleId: string; actionId: string }) => Promise<void>;
  cancelSale: (input: { saleId: string; reason: string; actionId: string }) => Promise<void>;
  recordSaleReturn: (input: {
    saleId: string;
    returnQtyByKey: Record<string, number>;
    resellable: boolean;
    reason: string;
    actionId: string;
  }) => Promise<SaleReversal>;
  saveProductImages: (productId: string, images: CloudinaryMediaRef[]) => Promise<void>;
  saveCategory: (category: CategoryItem) => Promise<void>;
  saveBanner: (banner: BannerItem) => Promise<void>;
  deleteBanner: (bannerId: string) => Promise<void>;
  saveSettings: (settings: StoreSettings) => Promise<void>;
  registerUploadedMedia: (
    media: CloudinaryMediaRef,
    slot: MediaSlot,
    targetId: string,
    targetLabel: string,
  ) => Promise<void>;
  detachMediaReference: (publicId: string, slot: MediaSlot, targetId: string) => Promise<void>;
  removeMediaAssetRecord: (assetId: string) => Promise<void>;
  exportBackupSnapshot: () => StoreBackupPayload;
  restoreBackupSnapshot: (payload: StoreBackupPayload) => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<Product[]>(DEMO_PRODUCTS);
  const [categories, setCategories] = useState<CategoryItem[]>(DEMO_CATEGORIES);
  const [banners, setBanners] = useState<BannerItem[]>(DEMO_BANNERS);
  const [settings, setSettings] = useState<StoreSettings>(DEMO_STORE_SETTINGS);
  const [mediaAssets, setMediaAssets] = useState<MediaAssetDoc[]>(DEMO_MEDIA_ASSETS);
  const [inventory, setInventory] = useState<InventoryRecord[]>(() =>
    buildInitialInventoryFromProducts(DEMO_PRODUCTS),
  );
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [purchases, setPurchases] = useState<PurchaseOrder[]>([]);
  const [receipts, setReceipts] = useState<PurchaseReceipt[]>([]);
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [reversals, setReversals] = useState<SaleReversal[]>([]);
  const [sizeGuideDrafts, setSizeGuideDrafts] = useState<Record<string, SizeGuideDraft>>(() =>
    buildInitialDraftsFromProducts(DEMO_PRODUCTS),
  );
  const [loading, setLoading] = useState<boolean>(!isDemoMode);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    if (!firestoreDb) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    async function loadFromFirestore() {
      if (!firestoreDb) return;
      try {
        // Kueri publik wajib memfilter active == true sesuai firestore.rules
        const [prodSnap, catSnap, bannerSnap, settingSnap] = await Promise.all([
          getDocs(query(collection(firestoreDb, 'products'), where('active', '==', true))),
          getDocs(collection(firestoreDb, 'categories')),
          getDocs(query(collection(firestoreDb, 'banners'), where('active', '==', true))),
          getDoc(doc(firestoreDb, 'publicSettings', 'store')),
        ]);

        if (cancelled) return;

        if (!prodSnap.empty) {
          const loadedProducts = prodSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Product, 'id'>),
          }));
          setProducts(loadedProducts);
          setInventory(buildInitialInventoryFromProducts(loadedProducts));
        }
        if (!catSnap.empty) {
          setCategories(
            catSnap.docs
              .map((d) => ({
                id: d.id as CategoryItem['id'],
                ...(d.data() as Omit<CategoryItem, 'id'>),
              }))
              .sort((a, b) => a.order - b.order),
          );
        }
        if (!bannerSnap.empty) {
          setBanners(
            bannerSnap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<BannerItem, 'id'>) }))
              .sort((a, b) => a.order - b.order),
          );
        }
        if (settingSnap.exists()) {
          setSettings({
            ...DEMO_STORE_SETTINGS,
            ...(settingSnap.data() as Partial<StoreSettings>),
          });
        }

        // Koleksi privat hanya bisa dibaca guru; kegagalan izin diabaikan untuk pengunjung publik
        try {
          const [
            allProdSnap,
            allBannerSnap,
            assets,
            invSnap,
            movSnap,
            draftSnap,
            poSnap,
            rcpSnap,
            saleSnap,
            revSnap,
          ] = await Promise.all([
            getDocs(collection(firestoreDb, 'products')),
            getDocs(collection(firestoreDb, 'banners')),
            fetchAllMediaAssetsFromFirestore(firestoreDb),
            getDocs(collection(firestoreDb, 'inventory')),
            getDocs(collection(firestoreDb, 'movements')),
            getDocs(collection(firestoreDb, 'sizeGuideDrafts')),
            getDocs(collection(firestoreDb, 'purchases')),
            getDocs(collection(firestoreDb, 'receipts')),
            getDocs(collection(firestoreDb, 'sales')),
            getDocs(collection(firestoreDb, 'reversals')),
          ]);
          if (!cancelled) {
            if (!allProdSnap.empty) {
              setProducts(
                allProdSnap.docs.map((d) => ({
                  id: d.id,
                  ...(d.data() as Omit<Product, 'id'>),
                })),
              );
            }
            if (!allBannerSnap.empty) {
              setBanners(
                allBannerSnap.docs
                  .map((d) => ({ id: d.id, ...(d.data() as Omit<BannerItem, 'id'>) }))
                  .sort((a, b) => a.order - b.order),
              );
            }
            setMediaAssets(assets);
            if (!invSnap.empty) {
              setInventory(
                invSnap.docs.map((d) => ({
                  id: d.id,
                  ...(d.data() as Omit<InventoryRecord, 'id'>),
                })),
              );
            }
            if (!movSnap.empty) {
              setMovements(
                movSnap.docs
                  .map((d) => ({
                    id: d.id,
                    ...(d.data() as Omit<StockMovement, 'id'>),
                  }))
                  .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
              );
            }
            if (!draftSnap.empty) {
              const map: Record<string, SizeGuideDraft> = {};
              for (const d of draftSnap.docs) {
                map[d.id] = { ...(d.data() as SizeGuideDraft), productId: d.id };
              }
              setSizeGuideDrafts(map);
            }
            if (!poSnap.empty) {
              setPurchases(
                poSnap.docs.map((d) => ({
                  id: d.id,
                  ...(d.data() as Omit<PurchaseOrder, 'id'>),
                })),
              );
            }
            if (!rcpSnap.empty) {
              setReceipts(
                rcpSnap.docs.map((d) => ({
                  id: d.id,
                  ...(d.data() as Omit<PurchaseReceipt, 'id'>),
                })),
              );
            }
            if (!saleSnap.empty) {
              setSales(
                saleSnap.docs.map((d) => ({
                  id: d.id,
                  ...(d.data() as Omit<SaleRecord, 'id'>),
                })),
              );
            }
            if (!revSnap.empty) {
              setReversals(
                revSnap.docs.map((d) => ({
                  id: d.id,
                  ...(d.data() as Omit<SaleReversal, 'id'>),
                })),
              );
            }
          }
        } catch {
          // Non-guru
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadFromFirestore();
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo<StoreContextValue>(
    () => ({
      products,
      categories,
      banners,
      settings,
      mediaAssets,
      inventory,
      movements,
      purchases,
      receipts,
      sales,
      reversals,
      sizeGuideDrafts,
      cart,
      loading,
      isDemo: isDemoMode,

      addToCart(productId, variantId, quantity, bundleSelection) {
        if (quantity <= 0) return;
        const product = products.find((p) => p.id === productId);
        let unitPrice: number | undefined;
        if (product) {
          if (bundleSelection && bundleSelection.length > 0 && product.isMandatoryBundle) {
            const selMap: Record<string, string> = {};
            for (const sel of bundleSelection) selMap[sel.componentId] = sel.variantId;
            unitPrice = getBundleUnitPrice(product, selMap);
          } else {
            unitPrice = product.variants.find((v) => v.id === variantId)?.price;
          }
        }

        setCart((prev) => {
          const existing = prev.find(
            (item) => item.productId === productId && item.variantId === variantId,
          );
          if (existing) {
            return prev.map((item) =>
              item.productId === productId && item.variantId === variantId
                ? {
                    ...item,
                    quantity: item.quantity + quantity,
                    addedUnitPrice:
                      typeof existing.addedUnitPrice === 'number'
                        ? existing.addedUnitPrice
                        : unitPrice,
                  }
                : item,
            );
          }
          return [
            ...prev,
            {
              productId,
              variantId,
              quantity,
              ...(typeof unitPrice === 'number' ? { addedUnitPrice: unitPrice } : {}),
              ...(bundleSelection && bundleSelection.length > 0 ? { bundleSelection } : {}),
            },
          ];
        });
      },

      acknowledgeCartPrices(latestProducts) {
        setCart((prev) =>
          prev.map((item) => {
            const product = latestProducts.find((p) => p.id === item.productId);
            if (!product) return item;
            if (
              item.bundleSelection &&
              item.bundleSelection.length > 0 &&
              product.isMandatoryBundle
            ) {
              const selMap: Record<string, string> = {};
              for (const sel of item.bundleSelection) selMap[sel.componentId] = sel.variantId;
              return { ...item, addedUnitPrice: getBundleUnitPrice(product, selMap) };
            }
            const variant = product.variants.find((v) => v.id === item.variantId);
            if (!variant) return item;
            return { ...item, addedUnitPrice: variant.price };
          }),
        );
      },

      async refreshCatalogForCheckout() {
        if (!firestoreDb) {
          return products;
        }
        const prodSnap = await getDocs(
          query(collection(firestoreDb, 'products'), where('active', '==', true)),
        );
        if (prodSnap.empty) {
          return products;
        }
        const latest = prodSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Product, 'id'>),
        }));
        setProducts(latest);
        return latest;
      },

      updateCartQty(productId, variantId, quantity) {
        if (quantity <= 0) {
          setCart((prev) =>
            prev.filter((item) => !(item.productId === productId && item.variantId === variantId)),
          );
          return;
        }
        setCart((prev) =>
          prev.map((item) =>
            item.productId === productId && item.variantId === variantId
              ? { ...item, quantity }
              : item,
          ),
        );
      },

      removeFromCart(productId, variantId) {
        setCart((prev) =>
          prev.filter((item) => !(item.productId === productId && item.variantId === variantId)),
        );
      },

      async saveProduct(product, metaByVariant) {
        const now = new Date().toISOString();
        const nextProduct: Product = { ...product, updatedAt: now };

        if (firestoreDb) {
          // Dokumen publik di `products` TIDAK boleh berisi modal/averageCost
          await setDoc(doc(firestoreDb, 'products', nextProduct.id), nextProduct, { merge: true });
        }

        setProducts((prev) => {
          const exists = prev.some((p) => p.id === nextProduct.id);
          return exists
            ? prev.map((p) => (p.id === nextProduct.id ? nextProduct : p))
            : [nextProduct, ...prev];
        });

        const nextInventoryEntries: InventoryRecord[] = [];
        for (const variant of nextProduct.variants) {
          const id = `${nextProduct.id}__${variant.id}`;
          const existing = inventory.find((inv) => inv.id === id);
          const meta = metaByVariant?.[variant.id];
          const paidUnpicked = existing?.paidUnpicked ?? 0;
          const physicalStock = existing ? existing.physicalStock : variant.availableStock;
          const record: InventoryRecord = {
            id,
            productId: nextProduct.id,
            variantId: variant.id,
            productName: nextProduct.name,
            variantLabel: variant.label,
            physicalStock,
            paidUnpicked,
            availableStock: Math.max(0, physicalStock - paidUnpicked),
            averageCost:
              typeof meta?.averageCost === 'number'
                ? Math.max(0, meta.averageCost)
                : existing?.averageCost ?? 0,
            lowStockThreshold:
              typeof meta?.lowStockThreshold === 'number'
                ? Math.max(0, meta.lowStockThreshold)
                : existing?.lowStockThreshold ?? 3,
            updatedAt: now,
          };
          nextInventoryEntries.push(record);
          if (firestoreDb) {
            await setDoc(doc(firestoreDb, 'inventory', id), record, { merge: true });
          }
        }

        setInventory((prev) => {
          const byId = new Map(prev.map((item) => [item.id, item]));
          for (const entry of nextInventoryEntries) byId.set(entry.id, entry);
          return Array.from(byId.values());
        });
      },

      async toggleProductFeatured(productId, featured) {
        const target = products.find((p) => p.id === productId);
        if (!target) return;
        const next: Product = { ...target, featured, updatedAt: new Date().toISOString() };
        if (firestoreDb) {
          await setDoc(doc(firestoreDb, 'products', productId), { featured, updatedAt: next.updatedAt }, { merge: true });
        }
        setProducts((prev) => prev.map((p) => (p.id === productId ? next : p)));
      },

      async adjustVariantStock({ productId, variantId, newPhysicalStock, reason }) {
        const invId = `${productId}__${variantId}`;
        const product = products.find((p) => p.id === productId);
        const variant = product?.variants.find((v) => v.id === variantId);
        if (!product || !variant) throw new Error('Produk atau varian tidak ditemukan.');

        const currentInv = inventory.find((i) => i.id === invId) || {
          id: invId,
          productId,
          variantId,
          productName: product.name,
          variantLabel: variant.label,
          physicalStock: variant.availableStock,
          paidUnpicked: 0,
          availableStock: variant.availableStock,
          averageCost: 0,
          lowStockThreshold: 3,
          updatedAt: new Date().toISOString(),
        };

        const check = validateStockAdjustment({
          currentPhysical: currentInv.physicalStock,
          paidUnpicked: currentInv.paidUnpicked,
          newPhysicalStock,
          reason,
        });
        if (!check.valid) {
          throw new Error(check.error || 'Koreksi stok tidak valid.');
        }

        const now = new Date().toISOString();
        const updatedInv: InventoryRecord = {
          ...currentInv,
          physicalStock: newPhysicalStock,
          availableStock: check.newAvailableStock,
          updatedAt: now,
        };
        const updatedProduct: Product = {
          ...product,
          variants: product.variants.map((v) =>
            v.id === variantId ? { ...v, availableStock: check.newAvailableStock } : v,
          ),
          updatedAt: now,
        };
        const movement: StockMovement = {
          id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productId,
          variantId,
          type: 'adjustment',
          quantity: Math.abs(check.physicalDelta),
          reason: reason.trim(),
          physicalDelta: check.physicalDelta,
          paidUnpickedDelta: 0,
          availableDelta: check.physicalDelta,
          physicalAfter: newPhysicalStock,
          paidUnpickedAfter: currentInv.paidUnpicked,
          availableAfter: check.newAvailableStock,
          createdAt: now,
        };

        if (firestoreDb) {
          await Promise.all([
            setDoc(doc(firestoreDb, 'inventory', invId), updatedInv, { merge: true }),
            setDoc(doc(firestoreDb, 'products', productId), updatedProduct, { merge: true }),
            setDoc(doc(firestoreDb, 'movements', movement.id), movement),
          ]);
        }

        setInventory((prev) => {
          const exists = prev.some((i) => i.id === invId);
          return exists ? prev.map((i) => (i.id === invId ? updatedInv : i)) : [...prev, updatedInv];
        });
        setProducts((prev) => prev.map((p) => (p.id === productId ? updatedProduct : p)));
        setMovements((prev) => [movement, ...prev]);
      },

      async saveSizeGuideDraft(productId, draft) {
        const now = new Date().toISOString();
        const nextDraft: SizeGuideDraft = {
          ...draft,
          productId,
          updatedAt: now,
        };
        if (firestoreDb) {
          await setDoc(doc(firestoreDb, 'sizeGuideDrafts', productId), nextDraft, { merge: true });
        }
        setSizeGuideDrafts((prev) => ({ ...prev, [productId]: nextDraft }));
      },

      async publishSizeGuide(productId, draft) {
        const product = products.find((p) => p.id === productId);
        if (!product) throw new Error('Produk tidak ditemukan.');
        const activeVariants = product.variants.filter((v) => v.active !== false);
        const validation = validateSizeGuideForPublish(draft, activeVariants);
        if (!validation.valid) {
          throw new Error(validation.errors[0]);
        }

        const now = new Date().toISOString();
        const publicGuide: SizeGuide = {
          title: draft.title.trim(),
          subtitle: draft.subtitle || 'Panduan ukuran / Sentimeter',
          template: draft.template,
          accent: draft.accent,
          published: true,
          isDemoData: draft.isDemoData,
          toleranceNote: draft.toleranceNote?.trim() || undefined,
          points: draft.points,
          columns: draft.columns,
          rows: draft.rows.filter((r) => activeVariants.some((v) => v.id === r.variantId)),
        };
        const nextDraft: SizeGuideDraft = {
          ...publicGuide,
          productId,
          published: true,
          updatedAt: now,
        };

        if (firestoreDb) {
          await Promise.all([
            setDoc(doc(firestoreDb, 'sizeGuideDrafts', productId), nextDraft, { merge: true }),
            setDoc(
              doc(firestoreDb, 'products', productId),
              { sizeGuide: publicGuide, updatedAt: now },
              { merge: true },
            ),
          ]);
        }

        setSizeGuideDrafts((prev) => ({ ...prev, [productId]: nextDraft }));
        setProducts((prev) =>
          prev.map((p) => (p.id === productId ? { ...p, sizeGuide: publicGuide, updatedAt: now } : p)),
        );
      },

      async unpublishSizeGuide(productId) {
        const now = new Date().toISOString();
        if (firestoreDb) {
          await setDoc(
            doc(firestoreDb, 'products', productId),
            { sizeGuide: deleteField(), updatedAt: now },
            { merge: true },
          );
          if (sizeGuideDrafts[productId]) {
            await setDoc(
              doc(firestoreDb, 'sizeGuideDrafts', productId),
              { published: false, updatedAt: now },
              { merge: true },
            );
          }
        }
        setProducts((prev) =>
          prev.map((p) => (p.id === productId ? { ...p, sizeGuide: null, updatedAt: now } : p)),
        );
        setSizeGuideDrafts((prev) => {
          const existing = prev[productId];
          if (!existing) return prev;
          return { ...prev, [productId]: { ...existing, published: false, updatedAt: now } };
        });
      },

      async createPurchaseOrder(input) {
        const now = new Date().toISOString();
        const cleanedSupplier = input.supplier.trim();
        if (!cleanedSupplier) {
          throw new Error('Nama pemasok atau penjahit wajib diisi.');
        }
        if (input.items.length === 0) {
          throw new Error('Tambahkan minimal satu varian yang dipesan.');
        }
        for (const item of input.items) {
          if (!Number.isInteger(item.orderedQty) || item.orderedQty <= 0) {
            throw new Error(`Jumlah dipesan untuk ${item.productName} · ${item.variantLabel} harus minimal 1.`);
          }
          if (!Number.isFinite(item.unitCost) || item.unitCost < 0) {
            throw new Error(`Biaya per unit untuk ${item.productName} · ${item.variantLabel} tidak valid.`);
          }
        }

        const poItems: PurchaseLineItem[] = input.items.map((item) => ({
          ...item,
          receivedQty: 0,
        }));
        const totalCost = poItems.reduce((sum, i) => sum + i.orderedQty * i.unitCost, 0);
        const order: PurchaseOrder = {
          id: `po-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          reference: input.reference.trim() || `PO-${String(purchases.length + 1).padStart(3, '0')}`,
          supplier: cleanedSupplier,
          purchaseDate: input.purchaseDate,
          paymentStatus: input.paymentStatus,
          status: 'ordered',
          items: poItems,
          totalCost,
          notes: input.notes?.trim() || undefined,
          createdAt: now,
          updatedAt: now,
        };

        if (firestoreDb) {
          await setDoc(doc(firestoreDb, 'purchases', order.id), order);
        }
        setPurchases((prev) => [order, ...prev]);
        return order;
      },

      async updatePurchasePaymentStatus(purchaseId, paymentStatus) {
        const now = new Date().toISOString();
        if (firestoreDb) {
          await setDoc(
            doc(firestoreDb, 'purchases', purchaseId),
            { paymentStatus, updatedAt: now },
            { merge: true },
          );
        }
        setPurchases((prev) =>
          prev.map((po) => (po.id === purchaseId ? { ...po, paymentStatus, updatedAt: now } : po)),
        );
      },

      async recordPurchaseReceipt(input) {
        const purchase = purchases.find((p) => p.id === input.purchaseId);
        if (!purchase) throw new Error('Pesanan pembelian tidak ditemukan.');

        const result = applyPurchaseReceipt({
          purchase,
          existingReceipts: receipts,
          inventory,
          products,
          receiptQuantities: input.receiptQuantities,
          actionId: input.actionId,
          receivedDate: input.receivedDate,
          notes: input.notes,
        });

        if (
          !result.ok ||
          !result.updatedPurchase ||
          !result.receipt ||
          !result.updatedInventory ||
          !result.updatedProducts ||
          !result.newMovements
        ) {
          throw new Error(result.error || 'Gagal menyimpan penerimaan barang.');
        }

        if (firestoreDb) {
          const writes: Promise<unknown>[] = [
            setDoc(doc(firestoreDb, 'purchases', result.updatedPurchase.id), result.updatedPurchase),
            setDoc(doc(firestoreDb, 'receipts', result.receipt.id), result.receipt),
          ];
          for (const mov of result.newMovements) {
            writes.push(setDoc(doc(firestoreDb, 'movements', mov.id), mov));
            const invRec = result.updatedInventory.find(
              (i) => i.productId === mov.productId && i.variantId === mov.variantId,
            );
            const prodRec = result.updatedProducts.find((p) => p.id === mov.productId);
            if (invRec) writes.push(setDoc(doc(firestoreDb, 'inventory', invRec.id), invRec));
            if (prodRec) writes.push(setDoc(doc(firestoreDb, 'products', prodRec.id), prodRec));
          }
          await Promise.all(writes);
        }

        setPurchases((prev) =>
          prev.map((p) => (p.id === result.updatedPurchase!.id ? result.updatedPurchase! : p)),
        );
        setReceipts((prev) => [result.receipt!, ...prev]);
        setInventory(result.updatedInventory);
        setProducts(result.updatedProducts);
        setMovements((prev) => [...result.newMovements!, ...prev]);

        return result.receipt;
      },

      async createSale(input) {
        if (input.paymentMethod === 'qris' && !settings.qrisEnabled) {
          throw new Error('Pembayaran QRIS belum diaktifkan di Pengaturan toko.');
        }
        if (input.items.length === 0) {
          throw new Error('Tambahkan minimal satu produk ke daftar penjualan.');
        }

        const orderNumber = `TRX-${String(sales.length + 1).padStart(3, '0')}`;
        const draft = createSaleRecordDraft({
          orderNumber,
          source: input.source,
          paymentMethod: input.paymentMethod,
          items: input.items,
          buyerName: input.buyerName,
          buyerPhone: input.buyerPhone,
          notes: input.notes,
        });

        if (input.mode === 'unpaid') {
          if (firestoreDb) {
            await setDoc(doc(firestoreDb, 'sales', draft.id), draft);
          }
          setSales((prev) => [draft, ...prev]);
          return draft;
        }

        const res = confirmSalePaid({
          sale: draft,
          inventory,
          products,
          actionId: input.actionId,
          payAndPickupNow: input.mode === 'paid_and_picked',
        });

        if (
          !res.ok ||
          !res.updatedSale ||
          !res.updatedInventory ||
          !res.updatedProducts ||
          !res.newMovements
        ) {
          throw new Error(res.error || 'Gagal mencatat penjualan.');
        }

        if (firestoreDb) {
          const writes: Promise<unknown>[] = [
            setDoc(doc(firestoreDb, 'sales', res.updatedSale.id), res.updatedSale),
          ];
          for (const mov of res.newMovements) {
            writes.push(setDoc(doc(firestoreDb, 'movements', mov.id), mov));
            const invRec = res.updatedInventory.find(
              (i) => i.productId === mov.productId && i.variantId === mov.variantId,
            );
            const prodRec = res.updatedProducts.find((p) => p.id === mov.productId);
            if (invRec) writes.push(setDoc(doc(firestoreDb, 'inventory', invRec.id), invRec));
            if (prodRec) writes.push(setDoc(doc(firestoreDb, 'products', prodRec.id), prodRec));
          }
          await Promise.all(writes);
        }

        setSales((prev) => [res.updatedSale!, ...prev]);
        setInventory(res.updatedInventory);
        setProducts(res.updatedProducts);
        setMovements((prev) => [...res.newMovements!, ...prev]);
        return res.updatedSale;
      },

      async confirmSalePayment({ saleId, actionId, payAndPickupNow }) {
        const sale = sales.find((s) => s.id === saleId);
        if (!sale) throw new Error('Transaksi tidak ditemukan.');
        const res = confirmSalePaid({ sale, inventory, products, actionId, payAndPickupNow });
        if (
          !res.ok ||
          !res.updatedSale ||
          !res.updatedInventory ||
          !res.updatedProducts ||
          !res.newMovements
        ) {
          throw new Error(res.error || 'Gagal mengonfirmasi pelunasan.');
        }

        if (firestoreDb) {
          const writes: Promise<unknown>[] = [
            setDoc(doc(firestoreDb, 'sales', res.updatedSale.id), res.updatedSale),
          ];
          for (const mov of res.newMovements) {
            writes.push(setDoc(doc(firestoreDb, 'movements', mov.id), mov));
            const invRec = res.updatedInventory.find(
              (i) => i.productId === mov.productId && i.variantId === mov.variantId,
            );
            const prodRec = res.updatedProducts.find((p) => p.id === mov.productId);
            if (invRec) writes.push(setDoc(doc(firestoreDb, 'inventory', invRec.id), invRec));
            if (prodRec) writes.push(setDoc(doc(firestoreDb, 'products', prodRec.id), prodRec));
          }
          await Promise.all(writes);
        }

        setSales((prev) => prev.map((s) => (s.id === saleId ? res.updatedSale! : s)));
        setInventory(res.updatedInventory);
        setProducts(res.updatedProducts);
        setMovements((prev) => [...res.newMovements!, ...prev]);
      },

      async confirmSalePickup({ saleId, actionId }) {
        const sale = sales.find((s) => s.id === saleId);
        if (!sale) throw new Error('Transaksi tidak ditemukan.');
        const res = confirmSalePickedUp({ sale, inventory, products, actionId });
        if (
          !res.ok ||
          !res.updatedSale ||
          !res.updatedInventory ||
          !res.updatedProducts ||
          !res.newMovements
        ) {
          throw new Error(res.error || 'Gagal menandai barang diambil.');
        }

        if (firestoreDb) {
          const writes: Promise<unknown>[] = [
            setDoc(doc(firestoreDb, 'sales', res.updatedSale.id), res.updatedSale),
          ];
          for (const mov of res.newMovements) {
            writes.push(setDoc(doc(firestoreDb, 'movements', mov.id), mov));
            const invRec = res.updatedInventory.find(
              (i) => i.productId === mov.productId && i.variantId === mov.variantId,
            );
            const prodRec = res.updatedProducts.find((p) => p.id === mov.productId);
            if (invRec) writes.push(setDoc(doc(firestoreDb, 'inventory', invRec.id), invRec));
            if (prodRec) writes.push(setDoc(doc(firestoreDb, 'products', prodRec.id), prodRec));
          }
          await Promise.all(writes);
        }

        setSales((prev) => prev.map((s) => (s.id === saleId ? res.updatedSale! : s)));
        setInventory(res.updatedInventory);
        setProducts(res.updatedProducts);
        setMovements((prev) => [...res.newMovements!, ...prev]);
      },

      async cancelSale({ saleId, reason, actionId }) {
        const sale = sales.find((s) => s.id === saleId);
        if (!sale) throw new Error('Transaksi tidak ditemukan.');

        if (sale.paymentStatus === 'unpaid') {
          const updated: SaleRecord = {
            ...sale,
            paymentStatus: 'cancelled_unpaid',
            pickupStatus: 'cancelled',
            notes: reason.trim() || sale.notes,
            updatedAt: new Date().toISOString(),
          };
          if (firestoreDb) {
            await setDoc(doc(firestoreDb, 'sales', updated.id), updated);
          }
          setSales((prev) => prev.map((s) => (s.id === saleId ? updated : s)));
          return;
        }

        const res = cancelPaidUnpickedSale({
          sale,
          existingReversals: reversals,
          inventory,
          products,
          reason,
          actionId,
        });
        if (
          !res.ok ||
          !res.updatedSale ||
          !res.reversal ||
          !res.updatedInventory ||
          !res.updatedProducts ||
          !res.newMovements
        ) {
          throw new Error(res.error || 'Gagal membatalkan transaksi.');
        }

        if (firestoreDb) {
          const writes: Promise<unknown>[] = [
            setDoc(doc(firestoreDb, 'sales', res.updatedSale.id), res.updatedSale),
            setDoc(doc(firestoreDb, 'reversals', res.reversal.id), res.reversal),
          ];
          for (const mov of res.newMovements) {
            writes.push(setDoc(doc(firestoreDb, 'movements', mov.id), mov));
            const invRec = res.updatedInventory.find(
              (i) => i.productId === mov.productId && i.variantId === mov.variantId,
            );
            const prodRec = res.updatedProducts.find((p) => p.id === mov.productId);
            if (invRec) writes.push(setDoc(doc(firestoreDb, 'inventory', invRec.id), invRec));
            if (prodRec) writes.push(setDoc(doc(firestoreDb, 'products', prodRec.id), prodRec));
          }
          await Promise.all(writes);
        }

        setSales((prev) => prev.map((s) => (s.id === saleId ? res.updatedSale! : s)));
        setReversals((prev) => [res.reversal!, ...prev]);
        setInventory(res.updatedInventory);
        setProducts(res.updatedProducts);
        setMovements((prev) => [...res.newMovements!, ...prev]);
      },

      async recordSaleReturn({ saleId, returnQtyByKey, resellable, reason, actionId }) {
        const sale = sales.find((s) => s.id === saleId);
        if (!sale) throw new Error('Transaksi tidak ditemukan.');

        const res = returnPickedUpSale({
          sale,
          existingReversals: reversals,
          inventory,
          products,
          returnQtyByKey,
          resellable,
          reason,
          actionId,
        });
        if (
          !res.ok ||
          !res.updatedSale ||
          !res.reversal ||
          !res.updatedInventory ||
          !res.updatedProducts ||
          !res.newMovements
        ) {
          throw new Error(res.error || 'Gagal mencatat retur.');
        }

        if (firestoreDb) {
          const writes: Promise<unknown>[] = [
            setDoc(doc(firestoreDb, 'sales', res.updatedSale.id), res.updatedSale),
            setDoc(doc(firestoreDb, 'reversals', res.reversal.id), res.reversal),
          ];
          for (const mov of res.newMovements) {
            writes.push(setDoc(doc(firestoreDb, 'movements', mov.id), mov));
          }
          for (const invRec of res.updatedInventory) {
            writes.push(setDoc(doc(firestoreDb, 'inventory', invRec.id), invRec));
          }
          for (const prodRec of res.updatedProducts) {
            writes.push(setDoc(doc(firestoreDb, 'products', prodRec.id), prodRec));
          }
          await Promise.all(writes);
        }

        setSales((prev) => prev.map((s) => (s.id === saleId ? res.updatedSale! : s)));
        setReversals((prev) => [res.reversal!, ...prev]);
        setInventory(res.updatedInventory);
        setProducts(res.updatedProducts);
        setMovements((prev) => [...res.newMovements!, ...prev]);
        return res.reversal;
      },

      async saveProductImages(productId, images) {
        const target = products.find((p) => p.id === productId);
        if (!target) throw new Error('Produk tidak ditemukan.');
        await saveProductImagesToFirestore(target, images, firestoreDb);
        setProducts((prev) =>
          prev.map((p) =>
            p.id === productId ? { ...p, images, updatedAt: new Date().toISOString() } : p,
          ),
        );
      },

      async saveCategory(category) {
        await saveCategoryToFirestore(category, firestoreDb);
        setCategories((prev) => {
          const exists = prev.some((c) => c.id === category.id);
          const next = exists
            ? prev.map((c) => (c.id === category.id ? category : c))
            : [...prev, category];
          return next.sort((a, b) => a.order - b.order);
        });
      },

      async saveBanner(banner) {
        await saveBannerToFirestore(banner, firestoreDb);
        setBanners((prev) => {
          const exists = prev.some((b) => b.id === banner.id);
          const next = exists
            ? prev.map((b) => (b.id === banner.id ? banner : b))
            : [...prev, banner];
          return next.sort((a, b) => a.order - b.order);
        });
      },

      async deleteBanner(bannerId) {
        await deleteBannerFromFirestore(bannerId, firestoreDb);
        setBanners((prev) => prev.filter((b) => b.id !== bannerId));
      },

      async saveSettings(nextSettings) {
        await saveStoreSettingsToFirestore(nextSettings, firestoreDb);
        setSettings({ ...nextSettings, updatedAt: new Date().toISOString() });
      },

      async registerUploadedMedia(media, slot, targetId, targetLabel) {
        const saved = await upsertMediaAssetToFirestore(
          media,
          slot,
          { targetType: slot, targetId, targetLabel },
          mediaAssets,
          firestoreDb,
        );
        setMediaAssets((prev) => {
          const exists = prev.some((item) => item.id === saved.id);
          return exists ? prev.map((item) => (item.id === saved.id ? saved : item)) : [saved, ...prev];
        });
      },

      async detachMediaReference(publicId, slot, targetId) {
        const updated = await detachMediaAssetReferenceInFirestore(
          publicId,
          slot,
          targetId,
          mediaAssets,
          firestoreDb,
        );
        if (updated) {
          setMediaAssets((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        }
      },

      async removeMediaAssetRecord(assetId) {
        await removeMediaAssetDocFromFirestore(assetId, firestoreDb);
        setMediaAssets((prev) => prev.filter((item) => item.id !== assetId));
      },

      exportBackupSnapshot() {
        return buildStoreBackupPayload({
          products,
          categories,
          banners,
          settings,
          inventory,
          movements,
          purchases,
          receipts,
          sales,
          reversals,
        });
      },

      async restoreBackupSnapshot(payload) {
        const { data } = payload;
        if (firestoreDb) {
          const writes: Promise<unknown>[] = [
            setDoc(doc(firestoreDb, 'publicSettings', 'store'), data.settings, { merge: true }),
          ];
          for (const p of data.products) writes.push(setDoc(doc(firestoreDb, 'products', p.id), p));
          for (const c of data.categories) writes.push(setDoc(doc(firestoreDb, 'categories', c.id), c));
          for (const b of data.banners) writes.push(setDoc(doc(firestoreDb, 'banners', b.id), b));
          for (const inv of data.inventory) writes.push(setDoc(doc(firestoreDb, 'inventory', inv.id), inv));
          for (const mov of data.movements) writes.push(setDoc(doc(firestoreDb, 'movements', mov.id), mov));
          for (const po of data.purchases) writes.push(setDoc(doc(firestoreDb, 'purchases', po.id), po));
          for (const rcp of data.receipts) writes.push(setDoc(doc(firestoreDb, 'receipts', rcp.id), rcp));
          for (const sale of data.sales) writes.push(setDoc(doc(firestoreDb, 'sales', sale.id), sale));
          for (const rev of data.reversals) writes.push(setDoc(doc(firestoreDb, 'reversals', rev.id), rev));
          await Promise.all(writes);
        }

        setProducts(data.products);
        setCategories(data.categories);
        setBanners(data.banners);
        setSettings(data.settings);
        setInventory(data.inventory);
        setMovements(data.movements);
        setPurchases(data.purchases);
        setReceipts(data.receipts);
        setSales(data.sales);
        setReversals(data.reversals);
      },
    }),
    [
      banners,
      cart,
      categories,
      inventory,
      loading,
      mediaAssets,
      movements,
      products,
      purchases,
      receipts,
      reversals,
      sales,
      settings,
      sizeGuideDrafts,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore harus digunakan di dalam StoreProvider.');
  }
  return ctx;
}
