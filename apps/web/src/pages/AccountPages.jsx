import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Heart, Package, UserRound, Sparkles, ArrowRight,
  LayoutGrid, ShieldCheck, Check, Mail, Phone, SlidersHorizontal, Trash2
} from 'lucide-react';
import { toast } from 'sonner';
import { api, money, imageUrl, readJson } from '../api';
import { useAuth } from '../context/AuthContext';
import ProductCard from '../components/ProductCard';

const SUGGESTED_CATEGORIES = [
  'Fashion & Clothing', 'Shoes & Footwear', 'Sports & Outdoor',
  'Electronics', 'Computers & Gaming', 'Bags & Luggage',
  'Watches & Jewelry', 'Beauty & Care', 'Home & Living'
];

const SUGGESTED_COLORS = ['Black', 'White', 'Blue', 'Sage', 'Pink', 'Navy', 'Cream'];
const SUGGESTED_FEATURES = ['Lightweight', 'Cotton', 'Wireless', 'Breathable', 'Fast Charging', 'Minimal'];
const SUGGESTED_PURPOSES = ['Everyday', 'Work', 'Travel', 'Sports', 'Occasion'];

const parseList = value => {
  if (Array.isArray(value)) return value.map(String).map(s => s.trim()).filter(Boolean);
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.map(String).map(s => s.trim()).filter(Boolean);
    } catch {}
    return value.split(',').map(s => s.trim()).filter(Boolean);
  }
  return [];
};

const accountStyles = `
  .lm-hub-wrap {
    max-width: 1160px;
    margin: 28px auto 56px;
    padding: 0 18px;
  }
  .lm-hub-hero {
    background: linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #1e3a8a 100%);
    color: #fff;
    border-radius: 20px;
    padding: 26px 28px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
    flex-wrap: wrap;
    box-shadow: 0 16px 36px -14px rgba(15, 23, 42, 0.35);
    margin-bottom: 22px;
  }
  .lm-hub-identity {
    display: flex;
    align-items: center;
    gap: 16px;
  }
  .lm-hub-avatar {
    width: 58px;
    height: 58px;
    border-radius: 16px;
    background: rgba(59, 130, 246, 0.25);
    border: 1px solid rgba(147, 197, 253, 0.45);
    color: #fff;
    font-size: 22px;
    font-weight: 800;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .lm-hub-badge {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    padding: 3px 9px;
    border-radius: 999px;
    background: rgba(34, 197, 94, 0.18);
    color: #86efac;
    border: 1px solid rgba(134, 239, 172, 0.3);
    margin-bottom: 6px;
  }
  .lm-hub-stats {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
  }
  .lm-hub-stat {
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: 14px;
    padding: 12px 16px;
    min-width: 110px;
    text-decoration: none;
    color: #fff;
    transition: all 0.2s ease;
  }
  .lm-hub-stat:hover {
    background: rgba(255, 255, 255, 0.14);
    transform: translateY(-1px);
  }
  .lm-hub-stat strong {
    display: block;
    font-size: 20px;
    font-weight: 800;
  }
  .lm-hub-stat small {
    font-size: 11.5px;
    color: #cbd5e1;
  }
  .lm-hub-layout {
    display: grid;
    grid-template-columns: 250px 1fr;
    gap: 22px;
    align-items: start;
  }
  .lm-hub-nav {
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 16px;
    padding: 10px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    box-shadow: 0 4px 16px rgba(15, 23, 42, 0.04);
  }
  .lm-hub-nav-btn {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding: 11px 14px;
    border-radius: 11px;
    border: none;
    background: transparent;
    color: #334155;
    font-size: 13.5px;
    font-weight: 600;
    cursor: pointer;
    text-align: left;
    transition: all 0.15s ease;
  }
  .lm-hub-nav-btn:hover {
    background: #f8fafc;
    color: #0f172a;
  }
  .lm-hub-nav-btn.active {
    background: #eff6ff;
    color: #1d4ed8;
    font-weight: 700;
  }
  .lm-hub-nav-left {
    display: inline-flex;
    align-items: center;
    gap: 10px;
  }
  .lm-hub-panel {
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 18px;
    padding: 24px 26px;
    box-shadow: 0 6px 22px rgba(15, 23, 42, 0.04);
  }
  .lm-hub-section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 18px;
    padding-bottom: 14px;
    border-bottom: 1px solid #f1f5f9;
  }
  .lm-hub-section-head h2 {
    margin: 0;
    font-size: 19px;
    font-weight: 800;
    color: #0f172a;
  }
  .lm-hub-section-head p {
    margin: 2px 0 0;
    font-size: 13px;
    color: #64748b;
  }
  .lm-chip-group {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 8px;
  }
  .lm-pref-chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 6px 12px;
    border-radius: 999px;
    border: 1px solid #cbd5e1;
    background: #f8fafc;
    color: #334155;
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s ease;
  }
  .lm-pref-chip.active {
    background: #1d4ed8;
    border-color: #1d4ed8;
    color: #fff;
  }
  .lm-hub-field-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 16px;
  }
  .lm-hub-field {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .lm-hub-field label {
    font-size: 12.5px;
    font-weight: 700;
    color: #334155;
  }
  .lm-hub-field input {
    padding: 10px 13px;
    border-radius: 10px;
    border: 1px solid #cbd5e1;
    font-size: 13.5px;
    color: #0f172a;
    background: #fff;
  }
  .lm-hub-field input:disabled {
    background: #f8fafc;
    color: #64748b;
  }
  .lm-hub-mini-order {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 14px;
    border-radius: 12px;
    border: 1px solid #e2e8f0;
    background: #f8fafc;
    margin-bottom: 10px;
  }
  @media (max-width: 860px) {
    .lm-hub-layout {
      grid-template-columns: 1fr;
    }
    .lm-hub-nav {
      flex-direction: row;
      overflow-x: auto;
    }
    .lm-hub-nav-btn {
      width: auto;
      white-space: nowrap;
    }
    .lm-hub-field-grid {
      grid-template-columns: 1fr;
    }
  }
`;

export function WishlistPage() {
  const [items, setItems] = useState([]);
  const load = () => api('/wishlist').then(setItems).catch(e => toast.error(e.message));
  useEffect(() => { load(); }, []);
  const remove = async p => {
    try {
      await api(`/wishlist/${p.id}`, { method: 'DELETE' });
      load();
    } catch (e) {
      toast.error(e.message);
    }
  };
  return (
    <main className="container page-shell">
      <div className="page-intro compact">
        <span className="eyebrow">Saved for later</span>
        <h1>Your <em>wishlist.</em></h1>
        <p>Keep the things you love close.</p>
      </div>
      {items.length ? (
        <div className="product-grid">{items.map(p => <ProductCard key={p.id} product={p} onWishlist={remove} />)}</div>
      ) : (
        <div className="empty-state">
          <Heart size={32} />
          <h2>A space for future favourites.</h2>
          <p>Tap the heart on any product to save it here.</p>
          <Link className="btn btn-dark" to="/shop">Explore the edit</Link>
        </div>
      )}
    </main>
  );
}

export function OrdersPage() {
  const [orders, setOrders] = useState([]);
  useEffect(() => { api('/orders').then(setOrders).catch(e => toast.error(e.message)); }, []);
  return (
    <main className="container page-shell">
      <div className="page-intro compact">
        <span className="eyebrow">Your purchases</span>
        <h1>Order <em>history.</em></h1>
        <p>Every order, in one place.</p>
      </div>
      {orders.length ? (
        <div className="order-history">
          {orders.map(o => (
            <article className="history-card" key={o.id}>
              <div className="history-head">
                <div><small>ORDER NUMBER</small><strong>{o.order_number}</strong></div>
                <span className={`status-chip ${o.status}`}>{o.status}</span>
              </div>
              <div className="history-meta">
                <span>{new Date(o.placed_at).toLocaleDateString()}</span>
                <span>{o.items?.length || 0} items</span>
                {o.shipping_company && <span>{o.shipping_company} · {o.delivery_estimate || 'Delivery estimate'}</span>}
                <strong>{money(o.total)}</strong>
              </div>
              <div className="history-products">
                {o.items?.map((item, i) => (
                  <div key={i}>
                    <img src={imageUrl(item.product_image)} alt="" />
                    <span>
                      {item.product_title}
                      <small>
                        Qty {item.quantity}
                        {Object.values(readJson(item.variant_json, {})).filter(Boolean).length ? ` · ${Object.values(readJson(item.variant_json, {})).filter(Boolean).join(' / ')}` : ''} · {item.status}
                      </small>
                    </span>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <Package size={32} />
          <h2>No orders yet.</h2>
          <p>Your next favourite might be just around the corner.</p>
          <Link to="/shop" className="btn btn-dark">Start exploring</Link>
        </div>
      )}
    </main>
  );
}

export function AccountPage() {
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState('overview');
  const [profile, setProfile] = useState({ fullName: user?.fullName || '', phone: '', email: user?.email || '' });
  const [orders, setOrders] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const [prefs, setPrefs] = useState({
    categories: [],
    colors: [],
    features: [],
    purpose: '',
    budgetMin: '',
    budgetMax: ''
  });

  useEffect(() => {
    api('/auth/me')
      .then(r => {
        if (r?.user) {
          setProfile({
            fullName: r.user.full_name || user?.fullName || '',
            phone: r.user.phone || '',
            email: r.user.email || user?.email || ''
          });
        }
      })
      .catch(() => {});

    api('/orders')
      .then(rows => setOrders(Array.isArray(rows) ? rows : []))
      .catch(() => {});

    api('/wishlist')
      .then(rows => setWishlist(Array.isArray(rows) ? rows : []))
      .catch(() => {});

    api('/ai/preferences')
      .then(p => {
        if (!p) return;
        setPrefs({
          categories: parseList(p.preferred_categories_json),
          colors: parseList(p.preferred_colors_json),
          features: parseList(p.preferred_features_json),
          purpose: p.purpose || '',
          budgetMin: p.budget_min || '',
          budgetMax: p.budget_max || ''
        });
      })
      .catch(() => {});
  }, []);

  const toggleChip = (field, value) => {
    setPrefs(prev => {
      const exists = prev[field].some(item => item.toLowerCase() === value.toLowerCase());
      const next = exists
        ? prev[field].filter(item => item.toLowerCase() !== value.toLowerCase())
        : [...prev[field], value];
      return { ...prev, [field]: next };
    });
  };

  const markSetupComplete = () => {
    const setupKey = `shopsense_setup_done_${user?.id || user?.email}`;
    localStorage.setItem(setupKey, '1');
  };

  const saveProfile = async e => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await api('/auth/me', {
        method: 'PUT',
        body: JSON.stringify({ fullName: profile.fullName.trim(), phone: profile.phone.trim() })
      });
      toast.success('Profile details saved');
      markSetupComplete();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const savePrefs = async e => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      await api('/ai/preferences', {
        method: 'PUT',
        body: JSON.stringify({
          interests: [...prefs.categories, ...prefs.features].slice(0, 8),
          categories: prefs.categories,
          colors: prefs.colors,
          features: prefs.features,
          purpose: prefs.purpose,
          budgetMin: prefs.budgetMin ? Number(prefs.budgetMin) : null,
          budgetMax: prefs.budgetMax ? Number(prefs.budgetMax) : null
        })
      });
      toast.success('Shopping preferences updated');
      markSetupComplete();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingPrefs(false);
    }
  };

  const removeWishlistItem = async productId => {
    try {
      await api(`/wishlist/${productId}`, { method: 'DELETE' });
      setWishlist(prev => prev.filter(item => Number(item.id) !== Number(productId)));
      toast.success('Removed from wishlist');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const initials = (profile.fullName || user?.fullName || 'U')
    .split(' ')
    .map(part => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const navItems = [
    { id: 'overview', label: 'Overview', icon: LayoutGrid, count: null },
    { id: 'profile', label: 'Profile & Contact', icon: UserRound, count: null },
    { id: 'orders', label: 'My Orders', icon: Package, count: orders.length },
    { id: 'wishlist', label: 'Wishlist', icon: Heart, count: wishlist.length },
    { id: 'preferences', label: 'AI Preferences', icon: SlidersHorizontal, count: prefs.categories.length || null }
  ];

  return (
    <main className="lm-hub-wrap">
      <style>{accountStyles}</style>

      {/* Top Account Banner */}
      <section className="lm-hub-hero">
        <div className="lm-hub-identity">
          <div className="lm-hub-avatar">{initials}</div>
          <div>
            <span className="lm-hub-badge">
              <ShieldCheck size={12} /> Verified Customer
            </span>
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: '#fff' }}>
              {profile.fullName || user?.fullName || 'My Account'}
            </h1>
            <div style={{ fontSize: 13, color: '#cbd5e1', marginTop: 3, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Mail size={13} /> {profile.email || user?.email}
              </span>
              {profile.phone && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Phone size={13} /> {profile.phone}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="lm-hub-stats">
          <button type="button" onClick={() => setActiveTab('orders')} className="lm-hub-stat" style={{ border: 'none', cursor: 'pointer', textAlign: 'left' }}>
            <strong>{orders.length}</strong>
            <small>Total Orders</small>
          </button>
          <button type="button" onClick={() => setActiveTab('wishlist')} className="lm-hub-stat" style={{ border: 'none', cursor: 'pointer', textAlign: 'left' }}>
            <strong>{wishlist.length}</strong>
            <small>Saved Items</small>
          </button>
          <Link to="/recommendations" className="lm-hub-stat">
            <strong>AI Picks</strong>
            <small>For You →</small>
          </Link>
        </div>
      </section>

      {/* Left Sidebar + Main Panel */}
      <div className="lm-hub-layout">
        <aside className="lm-hub-nav" aria-label="Account sections">
          {navItems.map(item => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`lm-hub-nav-btn ${active ? 'active' : ''}`}
                onClick={() => setActiveTab(item.id)}
              >
                <span className="lm-hub-nav-left">
                  <Icon size={16} />
                  <span>{item.label}</span>
                </span>
                {item.count !== null && item.count > 0 && (
                  <span style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '2px 7px',
                    borderRadius: 999,
                    background: active ? '#dbeafe' : '#f1f5f9',
                    color: active ? '#1d4ed8' : '#475569'
                  }}>
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        <section className="lm-hub-panel">
          {activeTab === 'overview' && (
            <div>
              <div className="lm-hub-section-head">
                <div>
                  <h2>Account Overview</h2>
                  <p>Quick summary of your recent purchases, saved items, and shopping setup.</p>
                </div>
                <Link to="/shop" className="lm-btn lm-btn-primary" style={{ fontSize: 13, padding: '8px 14px' }}>
                  Continue Shopping <ArrowRight size={14} />
                </Link>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 18 }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <h3 style={{ margin: 0, fontSize: 15 }}>Recent Orders</h3>
                    <button type="button" onClick={() => setActiveTab('orders')} style={{ background: 'none', border: 'none', color: '#2563eb', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}>
                      View all →
                    </button>
                  </div>
                  {orders.length ? (
                    orders.slice(0, 3).map(o => (
                      <div key={o.id} className="lm-hub-mini-order">
                        <div>
                          <b style={{ fontSize: 13.5, display: 'block' }}>{o.order_number}</b>
                          <small style={{ color: '#64748b' }}>
                            {new Date(o.placed_at).toLocaleDateString()} · <span style={{ textTransform: 'capitalize' }}>{o.status}</span>
                          </small>
                        </div>
                        <strong style={{ fontSize: 14 }}>{money(o.total)}</strong>
                      </div>
                    ))
                  ) : (
                    <div style={{ padding: 18, borderRadius: 12, background: '#f8fafc', border: '1px dashed #cbd5e1', fontSize: 13, color: '#64748b' }}>
                      You haven’t placed any orders yet.
                    </div>
                  )}
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <h3 style={{ margin: 0, fontSize: 15 }}>Saved in Wishlist</h3>
                    <button type="button" onClick={() => setActiveTab('wishlist')} style={{ background: 'none', border: 'none', color: '#2563eb', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}>
                      View all →
                    </button>
                  </div>
                  {wishlist.length ? (
                    wishlist.slice(0, 3).map(w => (
                      <Link
                        key={w.id}
                        to={`/product/${w.id}`}
                        style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12, border: '1px solid #e2e8f0', background: '#f8fafc', marginBottom: 10, textDecoration: 'none', color: '#0f172a' }}
                      >
                        <img src={imageUrl(w.image_url)} alt={w.title} style={{ width: 42, height: 42, borderRadius: 8, objectFit: 'cover' }} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{w.title}</div>
                          <small style={{ color: '#64748b' }}>{w.shop_name}</small>
                        </div>
                        <b style={{ fontSize: 13 }}>{money(w.price)}</b>
                      </Link>
                    ))
                  ) : (
                    <div style={{ padding: 18, borderRadius: 12, background: '#f8fafc', border: '1px dashed #cbd5e1', fontSize: 13, color: '#64748b' }}>
                      No saved favourites yet.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'profile' && (
            <form onSubmit={saveProfile}>
              <div className="lm-hub-section-head">
                <div>
                  <h2>Profile & Contact Information</h2>
                  <p>Update your name and phone number used for delivery updates.</p>
                </div>
              </div>

              <div className="lm-hub-field-grid">
                <div className="lm-hub-field">
                  <label htmlFor="acc-name">Full Name</label>
                  <input
                    id="acc-name"
                    value={profile.fullName}
                    onChange={e => setProfile({ ...profile, fullName: e.target.value })}
                    required
                  />
                </div>
                <div className="lm-hub-field">
                  <label htmlFor="acc-phone">Phone Number</label>
                  <input
                    id="acc-phone"
                    value={profile.phone}
                    onChange={e => setProfile({ ...profile, phone: e.target.value })}
                    placeholder="017XXXXXXXX"
                  />
                </div>
                <div className="lm-hub-field" style={{ gridColumn: '1 / -1' }}>
                  <label htmlFor="acc-email">Email Address</label>
                  <input id="acc-email" value={profile.email} disabled />
                </div>
              </div>

              <div style={{ marginTop: 20, display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" disabled={savingProfile} className="lm-btn lm-btn-primary">
                  {savingProfile ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>
          )}

          {activeTab === 'orders' && (
            <div>
              <div className="lm-hub-section-head">
                <div>
                  <h2>My Orders ({orders.length})</h2>
                  <p>Track order status, shipping estimates, and purchased items.</p>
                </div>
                <Link to="/orders" style={{ fontSize: 13, fontWeight: 600, color: '#2563eb', textDecoration: 'none' }}>
                  Full Order Page →
                </Link>
              </div>

              {orders.length ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {orders.map(o => (
                    <div key={o.id} style={{ border: '1px solid #e2e8f0', borderRadius: 14, padding: 16, background: '#f8fafc' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                        <div>
                          <strong style={{ fontSize: 14.5 }}>{o.order_number}</strong>
                          <small style={{ display: 'block', color: '#64748b' }}>
                            Placed on {new Date(o.placed_at).toLocaleDateString()} · {o.shipping_company || 'Standard Delivery'}
                          </small>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span className={`status-chip ${o.status}`}>{o.status}</span>
                          <strong style={{ fontSize: 15 }}>{money(o.total)}</strong>
                        </div>
                      </div>

                      {o.items?.length > 0 && (
                        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', paddingTop: 10, borderTop: '1px solid #e2e8f0' }}>
                          {o.items.map((item, idx) => (
                            <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#fff', padding: '6px 10px', borderRadius: 10, border: '1px solid #e2e8f0' }}>
                              <img src={imageUrl(item.product_image)} alt={item.product_title} style={{ width: 34, height: 34, borderRadius: 6, objectFit: 'cover' }} />
                              <span style={{ fontSize: 12.5 }}>
                                <b>{item.product_title}</b> <small style={{ color: '#64748b' }}>× {item.quantity}</small>
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: 36, color: '#64748b' }}>
                  <Package size={32} style={{ marginBottom: 8, opacity: 0.6 }} />
                  <p style={{ margin: '0 0 12px' }}>No orders placed yet.</p>
                  <Link to="/shop" className="lm-btn lm-btn-primary">Start Shopping</Link>
                </div>
              )}
            </div>
          )}

          {activeTab === 'wishlist' && (
            <div>
              <div className="lm-hub-section-head">
                <div>
                  <h2>Saved Wishlist ({wishlist.length})</h2>
                  <p>Items you bookmarked for later.</p>
                </div>
              </div>

              {wishlist.length ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 14 }}>
                  {wishlist.map(item => (
                    <div key={item.id} style={{ border: '1px solid #e2e8f0', borderRadius: 14, padding: 12, background: '#fff', display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <Link to={`/product/${item.id}`}>
                        <img src={imageUrl(item.image_url)} alt={item.title} style={{ width: '100%', height: 140, objectFit: 'cover', borderRadius: 10 }} />
                      </Link>
                      <div style={{ flex: 1 }}>
                        <small style={{ color: '#64748b' }}>{item.shop_name}</small>
                        <Link to={`/product/${item.id}`} style={{ display: 'block', fontWeight: 700, fontSize: 13.5, color: '#0f172a', textDecoration: 'none', marginTop: 2 }}>
                          {item.title}
                        </Link>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: 14 }}>{money(item.price)}</strong>
                        <button
                          type="button"
                          onClick={() => removeWishlistItem(item.id)}
                          style={{ border: 'none', background: '#fee2e2', color: '#dc2626', borderRadius: 8, padding: '5px 8px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5, fontWeight: 600 }}
                        >
                          <Trash2 size={13} /> Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: 36, color: '#64748b' }}>
                  <Heart size={32} style={{ marginBottom: 8, opacity: 0.6 }} />
                  <p style={{ margin: '0 0 12px' }}>Your wishlist is empty.</p>
                  <Link to="/shop" className="lm-btn lm-btn-primary">Explore Products</Link>
                </div>
              )}
            </div>
          )}

          {activeTab === 'preferences' && (
            <form onSubmit={savePrefs}>
              <div className="lm-hub-section-head">
                <div>
                  <h2>AI Shopping Preferences</h2>
                  <p>Select what you like so ShopSense AI can tailor recommendations and search results.</p>
                </div>
              </div>

              <div style={{ marginBottom: 18 }}>
                <label style={{ fontSize: 12.5, fontWeight: 700, color: '#334155' }}>Favorite Categories</label>
                <div className="lm-chip-group">
                  {SUGGESTED_CATEGORIES.map(cat => {
                    const active = prefs.categories.some(c => c.toLowerCase() === cat.toLowerCase());
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleChip('categories', cat)}
                        className={`lm-pref-chip ${active ? 'active' : ''}`}
                      >
                        {active && <Check size={13} />} {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ marginBottom: 18 }}>
                <label style={{ fontSize: 12.5, fontWeight: 700, color: '#334155' }}>Preferred Colours</label>
                <div className="lm-chip-group">
                  {SUGGESTED_COLORS.map(col => {
                    const active = prefs.colors.some(c => c.toLowerCase() === col.toLowerCase());
                    return (
                      <button
                        key={col}
                        type="button"
                        onClick={() => toggleChip('colors', col)}
                        className={`lm-pref-chip ${active ? 'active' : ''}`}
                      >
                        {active && <Check size={13} />} {col}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ marginBottom: 18 }}>
                <label style={{ fontSize: 12.5, fontWeight: 700, color: '#334155' }}>Features You Value</label>
                <div className="lm-chip-group">
                  {SUGGESTED_FEATURES.map(feat => {
                    const active = prefs.features.some(f => f.toLowerCase() === feat.toLowerCase());
                    return (
                      <button
                        key={feat}
                        type="button"
                        onClick={() => toggleChip('features', feat)}
                        className={`lm-pref-chip ${active ? 'active' : ''}`}
                      >
                        {active && <Check size={13} />} {feat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ marginBottom: 18 }}>
                <label style={{ fontSize: 12.5, fontWeight: 700, color: '#334155' }}>Shopping Occasion / Purpose</label>
                <div className="lm-chip-group">
                  {SUGGESTED_PURPOSES.map(purp => {
                    const active = prefs.purpose.toLowerCase() === purp.toLowerCase();
                    return (
                      <button
                        key={purp}
                        type="button"
                        onClick={() => setPrefs(prev => ({ ...prev, purpose: active ? '' : purp }))}
                        className={`lm-pref-chip ${active ? 'active' : ''}`}
                      >
                        {active && <Check size={13} />} {purp}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lm-hub-field-grid" style={{ marginBottom: 20 }}>
                <div className="lm-hub-field">
                  <label htmlFor="pref-min">Minimum Budget (BDT)</label>
                  <input
                    id="pref-min"
                    type="number"
                    min="0"
                    value={prefs.budgetMin}
                    onChange={e => setPrefs({ ...prefs, budgetMin: e.target.value })}
                    placeholder="e.g. 500"
                  />
                </div>
                <div className="lm-hub-field">
                  <label htmlFor="pref-max">Maximum Budget (BDT)</label>
                  <input
                    id="pref-max"
                    type="number"
                    min="0"
                    value={prefs.budgetMax}
                    onChange={e => setPrefs({ ...prefs, budgetMax: e.target.value })}
                    placeholder="e.g. 15000"
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" disabled={savingPrefs} className="lm-btn lm-btn-primary">
                  <Sparkles size={15} /> {savingPrefs ? 'Saving…' : 'Save Preferences'}
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}

export function RecommendationsPage() {
  const [items, setItems] = useState([]);
  useEffect(() => { api('/ai/recommendations').then(r => setItems(r.recommendations || [])).catch(e => toast.error(e.message)); }, []);
  return (
    <main className="container page-shell">
      <div className="page-intro compact">
        <span className="eyebrow"><Sparkles size={14} /> ShopSense AI</span>
        <h1>Picked around <em>you.</em></h1>
        <p>Recommendations based on your saved preferences and shopping activity, with a reason behind every match.</p>
      </div>
      <div className="product-grid">{items.map(p => <ProductCard key={p.id} product={p} />)}</div>
    </main>
  );
}