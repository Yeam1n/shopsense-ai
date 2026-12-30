import { Component, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ChatWidget from './components/ChatWidget';
import { AuthProvider, useAuth } from './context/AuthContext';
import HomePage from './pages/HomePage';
import ShopPage from './pages/ShopPage';
import ProductPage from './pages/ProductPage';
import SquadPage from './pages/SquadPage';
import AuthPage, { VerifyEmailPage, ForgotPasswordPage, ResetPasswordPage } from './pages/AuthPage';
import AdminLoginPage from './pages/AdminLoginPage';
import { CartPage, CheckoutPage, OrderConfirmationPage } from './pages/CartPages';
import { WishlistPage, OrdersPage, AccountPage, RecommendationsPage } from './pages/AccountPages';
import SellerDashboard from './pages/SellerDashboard';
import AdminDashboard from './pages/AdminDashboard';
import ComparePage from './pages/ComparePage';
import { AboutPage, ShopDetailPage, BlogPage } from './pages/InfoPages';

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="container page-shell centered-state">
          <div className="state-card">
            <h1>Something went wrong.</h1>
            <p>{this.state.message}</p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.assign('/');
              }}
            >
              Return to Home
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}

function ScrollToTop() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname, search]);

  return null;
}

function roleHome(role) {
  if (role === 'admin') return '/admin';
  if (role === 'seller') return '/seller';
  return '/';
}

function Guard({ roles, children }) {
  const { user, loading } = useAuth();
  if (loading) return <main className="container page-shell"><div className="loading-line">Loading your space…</div></main>;
  if (!user) {
    const isAdminOnly = roles?.length === 1 && roles[0] === 'admin';
    return <Navigate to={isAdminOnly ? '/admin/login' : '/auth'} replace />;
  }
  if (roles && !roles.includes(user.role)) return <Navigate to={roleHome(user.role)} replace />;
  return children;
}

function HomeRoute() {
  const { user, loading } = useAuth();
  if (loading) return <main className="container page-shell"><div className="loading-line">Loading…</div></main>;
  if (user?.role === 'seller') return <Navigate to="/seller" replace />;
  if (user?.role === 'admin') return <Navigate to="/admin" replace />;
  return <HomePage />;
}

function CustomerOrGuest({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <main className="container page-shell"><div className="loading-line">Loading…</div></main>;
  if (user?.role === 'seller') return <Navigate to="/seller" replace />;
  if (user?.role === 'admin') return <Navigate to="/admin" replace />;
  return children;
}

function Shell() {
  const { user } = useAuth();
  const location = useLocation();
  const isAuthPage = ['/auth', '/admin/login', '/forgot-password', '/reset-password', '/verify-email'].includes(location.pathname);
  const isWorkspaceUser = user?.role === 'seller' || user?.role === 'admin';

  return (
    <>
      <ScrollToTop />
      {!isAuthPage && <Navbar />}
      <Routes>
        <Route path="/" element={<HomeRoute />} />
        <Route path="/shop" element={<ShopPage />} />
        <Route path="/search" element={<ShopPage />} />
        <Route path="/shop/:slug" element={<ShopDetailPage />} />
        <Route path="/product/:id" element={<ProductPage />} />
        <Route path="/squad/:code" element={<SquadPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/blog" element={<BlogPage />} />

        <Route path="/auth" element={<AuthPage />} />
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        <Route path="/cart" element={<Guard roles={['customer']}><CartPage /></Guard>} />
        <Route path="/checkout" element={<Guard roles={['customer']}><CheckoutPage /></Guard>} />
        <Route path="/order-confirmation/:orderId" element={<Guard roles={['customer']}><OrderConfirmationPage /></Guard>} />
        <Route path="/wishlist" element={<Guard roles={['customer']}><WishlistPage /></Guard>} />
        <Route path="/orders" element={<Guard roles={['customer']}><OrdersPage /></Guard>} />
        <Route path="/account" element={<Guard roles={['customer']}><AccountPage /></Guard>} />
        <Route path="/recommendations" element={<Guard roles={['customer']}><RecommendationsPage /></Guard>} />
        <Route path="/compare" element={<CustomerOrGuest><ComparePage /></CustomerOrGuest>} />

        <Route path="/seller" element={<Guard roles={['seller']}><SellerDashboard /></Guard>} />
        <Route path="/sell" element={<Guard roles={['seller']}><SellerDashboard /></Guard>} />
        <Route path="/admin" element={<Guard roles={['admin']}><AdminDashboard /></Guard>} />

        <Route
          path="*"
          element={
            <main className="container page-shell centered-state">
              <div className="state-card">
                <h1>That page wandered off.</h1>
                <p>Let's get you back to the good stuff.</p>
                <a className="btn btn-primary" href={roleHome(user?.role)}>Back home</a>
              </div>
            </main>
          }
        />
      </Routes>
      {!isAuthPage && <Footer compact={isWorkspaceUser} />}
      {!isAuthPage && !isWorkspaceUser && <ChatWidget />}
      <Toaster position="top-right" richColors />
    </>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <Shell />
        </AuthProvider>
      </BrowserRouter>
    </AppErrorBoundary>
  );
}