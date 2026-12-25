import type { CloudinaryMediaRef, MediaAssetDoc } from '../types/media';
import type { BannerItem, CategoryItem, Product, SizeGuide, StoreSettings } from '../types/store';

function demoImg(url: string, publicId: string, alt: string): CloudinaryMediaRef {
  return {
    url,
    public_id: publicId,
    resource_type: 'image',
    version: 1,
    width: 627,
    height: 627,
    format: 'png',
    alt,
    isPrimary: true,
    order: 0,
  };
}

function makeSetPutraGuide(title: string): SizeGuide {
  return {
    title,
    subtitle: 'Panduan ukuran / Sentimeter (Contoh)',
    template: 'set',
    accent: 'Putra',
    published: true,
    isDemoData: true,
    toleranceNote:
      'Bentangkan pakaian di permukaan rata. Ukur panjang celana dari ban pinggang (toleransi jahit ±1–2 cm).',
    points: [
      { code: 'A', label: 'Lebar dada', description: 'Ukur mendatar dari ketiak kiri ke ketiak kanan.' },
      { code: 'B', label: 'Panjang baju', description: 'Ukur dari pangkal bahu sampai tepi bawah baju.' },
      { code: 'C', label: 'Panjang lengan', description: 'Ukur dari jahitan bahu sampai ujung lengan.' },
      {
        code: 'D',
        label: 'Panjang celana',
        description: 'Ukur dari tepi atas ban pinggang sampai ujung bawah celana.',
      },
      {
        code: 'E',
        label: 'Lingkar pinggang',
        description: 'Ukur keliling ban pinggang celana dalam posisi rata.',
      },
    ],
    columns: [
      { key: 'dada', label: 'Lebar dada' },
      { key: 'baju', label: 'Panjang baju' },
      { key: 'lengan', label: 'Panjang lengan' },
      { key: 'celana', label: 'Panjang celana' },
      { key: 'pinggang', label: 'Lingkar pinggang' },
    ],
    rows: [
      {
        variantId: 'v-s',
        sizeLabel: 'Set S',
        values: { dada: '36', baju: '48', lengan: '17', celana: '68', pinggang: '56' },
      },
      {
        variantId: 'v-m',
        sizeLabel: 'Set M',
        values: { dada: '39', baju: '52', lengan: '18', celana: '74', pinggang: '60' },
      },
      {
        variantId: 'v-l',
        sizeLabel: 'Set L',
        values: { dada: '42', baju: '56', lengan: '19', celana: '80', pinggang: '64' },
      },
      {
        variantId: 'v-xl',
        sizeLabel: 'Set XL',
        values: { dada: '45', baju: '60', lengan: '20', celana: '86', pinggang: '68' },
      },
    ],
  };
}

function makeSetPutriGuide(title: string): SizeGuide {
  return {
    title,
    subtitle: 'Panduan ukuran / Sentimeter (Contoh)',
    template: 'set',
    accent: 'Putri',
    published: true,
    isDemoData: true,
    toleranceNote: 'Toleransi jahit ±1–2 cm. Data contoh, konfirmasikan dengan penjahit.',
    points: [
      { code: 'A', label: 'Lebar dada', description: 'Ukur mendatar dari ketiak kiri ke ketiak kanan.' },
      { code: 'B', label: 'Panjang baju', description: 'Ukur dari pangkal bahu sampai tepi bawah baju.' },
      { code: 'C', label: 'Panjang lengan', description: 'Ukur dari jahitan bahu sampai ujung lengan.' },
      { code: 'D', label: 'Panjang rok', description: 'Ukur dari tepi atas ban pinggang sampai ujung bawah rok.' },
    ],
    columns: [
      { key: 'dada', label: 'Lebar dada' },
      { key: 'baju', label: 'Panjang baju' },
      { key: 'lengan', label: 'Panjang lengan' },
      { key: 'rok', label: 'Panjang rok' },
    ],
    rows: [
      { variantId: 'v-s', sizeLabel: 'Set S', values: { dada: '36', baju: '50', lengan: '41', rok: '70' } },
      { variantId: 'v-m', sizeLabel: 'Set M', values: { dada: '39', baju: '54', lengan: '44', rok: '75' } },
      { variantId: 'v-l', sizeLabel: 'Set L', values: { dada: '42', baju: '58', lengan: '47', rok: '80' } },
      { variantId: 'v-xl', sizeLabel: 'Set XL', values: { dada: '45', baju: '62', lengan: '50', rok: '85' } },
    ],
  };
}

function makeJilbabGuide(title: string): SizeGuide {
  return {
    title,
    subtitle: 'Panduan ukuran / Sentimeter (Contoh)',
    template: 'jilbab',
    accent: 'Putri',
    published: true,
    isDemoData: true,
    toleranceNote: 'Ukur kain dalam keadaan rata tanpa ditarik. Data contoh.',
    points: [
      { code: 'A', label: 'Panjang depan', description: 'Ukur dari bawah dagu sampai ujung depan jilbab.' },
      { code: 'B', label: 'Panjang belakang', description: 'Ukur dari puncak kepala sampai ujung belakang jilbab.' },
      { code: 'C', label: 'Bukaan wajah', description: 'Ukur keliling bukaan wajah tanpa menarik kain.' },
    ],
    columns: [
      { key: 'depan', label: 'Panjang depan' },
      { key: 'belakang', label: 'Panjang belakang' },
      { key: 'wajah', label: 'Bukaan wajah' },
    ],
    rows: [
      { variantId: 'v-s', sizeLabel: 'S', values: { depan: '50', belakang: '68', wajah: '24' } },
      { variantId: 'v-m', sizeLabel: 'M', values: { depan: '56', belakang: '76', wajah: '25' } },
      { variantId: 'v-l', sizeLabel: 'L', values: { depan: '62', belakang: '84', wajah: '26' } },
    ],
  };
}

function makeSportsGuide(): SizeGuide {
  return {
    title: 'Set Seragam Olahraga',
    subtitle: 'Panduan ukuran / Sentimeter (Contoh)',
    template: 'set',
    accent: 'Umum',
    published: true,
    isDemoData: true,
    toleranceNote: 'Wajib 1 set ukuran sama (unisex). Data contoh, konfirmasikan dengan penjahit.',
    points: [
      { code: 'A', label: 'Lebar dada', description: 'Ukur mendatar dari ketiak kiri ke ketiak kanan.' },
      { code: 'B', label: 'Panjang baju', description: 'Ukur dari pangkal bahu sampai tepi bawah baju.' },
      { code: 'C', label: 'Panjang celana', description: 'Ukur dari karet pinggang sampai ujung bawah celana.' },
    ],
    columns: [
      { key: 'dada', label: 'Lebar dada' },
      { key: 'baju', label: 'Panjang baju' },
      { key: 'celana', label: 'Panjang celana' },
    ],
    rows: [
      { variantId: 'v-s', sizeLabel: 'Set S', values: { dada: '36', baju: '48', celana: '68' } },
      { variantId: 'v-m', sizeLabel: 'Set M', values: { dada: '39', baju: '52', celana: '74' } },
      { variantId: 'v-l', sizeLabel: 'Set L', values: { dada: '42', baju: '56', celana: '80' } },
      { variantId: 'v-xl', sizeLabel: 'Set XL', values: { dada: '45', baju: '60', celana: '86' } },
    ],
  };
}

export const DEMO_STORE_SETTINGS: StoreSettings = {
  storeName: "Toko SD IST Imam Syafi'i (Mode Demo)",
  address: "Lingkungan Sekolah SD IST Imam Syafi'i",
  whatsappNumber: '',
  serviceHours: 'Senin–Jumat, 07.00–13.30 WIB (Pengambilan di sekolah)',
  bankAccountInfo: 'Transfer Bank — belum dikonfigurasi (Mode Demo)',
  cashEnabled: true,
  transferEnabled: true,
  qrisEnabled: false,
  logo: null,
  qrisImage: null,
};

export const DEMO_CATEGORIES: CategoryItem[] = [
  {
    id: 'seragam',
    title: 'Seragam',
    description: 'Merah putih, hijau, pramuka, olahraga, jilbab',
    order: 1,
    image: {
      url: '/assets/v8/cat-seragam.png',
      public_id: 'demo/cat-seragam',
      resource_type: 'image',
      version: 1,
      width: 1086,
      height: 362,
      format: 'png',
      alt: "Kategori Seragam sekolah SD IST Imam Syafi'i",
    },
  },
  {
    id: 'tas',
    title: 'Tas sekolah',
    description: 'Ransel untuk sekolah',
    order: 2,
    image: {
      url: '/assets/v8/cat-tas.png',
      public_id: 'demo/cat-tas',
      resource_type: 'image',
      version: 1,
      width: 1086,
      height: 362,
      format: 'png',
      alt: "Kategori Tas sekolah SD IST Imam Syafi'i",
    },
  },
  {
    id: 'songkok',
    title: 'Songkok',
    description: 'Pilihan ukuran songkok',
    order: 3,
    image: {
      url: '/assets/v8/cat-songkok.png',
      public_id: 'demo/cat-songkok',
      resource_type: 'image',
      version: 1,
      width: 1086,
      height: 362,
      format: 'png',
      alt: "Kategori Songkok SD IST Imam Syafi'i",
    },
  },
  {
    id: 'buku',
    title: 'Buku',
    description: 'Buku LKS, Diniyah, dan tulis',
    order: 4,
    image: {
      url: '/assets/v8/cat-buku.png',
      public_id: 'demo/cat-buku',
      resource_type: 'image',
      version: 1,
      width: 1086,
      height: 362,
      format: 'png',
      alt: "Kategori Buku sekolah SD IST Imam Syafi'i",
    },
  },
  {
    id: 'lainnya',
    title: 'Lainnya',
    description: 'Kaos kaki, ikat pinggang, dan perlengkapan pendukung.',
    order: 5,
    image: null,
  },
];

export const ACTIVITY_BANNER_PREFIX = 'kegiatan-';

export function isActivityBanner(banner: Pick<BannerItem, 'id'>): boolean {
  return banner.id.startsWith(ACTIVITY_BANNER_PREFIX);
}

export const DEFAULT_ACTIVITY_BANNERS: BannerItem[] = [
  {
    id: 'kegiatan-1',
    title: 'Upacara bendera',
    description: 'Setiap Senin sebelum pelajaran dimulai.',
    buttonLabel: '',
    buttonTarget: '',
    active: true,
    order: 101,
    image: null,
  },
  {
    id: 'kegiatan-2',
    title: 'Kegiatan belajar & tahfizh',
    description: "Membentuk generasi berilmu, beradab, dan hafizh Al-Qur'an.",
    buttonLabel: '',
    buttonTarget: '',
    active: true,
    order: 102,
    image: null,
  },
  {
    id: 'kegiatan-3',
    title: 'Ekstrakurikuler & Pramuka',
    description: 'Melatih kemandirian, disiplin, dan kebersamaan siswa.',
    buttonLabel: '',
    buttonTarget: '',
    active: true,
    order: 103,
    image: null,
  },
];

export const DEMO_BANNERS: BannerItem[] = [
  {
    id: 'banner-utama-1',
    title: "SD IST Imam Syafi'i",
    description: 'Tulungagung',
    buttonLabel: 'Beli Sekarang',
    buttonTarget: '/katalog',
    active: true,
    order: 1,
    image: null,
  },
  ...DEFAULT_ACTIVITY_BANNERS,
];

export const DEMO_PRODUCTS: Product[] = [
  // === SERAGAM MERAH PUTIH (Senin–Selasa) ===
  {
    id: 'prod-seragam-merah-putih-putra',
    name: 'Seragam Merah Putih Putra',
    category: 'seragam',
    gender: 'Putra',
    dayGroups: ['Senin-Selasa'],
    isSetSingleSize: true,
    description:
      'Set seragam Merah Putih Putra (atasan & celana ukuran sama). Harga dan stok contoh; sesuaikan dengan data penjahit/sekolah.',
    discountPercent: 10,
    featured: true,
    active: true,
    images: [
      demoImg(
        '/assets/v8/demo-kemeja-putih.png',
        'demo/seragam-merah-putih-putra',
        'Seragam Merah Putih Putra',
      ),
    ],
    variants: [
      { id: 'v-s', label: 'Set S', price: 155000, availableStock: 5, active: true },
      { id: 'v-m', label: 'Set M', price: 165000, availableStock: 6, active: true },
      { id: 'v-l', label: 'Set L', price: 175000, availableStock: 3, active: true },
      { id: 'v-xl', label: 'Set XL', price: 185000, availableStock: 2, active: true },
    ],
    sizeGuide: makeSetPutraGuide('Seragam Merah Putih Putra'),
  },
  {
    id: 'prod-seragam-merah-putih-putri',
    name: 'Seragam Merah Putih Putri',
    category: 'seragam',
    gender: 'Putri',
    dayGroups: ['Senin-Selasa'],
    isSetSingleSize: true,
    description:
      'Set seragam Merah Putih Putri (atasan & rok ukuran sama). Jilbab dijual terpisah. Harga dan stok contoh.',
    discountPercent: 10,
    featured: true,
    active: true,
    images: [
      demoImg(
        '/assets/v8/demo-blus-putih.png',
        'demo/seragam-merah-putih-putri',
        'Seragam Merah Putih Putri',
      ),
    ],
    variants: [
      { id: 'v-s', label: 'Set S', price: 160000, availableStock: 4, active: true },
      { id: 'v-m', label: 'Set M', price: 170000, availableStock: 5, active: true },
      { id: 'v-l', label: 'Set L', price: 180000, availableStock: 3, active: true },
      { id: 'v-xl', label: 'Set XL', price: 190000, availableStock: 2, active: true },
    ],
    sizeGuide: makeSetPutriGuide('Seragam Merah Putih Putri'),
  },

  // === SERAGAM HIJAU (Rabu–Kamis) ===
  {
    id: 'prod-seragam-hijau-putra',
    name: 'Seragam Hijau Putra',
    category: 'seragam',
    gender: 'Putra',
    dayGroups: ['Rabu-Kamis'],
    isSetSingleSize: true,
    description:
      'Set seragam Hijau Putra (atasan & celana ukuran sama). Harga dan stok contoh; sesuaikan dengan data penjahit/sekolah.',
    featured: false,
    active: true,
    images: [
      demoImg(
        '/assets/v8/demo-seragam-putih.png',
        'demo/seragam-hijau-putra',
        'Seragam Hijau Putra',
      ),
    ],
    variants: [
      { id: 'v-s', label: 'Set S', price: 160000, availableStock: 4, active: true },
      { id: 'v-m', label: 'Set M', price: 170000, availableStock: 5, active: true },
      { id: 'v-l', label: 'Set L', price: 180000, availableStock: 3, active: true },
      { id: 'v-xl', label: 'Set XL', price: 190000, availableStock: 1, active: true },
    ],
    sizeGuide: makeSetPutraGuide('Seragam Hijau Putra'),
  },
  {
    id: 'prod-seragam-hijau-putri',
    name: 'Seragam Hijau Putri',
    category: 'seragam',
    gender: 'Putri',
    dayGroups: ['Rabu-Kamis'],
    isSetSingleSize: true,
    description:
      'Set seragam Hijau Putri (atasan & rok ukuran sama). Jilbab dijual terpisah. Harga dan stok contoh.',
    featured: false,
    active: true,
    images: [
      demoImg(
        '/assets/v8/demo-rok-lipit.png',
        'demo/seragam-hijau-putri',
        'Seragam Hijau Putri',
      ),
    ],
    variants: [
      { id: 'v-s', label: 'Set S', price: 165000, availableStock: 4, active: true },
      { id: 'v-m', label: 'Set M', price: 175000, availableStock: 5, active: true },
      { id: 'v-l', label: 'Set L', price: 185000, availableStock: 2, active: true },
      { id: 'v-xl', label: 'Set XL', price: 195000, availableStock: 0, active: true },
    ],
    sizeGuide: makeSetPutriGuide('Seragam Hijau Putri'),
  },

  // === SERAGAM PRAMUKA (Jumat–Sabtu) ===
  {
    id: 'prod-seragam-pramuka-putra',
    name: 'Seragam Pramuka Putra',
    category: 'seragam',
    gender: 'Putra',
    dayGroups: ['Jumat-Sabtu'],
    isSetSingleSize: true,
    description:
      'Set seragam Pramuka Putra (atasan & celana ukuran sama). Harga dan stok contoh; sesuaikan dengan data penjahit/sekolah.',
    featured: false,
    active: true,
    images: [
      demoImg(
        '/assets/v8/demo-celana-panjang.png',
        'demo/seragam-pramuka-putra',
        'Seragam Pramuka Putra',
      ),
    ],
    variants: [
      { id: 'v-s', label: 'Set S', price: 170000, availableStock: 4, active: true },
      { id: 'v-m', label: 'Set M', price: 180000, availableStock: 5, active: true },
      { id: 'v-l', label: 'Set L', price: 190000, availableStock: 3, active: true },
      { id: 'v-xl', label: 'Set XL', price: 200000, availableStock: 2, active: true },
    ],
    sizeGuide: makeSetPutraGuide('Seragam Pramuka Putra'),
  },
  {
    id: 'prod-seragam-pramuka-putri',
    name: 'Seragam Pramuka Putri',
    category: 'seragam',
    gender: 'Putri',
    dayGroups: ['Jumat-Sabtu'],
    isSetSingleSize: true,
    description:
      'Wajib 1 set (atasan & rok) dengan satu pilihan ukuran yang sama. Harga paket disesuaikan bersama penjahit dan guru. Jilbab dijual terpisah.',
    discountPercent: 10,
    featured: true,
    active: true,
    images: [
      demoImg(
        '/assets/v8/demo-rok-lipit.png',
        'demo/seragam-pramuka-putri',
        'Seragam Pramuka Putri',
      ),
    ],
    variants: [
      { id: 'v-s', label: 'Set S', price: 175000, availableStock: 3, active: true },
      { id: 'v-m', label: 'Set M', price: 185000, availableStock: 4, active: true },
      { id: 'v-l', label: 'Set L', price: 195000, availableStock: 2, active: true },
      { id: 'v-xl', label: 'Set XL', price: 205000, availableStock: 1, active: true },
    ],
    sizeGuide: makeSetPutriGuide('Seragam Pramuka Putri'),
  },

  // === SERAGAM OLAHRAGA (Unisex, 1 set ukuran sama) ===
  {
    id: 'prod-seragam-olahraga',
    name: 'Seragam Olahraga',
    category: 'seragam',
    gender: 'Umum',
    dayGroups: [],
    isSports: true,
    isSetSingleSize: true,
    description:
      'Wajib dibeli sebagai 1 set dengan ukuran yang sama (baju dan celana satu ukuran), model unisex untuk Putra dan Putri.',
    featured: false,
    active: true,
    images: [
      demoImg(
        '/assets/v8/demo-seragam-putih.png',
        'demo/seragam-olahraga',
        'Seragam Olahraga SD IST Imam Syafi\'i',
      ),
    ],
    variants: [
      { id: 'v-s', label: 'Set S', price: 140000, availableStock: 6, active: true },
      { id: 'v-m', label: 'Set M', price: 150000, availableStock: 8, active: true },
      { id: 'v-l', label: 'Set L', price: 160000, availableStock: 5, active: true },
      { id: 'v-xl', label: 'Set XL', price: 170000, availableStock: 3, active: true },
    ],
    sizeGuide: makeSportsGuide(),
  },

  // === JILBAB (Satuan, harga berbeda tiap ukuran) ===
  {
    id: 'prod-jilbab-merah-putih',
    name: 'Jilbab Merah Putih',
    category: 'seragam',
    gender: 'Putri',
    dayGroups: ['Senin-Selasa'],
    description:
      'Dapat dibeli satuan tanpa baju seragam atasan dan rok. Harga setiap ukuran berbeda sesuai data guru.',
    featured: false,
    active: true,
    images: [
      demoImg(
        '/assets/v8/demo-blus-putih.png',
        'demo/jilbab-merah-putih',
        'Jilbab Merah Putih',
      ),
    ],
    variants: [
      { id: 'v-s', label: 'S', price: 38000, availableStock: 8, active: true },
      { id: 'v-m', label: 'M', price: 42000, availableStock: 7, active: true },
      { id: 'v-l', label: 'L', price: 48000, availableStock: 5, active: true },
    ],
    sizeGuide: makeJilbabGuide('Jilbab Merah Putih'),
  },
  {
    id: 'prod-jilbab-hijau',
    name: 'Jilbab Hijau',
    category: 'seragam',
    gender: 'Putri',
    dayGroups: ['Rabu-Kamis'],
    description:
      'Dapat dibeli satuan tanpa baju seragam atasan dan rok. Harga setiap ukuran berbeda sesuai data guru.',
    featured: false,
    active: true,
    images: [
      demoImg(
        '/assets/v8/demo-blus-putih.png',
        'demo/jilbab-hijau',
        'Jilbab Hijau',
      ),
    ],
    variants: [
      { id: 'v-s', label: 'S', price: 40000, availableStock: 6, active: true },
      { id: 'v-m', label: 'M', price: 45000, availableStock: 6, active: true },
      { id: 'v-l', label: 'L', price: 50000, availableStock: 4, active: true },
    ],
    sizeGuide: makeJilbabGuide('Jilbab Hijau'),
  },
  {
    id: 'prod-jilbab-pramuka',
    name: 'Jilbab Pramuka',
    category: 'seragam',
    gender: 'Putri',
    dayGroups: ['Jumat-Sabtu'],
    description:
      'Dapat dibeli satuan tanpa baju seragam atasan dan rok. Harga setiap ukuran berbeda sesuai data guru.',
    featured: false,
    active: true,
    images: [
      demoImg(
        '/assets/v8/demo-blus-putih.png',
        'demo/jilbab-pramuka',
        'Jilbab Pramuka',
      ),
    ],
    variants: [
      { id: 'v-s', label: 'S', price: 40000, availableStock: 7, active: true },
      { id: 'v-m', label: 'M', price: 45000, availableStock: 5, active: true },
      { id: 'v-l', label: 'L', price: 52000, availableStock: 4, active: true },
    ],
    sizeGuide: makeJilbabGuide('Jilbab Pramuka'),
  },

  // === BUKU ===
  {
    id: 'prod-buku-lks',
    name: 'Buku LKS',
    category: 'buku',
    gender: 'Umum',
    description: 'Buku Lembar Kerja Siswa (LKS). Harga dan stok contoh; sesuaikan per semester.',
    featured: false,
    active: true,
    images: [demoImg('/assets/v8/demo-buku.png', 'demo/buku-lks', 'Buku LKS')],
    variants: [
      { id: 'v-standar', label: 'Standar', price: 35000, availableStock: 12, active: true },
    ],
  },
  {
    id: 'prod-buku-diniyah',
    name: 'Buku Diniyah',
    category: 'buku',
    gender: 'Umum',
    description: "Buku pelajaran Diniyah SD IST Imam Syafi'i. Harga dan stok contoh.",
    featured: false,
    active: true,
    images: [demoImg('/assets/v8/demo-buku.png', 'demo/buku-diniyah', 'Buku Diniyah')],
    variants: [
      { id: 'v-standar', label: 'Standar', price: 40000, availableStock: 10, active: true },
    ],
  },
  {
    id: 'prod-buku-tulis',
    name: 'Buku Tulis',
    category: 'buku',
    gender: 'Umum',
    description: 'Buku tulis sekolah untuk kegiatan belajar harian. Harga dan stok contoh.',
    featured: false,
    active: true,
    images: [demoImg('/assets/v8/demo-buku.png', 'demo/buku-tulis', 'Buku Tulis')],
    variants: [
      { id: 'v-standar', label: 'Standar', price: 25000, availableStock: 15, active: true },
    ],
  },

  // === TAS & SONGKOK ===
  {
    id: 'prod-tas',
    name: 'Tas',
    category: 'tas',
    gender: 'Umum',
    description: "Tas ransel sekolah SD IST Imam Syafi'i. Harga dan stok contoh.",
    discountPercent: 10,
    featured: true,
    active: true,
    images: [demoImg('/assets/v8/demo-tas-sekolah.png', 'demo/tas-sekolah', 'Tas Sekolah')],
    variants: [
      { id: 'v-standar', label: 'Standar', price: 95000, availableStock: 6, active: true },
    ],
  },
  {
    id: 'prod-songkok',
    name: 'Songkok',
    category: 'songkok',
    gender: 'Putra',
    description: 'Songkok hitam rapi dengan pilihan nomor lingkar kepala. Harga dan stok contoh.',
    featured: false,
    active: true,
    images: [demoImg('/assets/v8/demo-songkok.png', 'demo/songkok', 'Songkok')],
    variants: [
      { id: 'v-3', label: 'No. 3', price: 45000, availableStock: 7, active: true },
      { id: 'v-4', label: 'No. 4', price: 45000, availableStock: 5, active: true },
      { id: 'v-5', label: 'No. 5', price: 48000, availableStock: 4, active: true },
    ],
  },
];

export const DEMO_MEDIA_ASSETS: MediaAssetDoc[] = [];
