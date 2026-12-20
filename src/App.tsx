import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { installPressFeedback } from './utils/motion';
import { AdminLayout } from './components/AdminLayout';
import { Layout } from './components/Layout';
import { PageSlideTransition } from './components/PageSlideTransition';
import { AuthProvider } from './contexts/AuthContext';
import { StoreProvider } from './contexts/StoreContext';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminMediaPage } from './pages/AdminMediaPage';
import { AdminProductsPage } from './pages/AdminProductsPage';
import { AdminPurchasesPage } from './pages/AdminPurchasesPage';
import { AdminReportsPage } from './pages/AdminReportsPage';
import { AdminSalesPage } from './pages/AdminSalesPage';
import { AdminSettingsPage } from './pages/AdminSettingsPage';
import { CartPage } from './pages/CartPage';
import { CatalogPage } from './pages/CatalogPage';
import { HomePage } from './pages/HomePage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { StoreInfoPage } from './pages/StoreInfoPage';
import { WelcomePage } from './pages/WelcomePage';

export function App() {
  useEffect(() => installPressFeedback(), []);

  return (
    <AuthProvider>
      <StoreProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          <PageSlideTransition scope="root" testId="root-page-transition">
            <Routes>
              <Route path="/" element={<WelcomePage />} />

              <Route element={<Layout />}>
                <Route path="/beranda" element={<HomePage />} />
                <Route path="/katalog" element={<CatalogPage />} />
                <Route path="/produk/:id" element={<ProductDetailPage />} />
                <Route path="/keranjang" element={<CartPage />} />
                <Route path="/info-toko" element={<StoreInfoPage />} />
              </Route>

              <Route path="/admin/login" element={<AdminLoginPage />} />

              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminDashboardPage />} />
                <Route path="produk" element={<AdminProductsPage />} />
                <Route path="pembelian" element={<AdminPurchasesPage />} />
                <Route path="penjualan" element={<AdminSalesPage />} />
                <Route path="laporan" element={<AdminReportsPage />} />
                <Route path="media" element={<AdminMediaPage />} />
                <Route path="pengaturan" element={<AdminSettingsPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </PageSlideTransition>
        </BrowserRouter>
      </StoreProvider>
    </AuthProvider>
  );
}
