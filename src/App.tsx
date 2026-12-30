import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { StoreProvider, useStore } from './context/StoreContext';
import { StoreLayout } from './components/layout/StoreLayout';
import { ToastContainer } from './components/common/ToastContainer';
import { OfflineIndicator } from './components/common/OfflineIndicator';
import { ErrorBoundary } from './components/common/ErrorBoundary';

import { HomePage } from './pages/store/HomePage';
import { CategoryPage } from './pages/store/CategoryPage';
import { ProductDetailsPage } from './pages/store/ProductDetailsPage';
import { CheckoutRequestPage } from './pages/store/CheckoutRequestPage';
import { OrderPaymentPage } from './pages/store/OrderPaymentPage';
import { ReserveProductPage } from './pages/store/ReserveProductPage';

import { LoginPage } from './pages/account/LoginPage';
import { RegisterPage } from './pages/account/RegisterPage';
import { ForgotPasswordPage } from './pages/account/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/account/ResetPasswordPage';
import { ProfilePage } from './pages/account/ProfilePage';
import { OrdersPage } from './pages/account/OrdersPage';
import { ReservationsPage } from './pages/account/ReservationsPage';
import { FavoritesPage } from './pages/account/FavoritesPage';

import { AdminLayout } from './pages/admin/AdminLayout';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminProductsPage } from './pages/admin/AdminProductsPage';
import { AdminCategoriesPage } from './pages/admin/AdminCategoriesPage';
import { AdminInventoryPage } from './pages/admin/AdminInventoryPage';
import { AdminOrdersPage } from './pages/admin/AdminOrdersPage';
import { AdminReservationsPage } from './pages/admin/AdminReservationsPage';
import { AdminCustomersPage } from './pages/admin/AdminCustomersPage';
import { AdminStaffPage } from './pages/admin/AdminStaffPage';
import { AdminTransfersPage } from './pages/admin/AdminTransfersPage';
import { AdminPaymentSettingsPage } from './pages/admin/AdminPaymentSettingsPage';
import { AdminDeliverySettingsPage } from './pages/admin/AdminDeliverySettingsPage';
import { AdminAuditLogsPage } from './pages/admin/AdminAuditLogsPage';
import { AdminPosPage } from './pages/admin/AdminPosPage';
import { AdminPosSalesPage } from './pages/admin/AdminPosSalesPage';
import { AdminNotificationsPage } from './pages/admin/AdminNotificationsPage';
import { PrivacyPolicyPage } from './pages/info/PrivacyPolicyPage';
import { TermsPage } from './pages/info/TermsPage';
import { ContactPage } from './pages/info/ContactPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

function PasswordRecoveryRedirect() {
  const { isPasswordRecovery } = useStore();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (isPasswordRecovery && pathname !== '/reset-password') {
      navigate('/reset-password', { replace: true });
    }
  }, [isPasswordRecovery, pathname, navigate]);

  return null;
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
      <StoreProvider>
        <ScrollToTop />
        <PasswordRecoveryRedirect />
        <Routes>
          {/* Customer Storefront Routes */}
          <Route
            path="/"
            element={
              <StoreLayout>
                <HomePage />
              </StoreLayout>
            }
          />
          <Route
            path="/products"
            element={
              <StoreLayout>
                <CategoryPage />
              </StoreLayout>
            }
          />
          <Route
            path="/category/:slug"
            element={
              <StoreLayout>
                <CategoryPage />
              </StoreLayout>
            }
          />
          <Route
            path="/product/:id"
            element={
              <StoreLayout>
                <ProductDetailsPage />
              </StoreLayout>
            }
          />
          <Route
            path="/checkout"
            element={
              <StoreLayout>
                <CheckoutRequestPage />
              </StoreLayout>
            }
          />
          <Route
            path="/payment/:orderId"
            element={
              <StoreLayout>
                <OrderPaymentPage />
              </StoreLayout>
            }
          />
          <Route
            path="/reserve/:id"
            element={
              <StoreLayout>
                <ReserveProductPage />
              </StoreLayout>
            }
          />

          {/* Account & Auth UI Routes */}
          <Route
            path="/login"
            element={
              <StoreLayout>
                <LoginPage />
              </StoreLayout>
            }
          />
          <Route
            path="/register"
            element={
              <StoreLayout>
                <RegisterPage />
              </StoreLayout>
            }
          />
          <Route
            path="/forgot-password"
            element={
              <StoreLayout>
                <ForgotPasswordPage />
              </StoreLayout>
            }
          />
          <Route
            path="/reset-password"
            element={
              <StoreLayout>
                <ResetPasswordPage />
              </StoreLayout>
            }
          />
          <Route
            path="/account"
            element={
              <StoreLayout>
                <ProfilePage />
              </StoreLayout>
            }
          />
          <Route
            path="/account/orders"
            element={
              <StoreLayout>
                <OrdersPage />
              </StoreLayout>
            }
          />
          <Route
            path="/account/reservations"
            element={
              <StoreLayout>
                <ReservationsPage />
              </StoreLayout>
            }
          />
          <Route
            path="/favorites"
            element={
              <StoreLayout>
                <FavoritesPage />
              </StoreLayout>
            }
          />
          <Route
            path="/privacy"
            element={
              <StoreLayout>
                <PrivacyPolicyPage />
              </StoreLayout>
            }
          />
          <Route
            path="/terms"
            element={
              <StoreLayout>
                <TermsPage />
              </StoreLayout>
            }
          />
          <Route
            path="/contact"
            element={
              <StoreLayout>
                <ContactPage />
              </StoreLayout>
            }
          />

          {/* Independent Admin Dashboard Routes */}
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminOverviewPage />} />
            <Route path="pos" element={<AdminPosPage />} />
            <Route path="pos-sales" element={<AdminPosSalesPage />} />
            <Route path="notifications" element={<AdminNotificationsPage />} />
            <Route path="products" element={<AdminProductsPage />} />
            <Route path="categories" element={<AdminCategoriesPage />} />
            <Route path="inventory" element={<AdminInventoryPage />} />
            <Route path="orders" element={<AdminOrdersPage />} />
            <Route path="transfers" element={<AdminTransfersPage />} />
            <Route path="reservations" element={<AdminReservationsPage />} />
            <Route path="customers" element={<AdminCustomersPage />} />
            <Route path="payment-settings" element={<AdminPaymentSettingsPage />} />
            <Route path="delivery-settings" element={<AdminDeliverySettingsPage />} />
            <Route path="staff" element={<AdminStaffPage />} />
            <Route path="audit-logs" element={<AdminAuditLogsPage />} />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <OfflineIndicator />
        <ToastContainer />
      </StoreProvider>
    </BrowserRouter>
    </ErrorBoundary>
  );
}
