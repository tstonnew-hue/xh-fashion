import fs from 'node:fs';
import path from 'node:path';
import {
  Category,
  Order,
  Product,
  StoreSettings,
} from '../src/types';

export interface StoredCustomerRecord {
  id: string;
  name: string;
  phone: string;
  email: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
}

export interface StoreDatabase {
  products: Product[];
  categories: Category[];
  orders: Order[];
  customers: StoredCustomerRecord[];
  settings: StoreSettings;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'store.json');

const INITIAL_CATEGORIES: Category[] = [
  {
    id: 'cat_womens_kurti',
    name: "Women's Kurti",
    slug: 'womens-kurti',
    imageUrl: '/src/assets/images/product_rose_kurti_1797182829939.jpg',
    sortOrder: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'cat_hoodies',
    name: 'Hoodies & Sweatshirts',
    slug: 'hoodies-sweatshirts',
    imageUrl: '/src/assets/images/product_oversized_hoodie_1797182830677.jpg',
    sortOrder: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'cat_shirts',
    name: 'Shirts & Tops',
    slug: 'shirts-tops',
    imageUrl: '/src/assets/images/product_linen_shirt_1797182831457.jpg',
    sortOrder: 2,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'cat_coord_sets',
    name: 'Co-ord Sets',
    slug: 'co-ord-sets',
    imageUrl: '/src/assets/images/product_blush_coord_1797182829957.jpg',
    sortOrder: 3,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'cat_outerwear',
    name: 'Outerwear',
    slug: 'outerwear',
    imageUrl: '/src/assets/images/product_denim_jacket_1797182831095.jpg',
    sortOrder: 4,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'prod_rose_kurti',
    name: 'Rose Embroidered Cotton Kurti',
    category: "Women's Kurti",
    price: 1850,
    oldPrice: 2400,
    discount: 23,
    description:
      'Breathable soft-combed cotton kurti finished with delicate ivory thread embroidery along the neckline and sleeves. Tailored for humid Bangladesh weather with a flattering straight-cut silhouette.',
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    colors: ['Rose Pink|#EC4899', 'Blush|#FBCFE8'],
    images: ['/src/assets/images/product_rose_kurti_1797182829939.jpg'],
    stock: 24,
    featured: true,
    newArrival: true,
    onSale: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'prod_oversized_hoodie',
    name: 'Charcoal Oversized Streetwear Hoodie',
    category: 'Hoodies & Sweatshirts',
    price: 1690,
    oldPrice: 2250,
    discount: 25,
    description:
      'Heavyweight 380 GSM brushed fleece cotton hoodie with a relaxed drop-shoulder fit, double-lined hood, and ribbed cuffs. Warm, structured, and built for everyday layering.',
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    colors: ['Charcoal|#27272A', 'Black|#18181B'],
    images: ['/src/assets/images/product_oversized_hoodie_1797182830677.jpg'],
    stock: 32,
    featured: true,
    newArrival: true,
    onSale: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'prod_linen_shirt',
    name: 'Ivory Relaxed Linen Shirt',
    category: 'Shirts & Tops',
    price: 1450,
    oldPrice: null,
    discount: 0,
    description:
      'Airy linen-cotton blend button-down with natural corozo buttons and a clean relaxed drape. Effortless from university campuses to weekend café outings.',
    sizes: ['S', 'M', 'L', 'XL'],
    colors: ['Ivory|#FAF8F5', 'White|#FFFFFF'],
    images: ['/src/assets/images/product_linen_shirt_1797182831457.jpg'],
    stock: 18,
    featured: true,
    newArrival: true,
    onSale: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'prod_blush_coord',
    name: 'Blush Cotton Two-Piece Co-ord Set',
    category: 'Co-ord Sets',
    price: 2150,
    oldPrice: 2690,
    discount: 20,
    description:
      'Matching textured cotton long-sleeve pullover and wide-leg elasticated trousers in dusty blush. Soft against the skin with deep side pockets.',
    sizes: ['S', 'M', 'L', 'XL'],
    colors: ['Dusty Blush|#F472B6', 'Rose Pink|#EC4899'],
    images: ['/src/assets/images/product_blush_coord_1797182829957.jpg'],
    stock: 15,
    featured: true,
    newArrival: true,
    onSale: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'prod_denim_jacket',
    name: 'Washed Indigo Relaxed Denim Jacket',
    category: 'Outerwear',
    price: 2490,
    oldPrice: 2990,
    discount: 17,
    description:
      'Classic enzyme-washed 12 oz cotton denim jacket featuring twin chest flap pockets, copper-tone hardware, and contrast tobacco topstitching.',
    sizes: ['M', 'L', 'XL', 'XXL'],
    colors: ['Indigo Blue|#1E3A8A', 'Charcoal|#27272A'],
    images: ['/src/assets/images/product_denim_jacket_1797182831095.jpg'],
    stock: 14,
    featured: true,
    newArrival: false,
    onSale: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

export const INITIAL_SETTINGS: StoreSettings = {
  deliveryCharge: 80,
  freeShippingThreshold: 3000,
  dbblAccountNumber: '1477348995633',
  dbblAccountName: 'XH Fashion',
  bannerImages: [],
  heroTitle: 'Soft Silhouettes for Everyday Elegance',
  heroSubtitle:
    'Thoughtfully tailored apparel crafted for comfort across Bangladesh — Cash on Delivery & Dutch-Bangla Bank accepted.',
  announcementText:
    'Nationwide delivery across Bangladesh · Cash on Delivery available',
  contactPhone: '+880 1700-000000',
  contactEmail: 'support@xhfashion.com',
  contactAddress: 'Banani, Dhaka 1213, Bangladesh',
  popupEnabled: true,
  popupIntervalSeconds: 20,
  popupDurationSeconds: 10,
  popupTitle: 'High-Demand Flash Offer',
  popupOfferText: 'Limited Time Deal · Free Delivery on ৳3,000+',
  popupCountdownMinutes: 45,
  popupAnimation: 'slide-up',
  popupProductIds: ['prod_rose_kurti', 'prod_oversized_hoodie'],
  themePreset: 'navy',
  themeBgColor: '#0B132B',
  themeSurfaceColor: '#141F3D',
  themeAccentColor: '#EC4899',
  themeTextColor: '#F8FAFC',
  heroLayout: 'split-right',
  sectionOrder: [
    'hero',
    'categories',
    'featured',
    'promoPost',
    'newArrivals',
    'saleItems',
  ],
  sectionVisibility: {
    hero: true,
    categories: true,
    featured: true,
    promoPost: true,
    newArrivals: true,
    saleItems: true,
  },
  sectionTitles: {
    categories: 'Shop by Category',
    featured: 'Featured & High-Demand',
    promoPost: 'Style Stories & Lookbook',
    newArrivals: 'New Arrivals',
    saleItems: 'Special Offers',
  },
  editorialPosts: [
    {
      id: 'post_dhaka_edit',
      tag: 'Season Lookbook',
      title: 'Effortless Layering for Evening & Weekend Plans',
      body: 'Breathable cotton co-ords and structured outerwear designed to transition seamlessly from campus mornings to Dhaka dinner outings.',
      imageUrl: '/src/assets/images/product_blush_coord_1797182829957.jpg',
      ctaLabel: 'Explore Co-ord Sets',
      ctaLink: '/shop?category=Co-ord%20Sets',
    },
    {
      id: 'post_outerwear_story',
      tag: 'Craft & Fabric',
      title: 'Washed Indigo Denim & Heavyweight Street Fleece',
      body: 'Enzyme-washed 12 oz denim and 380 GSM brushed fleece tailored for crisp silhouette retention and lasting comfort.',
      imageUrl: '/src/assets/images/product_denim_jacket_1797182831095.jpg',
      ctaLabel: 'Shop Outerwear',
      ctaLink: '/shop?category=Outerwear',
    },
  ],
  updatedAt: new Date().toISOString(),
};

function ensureDbFile(): StoreDatabase {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const initial: StoreDatabase = {
      products: INITIAL_PRODUCTS,
      categories: INITIAL_CATEGORIES,
      orders: [],
      customers: [],
      settings: INITIAL_SETTINGS,
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }

  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreDatabase>;
    return {
      products: Array.isArray(parsed.products) ? parsed.products : INITIAL_PRODUCTS,
      categories: Array.isArray(parsed.categories)
        ? parsed.categories
        : INITIAL_CATEGORIES,
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      customers: Array.isArray(parsed.customers) ? parsed.customers : [],
      settings: {
        ...INITIAL_SETTINGS,
        ...(parsed.settings || {}),
        dbblAccountNumber:
          parsed.settings?.dbblAccountNumber || INITIAL_SETTINGS.dbblAccountNumber,
        popupProductIds: Array.isArray(parsed.settings?.popupProductIds)
          ? parsed.settings.popupProductIds
          : INITIAL_SETTINGS.popupProductIds,
        sectionOrder: Array.isArray(parsed.settings?.sectionOrder) &&
          parsed.settings.sectionOrder.length > 0
          ? parsed.settings.sectionOrder
          : INITIAL_SETTINGS.sectionOrder,
        sectionVisibility: {
          ...INITIAL_SETTINGS.sectionVisibility,
          ...(parsed.settings?.sectionVisibility || {}),
        },
        sectionTitles: {
          ...INITIAL_SETTINGS.sectionTitles,
          ...(parsed.settings?.sectionTitles || {}),
        },
        editorialPosts: Array.isArray(parsed.settings?.editorialPosts)
          ? parsed.settings.editorialPosts
          : INITIAL_SETTINGS.editorialPosts,
      },
    };
  } catch {
    const fallback: StoreDatabase = {
      products: INITIAL_PRODUCTS,
      categories: INITIAL_CATEGORIES,
      orders: [],
      customers: [],
      settings: INITIAL_SETTINGS,
    };
    return fallback;
  }
}

export function readStoreDb(): StoreDatabase {
  return ensureDbFile();
}

export function writeStoreDb(db: StoreDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}
