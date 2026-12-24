import type { BellNoticeConfig, BellNoticeItem } from '../types/store';

export const MAX_BELL_NOTICE_ITEMS = 6;
export const MAX_BELL_NOTICE_JSON_LENGTH = 2900;

export const DEFAULT_BELL_NOTICE: BellNoticeConfig = {
  subtitle: 'Informasi layanan toko',
  items: [
    {
      title: 'Pemesanan lewat WhatsApp',
      description: 'Kirim daftar belanja dari Keranjang.',
    },
    {
      title: 'Konfirmasi stok dan harga',
      description: 'Guru mengonfirmasi pesanan sebelum dibayar.',
    },
    {
      title: 'Pengambilan di sekolah',
      description: 'Sepakati waktu pengambilan dengan guru.',
    },
  ],
};

function cloneDefaultBellNotice(): BellNoticeConfig {
  return {
    subtitle: DEFAULT_BELL_NOTICE.subtitle,
    items: DEFAULT_BELL_NOTICE.items.map((item) => ({ ...item })),
  };
}

export function parseBellNotice(raw?: string): BellNoticeConfig {
  if (!raw || typeof raw !== 'string') {
    return cloneDefaultBellNotice();
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return cloneDefaultBellNotice();
  }

  try {
    const parsed = JSON.parse(trimmed) as Partial<BellNoticeConfig> | null;
    if (!parsed || typeof parsed !== 'object') {
      return cloneDefaultBellNotice();
    }

    const subtitle =
      typeof parsed.subtitle === 'string' && parsed.subtitle.trim()
        ? parsed.subtitle.trim()
        : DEFAULT_BELL_NOTICE.subtitle;

    const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
    const items: BellNoticeItem[] = rawItems
      .filter(
        (item): item is BellNoticeItem =>
          Boolean(item) &&
          typeof item === 'object' &&
          (typeof item.title === 'string' || typeof item.description === 'string'),
      )
      .map((item) => ({
        title: typeof item.title === 'string' ? item.title.trim() : '',
        description: typeof item.description === 'string' ? item.description.trim() : '',
      }))
      .filter((item) => item.title.length > 0 || item.description.length > 0)
      .slice(0, MAX_BELL_NOTICE_ITEMS);

    if (items.length === 0) {
      return {
        subtitle,
        items: DEFAULT_BELL_NOTICE.items.map((item) => ({ ...item })),
      };
    }

    return { subtitle, items };
  } catch {
    return cloneDefaultBellNotice();
  }
}

export function serializeBellNotice(config: BellNoticeConfig): string {
  const subtitle = config.subtitle.trim() || DEFAULT_BELL_NOTICE.subtitle;
  const items = config.items
    .map((item) => ({
      title: item.title.trim(),
      description: item.description.trim(),
    }))
    .filter((item) => item.title.length > 0 || item.description.length > 0)
    .slice(0, MAX_BELL_NOTICE_ITEMS);

  if (items.length === 0) {
    throw new Error('Minimal 1 poin pemberitahuan lonceng harus diisi.');
  }

  const serialized = JSON.stringify({ subtitle, items });
  if (serialized.length > MAX_BELL_NOTICE_JSON_LENGTH) {
    throw new Error(
      `Teks pemberitahuan terlalu panjang (${serialized.length} karakter). Maksimal ${MAX_BELL_NOTICE_JSON_LENGTH} karakter.`,
    );
  }

  return serialized;
}
