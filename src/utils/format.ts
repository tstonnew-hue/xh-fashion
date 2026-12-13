export function formatTaka(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `৳${safe.toLocaleString('en-BD')}`;
}

export function validateBdPhone(phone: string): boolean {
  const cleaned = phone.trim();
  return /^01[3-9][0-9]{8}$/.test(cleaned);
}

export function validateEmailOptional(email: string): boolean {
  const trimmed = email.trim();
  if (!trimmed) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function isSafeUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed.length <= 450000;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function generateSafeId(prefix = 'id'): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${random}`;
}

export function generateOrderNumber(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `XH-${num}`;
}

export function computeDiscountPercent(
  price: number,
  oldPrice?: number | null,
  explicitDiscount?: number,
): number {
  if (typeof explicitDiscount === 'number' && explicitDiscount > 0) {
    return Math.min(99, Math.round(explicitDiscount));
  }
  if (typeof oldPrice === 'number' && oldPrice > price && oldPrice > 0) {
    return Math.min(99, Math.round(((oldPrice - price) / oldPrice) * 100));
  }
  return 0;
}

const COLOR_HEX_MAP: Record<string, string> = {
  black: '#18181B',
  white: '#FFFFFF',
  ivory: '#FAF8F5',
  cream: '#F5F0E6',
  beige: '#E8DFD1',
  pink: '#EC4899',
  'soft pink': '#F472B6',
  'rose pink': '#F43F5E',
  rose: '#FB7185',
  blush: '#FBCFE8',
  red: '#DC2626',
  maroon: '#7F1D1D',
  burgundy: '#6B1D2F',
  navy: '#1E3A8A',
  blue: '#2563EB',
  'sky blue': '#38BDF8',
  gray: '#71717A',
  grey: '#71717A',
  charcoal: '#27272A',
  'charcoal gray': '#3F3F46',
  green: '#15803D',
  olive: '#4D7C0F',
  sage: '#84A98C',
  yellow: '#EAB308',
  mustard: '#CA8A04',
  purple: '#7E22CE',
  lavender: '#C084FC',
  brown: '#78350F',
};

export function parseColorOption(raw: string): { label: string; hex: string } {
  if (raw.includes('|')) {
    const [labelPart, hexPart] = raw.split('|');
    const label = labelPart.trim();
    const hex = hexPart.trim();
    return {
      label: label || hex,
      hex: /^#[0-9A-Fa-f]{3,8}$/.test(hex) ? hex : '#EC4899',
    };
  }
  const label = raw.trim();
  const mapped = COLOR_HEX_MAP[label.toLowerCase()];
  if (mapped) return { label, hex: mapped };
  if (/^#[0-9A-Fa-f]{3,8}$/.test(label)) return { label, hex: label };
  return { label, hex: '#D4D4D8' };
}

export function formatFirestoreDate(value: unknown): string {
  if (!value) return '—';
  let date: Date | null = null;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    date = (value as { toDate: () => Date }).toDate();
  } else if (typeof value === 'number' || typeof value === 'string') {
    date = new Date(value);
  }
  if (!date || Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-BD', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
