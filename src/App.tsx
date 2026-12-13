import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { StoreProvider, useStore } from './context/StoreContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { ToastContainer } from './components/ToastContainer';
import { SpotlightPopup } from './components/SpotlightPopup';
import { MobileBottomNav } from './components/MobileBottomNav';
import { HomePage } from './pages/HomePage';
import { ShopPage } from './pages/ShopPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { WishlistPage } from './pages/WishlistPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { AccountPage } from './pages/AccountPage';
import { AdminPage } from './pages/AdminPage';
import { buildThemeStyleVars } from './utils/theme';

function StorefrontShell() {
  const { settings } = useStore();
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');
  const hasBottomNav =
    !isAdminRoute &&
    !location.pathname.startsWith('/checkout') &&
    !location.pathname.startsWith('/product/');

  const themeVars = buildThemeStyleVars(settings);

  return (
    <div
      style={isAdminRoute ? undefined : themeVars}
      className={`min-h-screen flex flex-col transition-colors duration-200 ${
        isAdminRoute
          ? 'bg-zinc-50 text-zinc-900'
          : 'bg-[var(--xh-bg)] text-[var(--xh-text)]'
      } ${hasBottomNav ? 'pb-16 md:pb-0' : ''}`}
    >
      <Header />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/shop" element={<ShopPage />} />
          <Route path="/product/:id" element={<ProductDetailPage />} />
          <Route path="/wishlist" element={<WishlistPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<HomePage />} />
        </Routes>
      </main>
      <Footer />
      <CartDrawer />
      <SpotlightPopup />
      <MobileBottomNav />
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <BrowserRouter>
          <StorefrontShell />
        </BrowserRouter>
      </StoreProvider>
    </ErrorBoundary>
  );
}
