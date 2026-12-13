export type Language = 'en' | 'bn';

export type OrderStatus =
  | 'Pending'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export type PaymentMethod = 'COD' | 'DBBL';

export type ThemePreset = 'navy' | 'black' | 'light' | 'custom';
export type HeroLayout = 'split-right' | 'split-left' | 'centered';
export type PopupAnimation = 'slide-up' | 'scale-pop' | 'float-glow';
export type HomeSectionId =
  | 'hero'
  | 'categories'
  | 'featured'
  | 'promoPost'
  | 'newArrivals'
  | 'saleItems';

export interface EditorialPost {
  id: string;
  tag: string;
  title: string;
  body: string;
  imageUrl: string;
  ctaLabel: string;
  ctaLink: string;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  oldPrice?: number | null;
  discount?: number;
  description: string;
  sizes: string[];
  colors: string[];
  images: string[];
  stock: number;
  featured: boolean;
  newArrival: boolean;
  onSale: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  imageUrl?: string;
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  size: string;
  color: string;
  image: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId?: string;
  customerName: string;
  phone: string;
  address: string;
  email?: string;
  paymentMethod: PaymentMethod;
  transactionId?: string;
  items: OrderItem[];
  subtotal: number;
  deliveryCharge: number;
  total: number;
  status: OrderStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StoreSettings {
  deliveryCharge: number;
  freeShippingThreshold: number;
  dbblAccountNumber: string;
  dbblAccountName?: string;
  bannerImages: string[];
  heroTitle?: string;
  heroSubtitle?: string;
  announcementText?: string;
  contactPhone?: string;
  contactEmail?: string;
  contactAddress?: string;
  popupEnabled: boolean;
  popupIntervalSeconds: number;
  popupDurationSeconds: number;
  popupTitle: string;
  popupOfferText: string;
  popupCountdownMinutes: number;
  popupAnimation: PopupAnimation;
  popupProductIds: string[];
  themePreset: ThemePreset;
  themeBgColor: string;
  themeSurfaceColor: string;
  themeAccentColor: string;
  themeTextColor: string;
  heroLayout: HeroLayout;
  sectionOrder: HomeSectionId[];
  sectionVisibility: Record<HomeSectionId, boolean>;
  sectionTitles: Record<Exclude<HomeSectionId, 'hero'>, string>;
  editorialPosts: EditorialPost[];
  updatedAt?: unknown;
}

export interface CartItem {
  key: string;
  productId: string;
  name: string;
  price: number;
  oldPrice?: number | null;
  image: string;
  size: string;
  color: string;
  quantity: number;
  stock: number;
}

export interface CustomerUser {
  id: string;
  name: string;
  phone: string;
  email: string;
  createdAt: string;
}
