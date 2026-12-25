import type { CloudinaryMediaRef } from './media';

export type GenderGroup = 'Putra' | 'Putri' | 'Umum';
export type UniformDayGroup = 'Senin-Selasa' | 'Rabu-Kamis' | 'Jumat-Sabtu';
export type ProductCategoryKey = 'seragam' | 'tas' | 'buku' | 'songkok' | 'lainnya' | (string & {});

export type SizeGuideTemplate = 'baju' | 'jilbab' | 'rok-celana' | 'set' | 'songkok' | 'tas' | 'kustom';

export interface SizeGuidePoint {
  code: string;
  label: string;
  description: string;
}

export interface SizeGuideColumn {
  key: string;
  label: string;
}

export interface SizeGuideRow {
  variantId: string;
  sizeLabel: string;
  values: Record<string, string>;
}

export interface SizeGuide {
  title: string;
  subtitle?: string;
  template: SizeGuideTemplate;
  accent: GenderGroup;
  published: boolean;
  isDemoData?: boolean;
  toleranceNote?: string;
  points: SizeGuidePoint[];
  columns: SizeGuideColumn[];
  rows: SizeGuideRow[];
}

export interface ProductVariant {
  id: string;
  label: string;
  price: number;
  availableStock: number;
  active: boolean;
}

export interface BundleComponent {
  id: string;
  label: string;
  guideLinkLabel?: string;
  variants: ProductVariant[];
  sizeGuide?: SizeGuide | null;
}

export interface CartBundleSelection {
  componentId: string;
  componentLabel: string;
  variantId: string;
  variantLabel: string;
}

export interface Product {
  id: string;
  name: string;
  category: ProductCategoryKey;
  gender: GenderGroup;
  dayGroups?: UniformDayGroup[];
  isSports?: boolean;
  isSetSingleSize?: boolean;
  isMandatoryBundle?: boolean;
  bundlePriceMode?: 'fixed' | 'sum_components';
  bundleFixedPrice?: number;
  bundleComponents?: BundleComponent[];
  description: string;
  discountPercent?: number;
  featured?: boolean;
  active: boolean;
  images: CloudinaryMediaRef[];
  variants: ProductVariant[];
  sizeGuide?: SizeGuide | null;
  updatedAt?: string;
}

export interface CategoryItem {
  id: ProductCategoryKey;
  title: string;
  description: string;
  order: number;
  image?: CloudinaryMediaRef | null;
}

export interface BannerItem {
  id: string;
  title: string;
  description: string;
  buttonLabel: string;
  buttonTarget: string;
  active: boolean;
  order: number;
  image?: CloudinaryMediaRef | null;
  updatedAt?: string;
}

export interface BellNoticeItem {
  title: string;
  description: string;
}

export interface BellNoticeConfig {
  subtitle: string;
  items: BellNoticeItem[];
}

export interface StoreSettings {
  storeName: string;
  address: string;
  whatsappNumber: string;
  serviceHours: string;
  orderGuide?: string;
  bankAccountInfo: string;
  cashEnabled: boolean;
  transferEnabled: boolean;
  qrisEnabled: boolean;
  logo?: CloudinaryMediaRef | null;
  qrisImage?: CloudinaryMediaRef | null;
  updatedAt?: string;
}

export interface CartItem {
  productId: string;
  variantId: string;
  quantity: number;
  addedUnitPrice?: number;
  bundleSelection?: CartBundleSelection[];
}

export interface InventoryRecord {
  id: string; // `${productId}__${variantId}`
  productId: string;
  variantId: string;
  productName: string;
  variantLabel: string;
  physicalStock: number;
  paidUnpicked: number;
  availableStock: number;
  averageCost: number;
  lowStockThreshold: number;
  damagedStock?: number;
  updatedAt: string;
}

export interface StockMovement {
  id: string;
  productId: string;
  variantId: string;
  type: 'initial' | 'adjustment' | 'receipt' | 'sale_paid' | 'sale_picked' | 'reversal_cancel' | 'reversal_return';
  quantity: number;
  reason: string;
  referenceId?: string;
  physicalDelta: number;
  paidUnpickedDelta: number;
  availableDelta: number;
  physicalAfter: number;
  paidUnpickedAfter: number;
  availableAfter: number;
  unitCost?: number;
  createdAt: string;
}

export interface SizeGuideDraft extends SizeGuide {
  productId: string;
  updatedAt: string;
}

export type SupplierPaymentStatus = 'unpaid' | 'partial' | 'paid';
export type PurchaseStatus = 'ordered' | 'partial' | 'completed';

export interface PurchaseLineItem {
  productId: string;
  variantId: string;
  productName: string;
  variantLabel: string;
  orderedQty: number;
  receivedQty: number;
  unitCost: number;
}

export interface PurchaseOrder {
  id: string;
  reference: string;
  supplier: string;
  purchaseDate: string; // YYYY-MM-DD
  paymentStatus: SupplierPaymentStatus;
  status: PurchaseStatus;
  items: PurchaseLineItem[];
  totalCost: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReceiptLineItem {
  productId: string;
  variantId: string;
  productName: string;
  variantLabel: string;
  receivedQty: number;
  unitCost: number;
  lineTotalCost: number;
  newAverageCost: number;
}

export interface PurchaseReceipt {
  id: string;
  purchaseId: string;
  purchaseReference: string;
  actionId: string;
  receivedDate: string;
  items: ReceiptLineItem[];
  totalReceivedQty: number;
  totalReceivedCost: number;
  notes?: string;
  createdAt: string;
}

export type SaleSource = 'whatsapp' | 'store';
export type PaymentMethod = 'cash' | 'transfer' | 'qris';
export type SalePaymentStatus = 'unpaid' | 'paid' | 'cancelled_unpaid' | 'refunded';
export type SalePickupStatus = 'pending' | 'picked_up' | 'cancelled';

export interface SaleLineItem {
  productId: string;
  variantId: string;
  productName: string;
  variantLabel: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  unitCogs?: number;
  lineCogs?: number;
  returnedQty?: number;
}

export interface SaleRecord {
  id: string;
  orderNumber: string;
  source: SaleSource;
  buyerName?: string;
  buyerPhone?: string;
  paymentMethod: PaymentMethod;
  paymentStatus: SalePaymentStatus;
  pickupStatus: SalePickupStatus;
  items: SaleLineItem[];
  totalAmount: number;
  totalCogs: number;
  grossProfit: number;
  processedActionIds: string[];
  paidAt?: string;
  pickedUpAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SaleReversal {
  id: string;
  originalSaleId: string;
  orderNumber: string;
  type: 'cancel_paid_unpicked' | 'return_after_pickup';
  items: {
    productId: string;
    variantId: string;
    productName: string;
    variantLabel: string;
    quantity: number;
    refundUnitPrice: number;
    originalUnitCogs: number;
  }[];
  refundAmount: number;
  cogsReversed: number;
  resellable: boolean;
  reason: string;
  actionId: string;
  reversedAt: string;
  createdAt: string;
}
