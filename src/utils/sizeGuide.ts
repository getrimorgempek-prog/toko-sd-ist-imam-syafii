import type {
  Product,
  ProductVariant,
  SizeGuide,
  SizeGuideColumn,
  SizeGuideDraft,
  SizeGuidePoint,
  SizeGuideTemplate,
} from '../types/store';

export interface SizeGuideTemplateDef {
  id: SizeGuideTemplate;
  label: string;
  defaultTitle: string;
  points: SizeGuidePoint[];
  columns: SizeGuideColumn[];
}

export const SIZE_GUIDE_TEMPLATES: Record<SizeGuideTemplate, SizeGuideTemplateDef> = {
  baju: {
    id: 'baju',
    label: 'Baju / Atasan',
    defaultTitle: 'Atasan seragam',
    points: [
      { code: 'A', label: 'Lebar dada', description: 'Diukur dari ketiak kiri ke kanan.' },
      { code: 'B', label: 'Panjang baju', description: 'Dari bahu hingga kelim bawah.' },
      { code: 'C', label: 'Panjang lengan', description: 'Dari bahu ke ujung lengan.' },
    ],
    columns: [
      { key: 'dada', label: 'Lebar dada' },
      { key: 'panjang', label: 'Panjang baju' },
      { key: 'lengan', label: 'Panjang lengan' },
    ],
  },
  'rok-celana': {
    id: 'rok-celana',
    label: 'Celana / Rok',
    defaultTitle: 'Bawahan seragam',
    points: [
      { code: 'A', label: 'Lingkar pinggang', description: 'Keliling tepi atas ban pinggang.' },
      { code: 'B', label: 'Lingkar pinggul', description: 'Bagian terlebar di bawah pinggang.' },
      { code: 'C', label: 'Panjang', description: 'Dari tepi atas ban pinggang hingga ujung bawah.' },
    ],
    columns: [
      { key: 'pinggang', label: 'Pinggang' },
      { key: 'pinggul', label: 'Pinggul' },
      { key: 'panjang', label: 'Panjang' },
    ],
  },
  jilbab: {
    id: 'jilbab',
    label: 'Jilbab Putri',
    defaultTitle: 'Jilbab putri',
    points: [
      { code: 'A', label: 'Panjang depan', description: 'Dari dagu ke ujung depan.' },
      { code: 'B', label: 'Panjang belakang', description: 'Dari puncak kepala ke ujung belakang.' },
      { code: 'C', label: 'Lingkar wajah', description: 'Keliling bukaan wajah tanpa menarik kain.' },
    ],
    columns: [
      { key: 'depan', label: 'Panjang depan' },
      { key: 'belakang', label: 'Panjang belakang' },
      { key: 'wajah', label: 'Lingkar wajah' },
    ],
  },
  set: {
    id: 'set',
    label: 'Set 1 Ukuran',
    defaultTitle: 'Set seragam',
    points: [
      { code: 'A', label: 'Lebar dada', description: 'Atasan dari ketiak kiri ke kanan.' },
      { code: 'B', label: 'Panjang baju', description: 'Atasan dari bahu hingga kelim.' },
      { code: 'C', label: 'Panjang lengan', description: 'Dari bahu ke ujung lengan.' },
      { code: 'D', label: 'Panjang bawahan', description: 'Dari tepi atas pinggang hingga ujung bawah.' },
    ],
    columns: [
      { key: 'dada', label: 'Lebar dada' },
      { key: 'baju', label: 'Panjang baju' },
      { key: 'lengan', label: 'Panjang lengan' },
      { key: 'bawahan', label: 'Panjang rok/celana' },
    ],
  },
  songkok: {
    id: 'songkok',
    label: 'Songkok',
    defaultTitle: 'Songkok hitam',
    points: [
      { code: 'A', label: 'Lingkar kepala', description: 'Ukur keliling kepala di atas alis.' },
    ],
    columns: [{ key: 'kepala', label: 'Lingkar kepala' }],
  },
  tas: {
    id: 'tas',
    label: 'Tas Sekolah',
    defaultTitle: 'Tas sekolah',
    points: [
      { code: 'A', label: 'Tinggi', description: 'Tinggi tas dari dasar ke puncak.' },
      { code: 'B', label: 'Lebar', description: 'Lebar tas sisi kiri ke kanan.' },
      { code: 'C', label: 'Kedalaman', description: 'Tebal tas depan ke belakang.' },
    ],
    columns: [
      { key: 'tinggi', label: 'Tinggi' },
      { key: 'lebar', label: 'Lebar' },
      { key: 'kedalaman', label: 'Kedalaman' },
    ],
  },
  kustom: {
    id: 'kustom',
    label: 'Kustom',
    defaultTitle: 'Panduan ukuran',
    points: [{ code: 'A', label: 'Ukuran utama', description: 'Jelaskan titik ukur dari penjahit.' }],
    columns: [{ key: 'ukur1', label: 'Kolom 1' }],
  },
};

/**
 * Mengurai angka positif dalam cm dengan dukungan koma desimal (mis. "36,5" atau "36.5").
 */
export function parsePositiveCm(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned) return null;
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return null;
  return num;
}

/**
 * Membuat draf panduan kosong (tanpa mengisi angka perkiraan) dengan satu baris per varian aktif.
 */
export function createEmptySizeGuideDraft(
  product: Product,
  template: SizeGuideTemplate = 'baju',
): SizeGuideDraft {
  const def = SIZE_GUIDE_TEMPLATES[template];
  const activeVariants = product.variants.filter((v) => v.active !== false);

  return {
    productId: product.id,
    title: def.defaultTitle,
    subtitle: 'Panduan ukuran / Sentimeter',
    template,
    accent: product.gender,
    published: false,
    isDemoData: false,
    toleranceNote: '',
    points: def.points.map((p) => ({ ...p })),
    columns: def.columns.map((c) => ({ ...c })),
    rows: activeVariants.map((variant) => ({
      variantId: variant.id,
      sizeLabel: variant.label,
      values: Object.fromEntries(def.columns.map((c) => [c.key, ''])),
    })),
    updatedAt: new Date().toISOString(),
  };
}

export function validateSizeGuideForPublish(
  draft: SizeGuide,
  activeVariants: ProductVariant[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!draft.title.trim()) {
    errors.push('Judul panduan wajib diisi.');
  }
  if (draft.columns.length === 0) {
    errors.push('Tambahkan minimal satu kolom ukuran.');
  }
  if (activeVariants.length === 0) {
    errors.push('Produk tidak memiliki varian aktif.');
  }

  for (const col of draft.columns) {
    if (!col.label.trim()) {
      errors.push('Semua label kolom ukuran wajib diisi.');
    }
  }

  for (const variant of activeVariants) {
    const row = draft.rows.find((r) => r.variantId === variant.id);
    if (!row) {
      errors.push(`Baris ukuran untuk varian "${variant.label}" belum tersedia.`);
      continue;
    }
    for (const col of draft.columns) {
      const val = row.values[col.key] || '';
      if (parsePositiveCm(val) === null) {
        errors.push(
          `Nilai "${col.label || col.key}" pada varian "${variant.label}" harus berupa angka positif dalam cm (contoh: 36,5).`,
        );
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Panduan ukuran hanya boleh tampil kepada wali murid jika:
 * 1. Sudah diterbitkan oleh guru (`published === true`).
 * 2. Memiliki minimal satu kolom dan satu baris ukuran.
 * 3. Setiap varian aktif pada produk memiliki baris yang cocok dengan seluruh kolom terisi.
 */
export function isSizeGuideDisplayable(product: Product): boolean {
  const guide = product.sizeGuide;
  if (!guide || !guide.published) return false;
  if (guide.columns.length === 0 || guide.rows.length === 0) return false;

  const activeVariants = product.variants.filter((v) => v.active !== false);
  if (activeVariants.length === 0) return false;

  return activeVariants.every((variant) => {
    const row = guide.rows.find((r) => r.variantId === variant.id);
    if (!row) return false;
    return guide.columns.every((col) => {
      const val = row.values[col.key];
      return typeof val === 'string' && val.trim().length > 0;
    });
  });
}
