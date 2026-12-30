import { useEffect, useState } from 'react';
import { Users, Store, Package, ShoppingBag, TrendingUp, ShieldCheck, Flame, Check, X } from 'lucide-react';
import { toast } from 'sonner';
import { api, money, imageUrl } from '../api';
import SupportInbox from '../components/SupportInbox';

function toLocalInputValue(date = new Date()) {
  const pad = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [shops, setShops] = useState([]);
  const [products, setProducts] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [flashItems, setFlashItems] = useState([]);
  const [tab, setTab] = useState('overview');
  const [category, setCategory] = useState('');

  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const [campaignForm, setCampaignForm] = useState({
    title: '',
    startsAt: toLocalInputValue(now),
    endsAt: toLocalInputValue(in24h)
  });
  const [creatingCampaign, setCreatingCampaign] = useState(false);

  const loadFlashSales = async () => {
    try {
      const fs = await api('/admin/flash-sales');
      setCampaigns(Array.isArray(fs?.campaigns) ? fs.campaigns : []);
      setFlashItems(Array.isArray(fs?.items) ? fs.items : []);
    } catch (e) {
      toast.error(e.message);
    }
  };

  const load = async () => {
    try {
      const [s, u, sh, p] = await Promise.all([
        api('/admin/overview'),
        api('/admin/users'),
        api('/admin/shops'),
        api('/admin/products')
      ]);
      setStats(s);
      setUsers(u);
      setShops(sh);
      setProducts(p);
      await loadFlashSales();
    } catch (e) {
      toast.error(e.message);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const update = async (path, status) => {
    try {
      await api(path, { method: 'PATCH', body: JSON.stringify({ status }) });
      toast.success('Updated');
      load();
    } catch (e) {
      toast.error(e.message);
    }
  };

  const addCategory = async e => {
    e.preventDefault();
    try {
      await api('/admin/categories', { method: 'POST', body: JSON.stringify({ name: category }) });
      setCategory('');
      toast.success('Category created');
    } catch (e) {
      toast.error(e.message);
    }
  };

  const createCampaign = async e => {
    e.preventDefault();
    if (!campaignForm.title.trim()) return;
    setCreatingCampaign(true);
    try {
      await api('/admin/flash-sales', {
        method: 'POST',
        body: JSON.stringify({
          title: campaignForm.title.trim(),
          startsAt: new Date(campaignForm.startsAt).toISOString(),
          endsAt: new Date(campaignForm.endsAt).toISOString(),
          status: 'active'
        })
      });
      toast.success('Flash sale campaign created!');
      setCampaignForm(prev => ({ ...prev, title: '' }));
      await loadFlashSales();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCreatingCampaign(false);
    }
  };

  const updateCampaignStatus = async (id, status) => {
    try {
      await api(`/admin/flash-sales/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      toast.success('Campaign status updated');
      await loadFlashSales();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const decideFlashItem = async (itemId, approvalStatus) => {
    try {
      await api(`/admin/flash-sales/items/${itemId}`, {
        method: 'PATCH',
        body: JSON.stringify({ approvalStatus })
      });
      toast.success(`Nomination ${approvalStatus}`);
      await loadFlashSales();
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (!stats) {
    return (
      <main className="container page-shell">
        <div className="loading-line">Loading admin dashboard…</div>
      </main>
    );
  }

  const pendingFlashCount = flashItems.filter(x => x.approval_status === 'pending').length;
  const tabs = ['overview', 'users', 'shops', 'products', 'flash sales', 'support'];

  return (
    <main className="container page-shell dashboard-page">
      <div className="dashboard-heading">
        <div>
          <span className="eyebrow">Platform control</span>
          <h1>Admin <em>overview.</em></h1>
          <p>Keep the marketplace safe, organised and running smoothly.</p>
        </div>
        <span className="status-chip active">
          <ShieldCheck size={13} /> Administrator
        </span>
      </div>

      <div className="dashboard-tabs">
        {tabs.map(t => (
          <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>
            {t}
            {t === 'flash sales' && pendingFlashCount > 0 && (
              <span style={{ marginLeft: 6, padding: '1px 7px', borderRadius: 999, background: '#ef4444', color: '#fff', fontSize: 11, fontWeight: 700 }}>
                {pendingFlashCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <>
          <div className="stat-grid">
            <div><Users /><small>Accounts</small><strong>{stats.users}</strong></div>
            <div><Store /><small>Sellers</small><strong>{stats.sellers}</strong></div>
            <div><Package /><small>Products</small><strong>{stats.products}</strong></div>
            <div><ShoppingBag /><small>Orders</small><strong>{stats.orders}</strong></div>
            <div><TrendingUp /><small>Demo/paid revenue</small><strong>{money(stats.revenue)}</strong></div>
            <div><ShieldCheck /><small>Pending support</small><strong>{stats.pendingHandoffs}</strong></div>
          </div>
          <form className="inline-create" onSubmit={addCategory}>
            <input value={category} onChange={e => setCategory(e.target.value)} placeholder="New category name" required />
            <button className="btn btn-primary">Add category</button>
          </form>
        </>
      )}

      {tab === 'users' && (
        <div className="admin-table">
          {users.map(u => (
            <div key={u.id} className="admin-row">
              <span><b>{u.full_name}</b><small>{u.email} · {u.role}</small></span>
              <span className="status-chip">{u.status}</span>
              {u.role !== 'admin' && (
                <button className="btn btn-outline small-btn" onClick={() => update(`/admin/users/${u.id}/status`, u.status === 'active' ? 'suspended' : 'active')}>
                  {u.status === 'active' ? 'Suspend' : 'Activate'}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'shops' && (
        <div className="admin-table">
          {shops.map(s => (
            <div key={s.id} className="admin-row">
              <span><b>{s.name}</b><small>{s.owner_name} · {s.owner_email}</small></span>
              <span className="status-chip">{s.status}</span>
              <select value={s.status} onChange={e => update(`/admin/shops/${s.id}/status`, e.target.value)}>
                <option value="pending">Pending</option>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>
          ))}
        </div>
      )}

      {tab === 'support' && <SupportInbox />}

      {tab === 'products' && (
        <div className="admin-table">
          {products.map(p => (
            <div key={p.id} className="admin-row">
              <span><b>{p.title}</b><small>{p.shop_name} · Stock {p.stock}</small></span>
              <strong>{money(p.price)}</strong>
              <select value={p.status} onChange={e => update(`/admin/products/${p.id}/status`, e.target.value)}>
                <option value="active">Active</option>
                <option value="archived">Archived</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>
          ))}
        </div>
      )}

      {tab === 'flash sales' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <form className="form-card stack-form" onSubmit={createCampaign}>
            <div className="card-title">
              <Flame style={{ color: '#ea580c' }} />
              <div>
                <h3>Create Flash Sale Campaign</h3>
                <p>Set campaign name and start/end countdown window so sellers can nominate products.</p>
              </div>
            </div>

            <div className="form-row">
              <label style={{ gridColumn: '1 / -1' }}>
                Campaign Title
                <input
                  value={campaignForm.title}
                  onChange={e => setCampaignForm({ ...campaignForm, title: e.target.value })}
                  placeholder="e.g. 12.12 Mega Flash Sale or Evening Blitz"
                  required
                />
              </label>
              <label>
                Starts At
                <input
                  type="datetime-local"
                  value={campaignForm.startsAt}
                  onChange={e => setCampaignForm({ ...campaignForm, startsAt: e.target.value })}
                  required
                />
              </label>
              <label>
                Ends At
                <input
                  type="datetime-local"
                  value={campaignForm.endsAt}
                  onChange={e => setCampaignForm({ ...campaignForm, endsAt: e.target.value })}
                  required
                />
              </label>
            </div>

            <button className="btn btn-primary" disabled={creatingCampaign}>
              {creatingCampaign ? 'Creating…' : 'Launch Flash Sale Campaign'}
            </button>
          </form>

          <div className="dashboard-panel">
            <h3>Campaigns ({campaigns.length})</h3>
            {campaigns.length ? (
              <div className="admin-table">
                {campaigns.map(c => (
                  <div key={c.id} className="admin-row">
                    <span>
                      <b>{c.title}</b>
                      <small>
                        Ends: {new Date(c.ends_at).toLocaleString()}
                      </small>
                    </span>
                    <span className={`status-chip ${c.status}`}>{c.status}</span>
                    <select value={c.status} onChange={e => updateCampaignStatus(c.id, e.target.value)}>
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                      <option value="ended">Ended</option>
                    </select>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ color: '#64748b', margin: 0 }}>No flash sale campaigns created yet.</p>
            )}
          </div>

          <div className="dashboard-panel">
            <h3>Seller Product Nominations ({flashItems.length})</h3>
            {flashItems.length ? (
              <div className="admin-table">
                {flashItems.map(item => (
                  <div key={item.id} className="admin-row" style={{ gap: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
                      <img src={imageUrl(item.image_url)} alt="" style={{ width: 44, height: 44, borderRadius: 8, objectFit: 'cover' }} />
                      <span>
                        <b>{item.product_title}</b>
                        <small>
                          {item.shop_name} · {item.campaign_title} · Stock: {item.flash_stock}
                        </small>
                      </span>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <strong style={{ color: '#dc2626', display: 'block' }}>{money(item.flash_price)}</strong>
                      <small style={{ textDecoration: 'line-through', color: '#64748b' }}>{money(item.original_price)}</small>
                    </div>
                    <span className={`status-chip ${item.approval_status}`}>{item.approval_status}</span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-primary small-btn"
                        onClick={() => decideFlashItem(item.id, 'approved')}
                        title="Approve"
                      >
                        <Check size={14} /> Approve
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline small-btn"
                        onClick={() => decideFlashItem(item.id, 'rejected')}
                        title="Reject"
                      >
                        <X size={14} /> Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ color: '#64748b', margin: 0 }}>No seller nominations submitted yet.</p>
            )}
          </div>
        </div>
      )}
    </main>
  );
}