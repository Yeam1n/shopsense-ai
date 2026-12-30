import { useEffect, useState } from 'react';
import { Package, Store, ShoppingBag, TrendingUp, Plus, Edit3, Archive, MessageCircle, Clock, CheckCircle2, UploadCloud, X, Star, Flame } from 'lucide-react';
import { toast } from 'sonner';
import { api, money, imageUrl, readJson } from '../api';
import SupportInbox from '../components/SupportInbox';

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

export default function SellerDashboard() {
  const [dash, setDash] = useState(null);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [nominations, setNominations] = useState([]);
  const [tab, setTab] = useState('overview');
  const [pendingChats, setPendingChats] = useState(0);
  const [shopForm, setShopForm] = useState({ name: '', logoUrl: '', supportEmail: '', description: '' });
  const [shopSettings, setShopSettings] = useState({ name: '', logoUrl: '', description: '', supportEmail: '', shippingPolicy: '', returnPolicy: '' });
  const [productForm, setProductForm] = useState({ title: '', description: '', price: '', stock: 10, categoryId: '', imageUrl: '', images: [] });
  const [nomForm, setNomForm] = useState({ campaignId: '', productId: '', flashPrice: '', flashStock: 5 });
  const [nominating, setNominating] = useState(false);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  const loadFlashData = async () => {
    try {
      const fs = await api('/seller/flash-sales');
      const camps = Array.isArray(fs?.campaigns) ? fs.campaigns : [];
      setCampaigns(camps);
      setNominations(Array.isArray(fs?.nominations) ? fs.nominations : []);
      if (camps.length) {
        setNomForm(prev => ({ ...prev, campaignId: prev.campaignId || String(camps[0].id) }));
      }
    } catch {}
  };

  const load = async () => {
    try {
      const [d, p, o, c] = await Promise.all([api('/seller/dashboard'), api('/seller/products'), api('/seller/orders'), api('/categories')]);
      setDash(d);
      if (d.shop) {
        const fallbackLogo = localStorage.getItem(`shopsense_shop_logo_${String(d.shop.name || '').trim().toLowerCase()}`) || '';
        setShopSettings({
          name: d.shop.name || '',
          logoUrl: d.shop.logo_url || fallbackLogo,
          description: d.shop.description || '',
          supportEmail: d.shop.support_email || '',
          shippingPolicy: d.shop.shipping_policy || '',
          returnPolicy: d.shop.return_policy || ''
        });
      }
      setProducts(p);
      if (Array.isArray(p) && p.length) {
        setNomForm(prev => ({ ...prev, productId: prev.productId || String(p[0].id) }));
      }
      setOrders(o);
      setCategories(c);
      await loadFlashData();
    } catch (e) {
      toast.error(e.message);
    }
  };

  useEffect(() => { load(); }, []);

  useEffect(() => {
    const checkChats = () => {
      api('/support/conversations')
        .then(rows => {
          const waiting = (Array.isArray(rows) ? rows : []).filter(c => c.status === 'handoff_pending').length;
          setPendingChats(waiting);
        })
        .catch(() => {});
    };
    checkChats();
    const timer = setInterval(checkChats, 5000);
    return () => clearInterval(timer);
  }, []);

  const handleImageUpload = async (file, target) => {
    if (!file) return;
    const isImage = file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|avif|gif)$/i.test(file.name);
    if (!isImage) {
      toast.error('Please select a valid image file (JPG, PNG, WEBP, AVIF)');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      toast.error('Image size must be less than 6MB');
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const res = await api('/seller/upload', {
        method: 'POST',
        body: JSON.stringify({ dataUrl, fileName: file.name })
      });
      if (target === 'shop') {
        setShopForm(prev => ({ ...prev, logoUrl: res.url }));
      } else if (target === 'shopSettings') {
        setShopSettings(prev => ({ ...prev, logoUrl: res.url }));
      }
      toast.success('Image uploaded successfully!');
    } catch (err) {
      toast.error(err.message || 'Image upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleMultiProductUpload = async fileList => {
    const files = Array.from(fileList || []);
    if (!files.length) return;

    const remaining = 8 - productForm.images.length;
    if (remaining <= 0) {
      toast.error('You can upload up to 8 images per product.');
      return;
    }

    const toUpload = files.slice(0, remaining);
    setUploading(true);
    const uploadedUrls = [];

    try {
      for (const file of toUpload) {
        const isImage = file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|avif|gif)$/i.test(file.name);
        if (!isImage) {
          toast.error(`${file.name} is not a supported image.`);
          continue;
        }
        if (file.size > 6 * 1024 * 1024) {
          toast.error(`${file.name} exceeds 6MB limit.`);
          continue;
        }
        const dataUrl = await readFileAsDataUrl(file);
        const res = await api('/seller/upload', {
          method: 'POST',
          body: JSON.stringify({ dataUrl, fileName: file.name })
        });
        if (res?.url) uploadedUrls.push(res.url);
      }

      if (uploadedUrls.length) {
        setProductForm(prev => {
          const merged = [...new Set([...prev.images, ...uploadedUrls])].slice(0, 8);
          return { ...prev, images: merged, imageUrl: prev.imageUrl || merged[0] || '' };
        });
        toast.success(`${uploadedUrls.length} image(s) uploaded!`);
      }
    } catch (err) {
      toast.error(err.message || 'Image upload failed');
    } finally {
      setUploading(false);
    }
  };

  const setAsCover = url => {
    setProductForm(prev => {
      const reordered = [url, ...prev.images.filter(x => x !== url)];
      return { ...prev, imageUrl: url, images: reordered };
    });
  };

  const removeProductImage = url => {
    setProductForm(prev => {
      const next = prev.images.filter(x => x !== url);
      return { ...prev, images: next, imageUrl: prev.imageUrl === url ? (next[0] || '') : prev.imageUrl };
    });
  };

  const saveShop = async e => {
    e.preventDefault();
    try {
      await api('/seller/shop', { method: 'PUT', body: JSON.stringify(shopSettings) });
      if (shopSettings.logoUrl) {
        localStorage.setItem(`shopsense_shop_logo_${shopSettings.name.trim().toLowerCase()}`, shopSettings.logoUrl);
      }
      toast.success('Shop details updated');
      load();
    } catch (e) {
      toast.error(e.message);
    }
  };

  const createShop = async e => {
    e.preventDefault();
    try {
      await api('/seller/shop', { method: 'POST', body: JSON.stringify(shopForm) });
      if (shopForm.logoUrl) {
        localStorage.setItem(`shopsense_shop_logo_${shopForm.name.trim().toLowerCase()}`, shopForm.logoUrl);
      }
      toast.success('Shop request sent to Admin for approval!');
      load();
    } catch (e) {
      toast.error(e.message);
    }
  };

  const saveProduct = async e => {
    e.preventDefault();
    const gallery = [...new Set([productForm.imageUrl, ...productForm.images].filter(Boolean))];
    if (!gallery.length) {
      toast.error('Please upload at least one product image first');
      return;
    }
    setBusy(true);
    try {
      const payload = { ...productForm, imageUrl: gallery[0], images: gallery };
      if (editing) await api(`/seller/products/${editing}`, { method: 'PUT', body: JSON.stringify(payload) });
      else await api('/seller/products', { method: 'POST', body: JSON.stringify(payload) });
      toast.success(editing ? 'Product updated' : 'Product published');
      setEditing(null);
      setProductForm({ title: '', description: '', price: '', stock: 10, categoryId: '', imageUrl: '', images: [] });
      load();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const nominateFlashSale = async e => {
    e.preventDefault();
    setNominating(true);
    try {
      const res = await api('/seller/flash-sales/nominate', {
        method: 'POST',
        body: JSON.stringify({
          campaignId: Number(nomForm.campaignId),
          productId: Number(nomForm.productId),
          flashPrice: Number(nomForm.flashPrice),
          flashStock: Number(nomForm.flashStock)
        })
      });
      toast.success(res.message || 'Nominated for Flash Sale!');
      setNomForm(prev => ({ ...prev, flashPrice: '' }));
      await loadFlashData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setNominating(false);
    }
  };

  const edit = p => {
    const saved = readJson(p.images_json, []);
    const gallery = [...new Set([p.image_url, ...(Array.isArray(saved) ? saved : [])].filter(Boolean))];
    setEditing(p.id);
    setProductForm({
      title: p.title,
      description: p.description || '',
      price: p.price,
      stock: p.stock,
      categoryId: p.category_id || '',
      imageUrl: gallery[0] || '',
      images: gallery
    });
    setTab('products');
  };

  const archive = async p => {
    try {
      await api(`/seller/products/${p.id}`, { method: 'DELETE' });
      toast.success('Product archived');
      load();
    } catch (e) {
      toast.error(e.message);
    }
  };

  const status = async (itemId, value) => {
    try {
      await api(`/seller/orders/${itemId}/status`, { method: 'PATCH', body: JSON.stringify({ status: value }) });
      toast.success('Order updated');
      load();
    } catch (e) {
      toast.error(e.message);
    }
  };

  if (!dash) return <main className="container page-shell"><div className="loading-line">Loading seller studio…</div></main>;

  if (!dash.shop) {
    return (
      <main className="container page-shell centered-state">
        <form className="state-card stack-form" onSubmit={createShop} style={{ maxWidth: '520px', textAlign: 'left' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
            <Store size={30} style={{ color: '#2563eb' }}/>
            <div>
              <h1 style={{ margin: 0, fontSize: '26px' }}>Open your <em>shop.</em></h1>
              <p style={{ margin: 0, fontSize: '13.5px' }}>Complete your shop details to request Admin approval.</p>
            </div>
          </div>
          <label>Shop name *<input value={shopForm.name} onChange={e => setShopForm({ ...shopForm, name: e.target.value })} placeholder="e.g. TechZone BD" required/></label>

          <div>
            <span style={{ display: 'block', fontSize: '13.5px', fontWeight: 600, marginBottom: '6px' }}>Shop Logo</span>
            <label style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', border: '1.5px dashed #cbd5e1', borderRadius: '10px', cursor: 'pointer', background: '#f8fafc' }}>
              {shopForm.logoUrl ? (
                <img src={imageUrl(shopForm.logoUrl)} alt="Logo preview" style={{ width: '52px', height: '52px', objectFit: 'cover', borderRadius: '10px' }}/>
              ) : (
                <UploadCloud size={24} style={{ color: '#2563eb' }}/>
              )}
              <div style={{ fontSize: '13px' }}>
                <strong>{uploading ? 'Uploading logo…' : shopForm.logoUrl ? 'Change shop logo' : 'Click to upload shop logo'}</strong>
                <div style={{ color: '#64748b', fontSize: '12px' }}>JPG, PNG, WEBP or AVIF (Max 6MB)</div>
              </div>
              <input type="file" accept="image/*,.avif" style={{ display: 'none' }} onChange={e => handleImageUpload(e.target.files?.[0], 'shop')}/>
            </label>
          </div>

          <label>Business / Support email<input type="email" value={shopForm.supportEmail} onChange={e => setShopForm({ ...shopForm, supportEmail: e.target.value })} placeholder="support@yourshop.com"/></label>
          <label>Short description<textarea rows="3" value={shopForm.description} onChange={e => setShopForm({ ...shopForm, description: e.target.value })} placeholder="Tell customers what your shop sells..."/></label>
          <button className="btn btn-primary" style={{ width: '100%' }} disabled={uploading}>Submit shop for Admin approval</button>
        </form>
      </main>
    );
  }

  const isPending = dash.shop.status === 'pending';
  const tabs = ['overview', 'products', 'orders', 'flash sale', 'support', 'settings'];

  return (
    <main className="container page-shell dashboard-page">
      {isPending && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '14px 18px', borderRadius: '12px', background: '#fef3c7', border: '1px solid #f59e0b', color: '#92400e', marginBottom: '18px' }}>
          <Clock size={20} style={{ flexShrink: 0 }}/>
          <div style={{ fontSize: '13.5px' }}>
            <strong>Waiting for Admin Approval:</strong> Your shop <b>{dash.shop.name}</b> has been submitted. Once the Admin approves it, your shop and products will appear live on the customer homepage.
          </div>
        </div>
      )}

      {!isPending && dash.shop.status === 'active' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 16px', borderRadius: '10px', background: '#ecfdf5', border: '1px solid #10b981', color: '#065f46', marginBottom: '16px', fontSize: '13px' }}>
          <CheckCircle2 size={17}/>
          <span>Your shop is <strong>Live & Approved</strong>. Products you add here will appear in customer search and homepage!</span>
        </div>
      )}

      <div className="dashboard-heading">
        <div>
          <span className="eyebrow">Seller studio</span>
          <h1>{dash.shop.name}</h1>
          <p>Manage your products, orders and customer conversations.</p>
        </div>
        <span className={`status-chip ${dash.shop.status}`}>{dash.shop.status}</span>
      </div>

      <div className="dashboard-tabs">
        {tabs.map(t => (
          <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>
            {t}
            {t === 'support' && pendingChats > 0 && (
              <span style={{ marginLeft: 6, padding: '1px 7px', borderRadius: 999, background: '#ef4444', color: '#fff', fontSize: 11, fontWeight: 700 }}>
                {pendingChats}
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <>
          <div className="stat-grid">
            <div><Package/><small>Products</small><strong>{dash.stats.products}</strong></div>
            <div><ShoppingBag/><small>Orders</small><strong>{dash.stats.orders}</strong></div>
            <div><TrendingUp/><small>Paid revenue</small><strong>{money(dash.stats.revenue)}</strong></div>
            <div><MessageCircle/><small>Pending orders</small><strong>{dash.stats.pendingOrders}</strong></div>
          </div>
          <div className="dashboard-panel">
            <h3>Recent orders</h3>
            {orders.slice(0, 5).map(o => (
              <div className="seller-order-row" key={o.order_item_id}>
                <span><b>{o.product_title}</b><small>{o.order_number} · {o.customer_name}</small></span>
                <strong>{money(o.unit_price * o.quantity)}</strong>
                <span className="status-chip">{o.status}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'products' && (
        <div className="seller-columns">
          <form className="form-card stack-form" onSubmit={saveProduct}>
            <div className="card-title"><Plus/><div><h3>{editing ? 'Edit product' : 'Add a product'}</h3><p>Upload multiple product photos (up to 8).</p></div></div>
            <label>Product title<input value={productForm.title} onChange={e => setProductForm({ ...productForm, title: e.target.value })} placeholder="e.g. Real Madrid 26/27 Home Authentic Jersey" required/></label>
            <label>Description<textarea rows="3" value={productForm.description} onChange={e => setProductForm({ ...productForm, description: e.target.value })} placeholder="Include color, camera/material specs so AI search matches easily..."/></label>
            <div className="form-row">
              <label>Price (BDT)<input type="number" min="1" value={productForm.price} onChange={e => setProductForm({ ...productForm, price: e.target.value })} required/></label>
              <label>Stock<input type="number" min="0" value={productForm.stock} onChange={e => setProductForm({ ...productForm, stock: e.target.value })}/></label>
            </div>
            <label>Category<select value={productForm.categoryId} onChange={e => setProductForm({ ...productForm, categoryId: e.target.value })}><option value="">Choose category</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <span style={{ fontSize: '13.5px', fontWeight: 600 }}>Product Images * ({productForm.images.length}/8)</span>
                {productForm.images.length > 0 && <small style={{ color: '#64748b' }}>Click a photo to set as Cover</small>}
              </div>

              {productForm.images.length > 0 && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', marginBottom: '10px' }}>
                  {productForm.images.map((url, idx) => {
                    const isCover = url === productForm.imageUrl || (idx === 0 && !productForm.imageUrl);
                    return (
                      <div key={url} style={{ position: 'relative', borderRadius: '10px', overflow: 'hidden', border: isCover ? '2px solid #2563eb' : '1px solid #e2e8f0', aspectRatio: '1 / 1', cursor: 'pointer', background: '#fff' }} onClick={() => setAsCover(url)}>
                        <img src={imageUrl(url)} alt={`Preview ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}/>
                        {isCover && (
                          <span style={{ position: 'absolute', left: 4, bottom: 4, background: '#2563eb', color: '#fff', fontSize: '10px', fontWeight: 700, padding: '2px 6px', borderRadius: '6px', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <Star size={10} fill="#fff"/> Cover
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={e => { e.stopPropagation(); removeProductImage(url); }}
                          aria-label="Remove image"
                          style={{ position: 'absolute', top: 4, right: 4, width: 20, height: 20, borderRadius: '50%', border: 'none', background: 'rgba(15,23,42,0.75)', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}
                        >
                          <X size={12}/>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {productForm.images.length < 8 && (
                <label style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '16px', border: '1.5px dashed #93c5fd', borderRadius: '12px', cursor: 'pointer', background: '#f8fafc', textAlign: 'center' }}>
                  <UploadCloud size={28} style={{ color: '#2563eb' }}/>
                  <div style={{ fontSize: '13px' }}>
                    <strong style={{ color: '#2563eb' }}>
                      {uploading ? 'Uploading images…' : productForm.images.length ? 'Click to add more photos' : 'Click to select product photos (multiple allowed)'}
                    </strong>
                    <div style={{ color: '#64748b', fontSize: '12px', marginTop: '2px' }}>Supports JPG, PNG, WEBP, AVIF · Up to 8 images (Max 6MB each)</div>
                  </div>
                  <input
                    type="file"
                    multiple
                    accept="image/*,.avif"
                    style={{ display: 'none' }}
                    onChange={e => { handleMultiProductUpload(e.target.files); e.target.value = ''; }}
                  />
                </label>
              )}
            </div>

            <button className="btn btn-primary" disabled={busy || uploading}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Publish product'}</button>
            {editing && <button type="button" className="btn btn-outline" onClick={() => { setEditing(null); setProductForm({ title: '', description: '', price: '', stock: 10, categoryId: '', imageUrl: '', images: [] }); }}>Cancel edit</button>}
          </form>

          <div className="seller-product-list">
            <h3>Your products ({products.length})</h3>
            {products.map(p => (
              <div className="seller-product-row" key={p.id}>
                <img src={imageUrl(p.image_url)} alt=""/>
                <span><b>{p.title}</b><small>{money(p.price)} · Stock {p.stock}</small></span>
                <button onClick={() => edit(p)} title="Edit"><Edit3 size={16}/></button>
                <button onClick={() => archive(p)} title="Archive"><Archive size={16}/></button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'flash sale' && (
        <div className="seller-columns">
          <form className="form-card stack-form" onSubmit={nominateFlashSale}>
            <div className="card-title">
              <Flame style={{ color: '#ea580c' }} />
              <div>
                <h3>Nominate Product for Flash Sale</h3>
                <p>Submit a discounted flash price & limited stock for Admin approval.</p>
              </div>
            </div>

            <label>
              Active Campaign
              <select
                value={nomForm.campaignId}
                onChange={e => setNomForm({ ...nomForm, campaignId: e.target.value })}
                required
              >
                {campaigns.length ? (
                  campaigns.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.title} (Ends {new Date(c.ends_at).toLocaleDateString()})
                    </option>
                  ))
                ) : (
                  <option value="">No active flash sale campaign right now</option>
                )}
              </select>
            </label>

            <label>
              Select Your Product
              <select
                value={nomForm.productId}
                onChange={e => setNomForm({ ...nomForm, productId: e.target.value })}
                required
              >
                {products.filter(p => p.status === 'active').map(p => (
                  <option key={p.id} value={p.id}>
                    {p.title} — Regular {money(p.price)} (Stock: {p.stock})
                  </option>
                ))}
              </select>
            </label>

            <div className="form-row">
              <label>
                Flash Price (BDT)
                <input
                  type="number"
                  min="1"
                  value={nomForm.flashPrice}
                  onChange={e => setNomForm({ ...nomForm, flashPrice: e.target.value })}
                  placeholder="Must be < regular price"
                  required
                />
              </label>
              <label>
                Flash Stock Qty
                <input
                  type="number"
                  min="1"
                  value={nomForm.flashStock}
                  onChange={e => setNomForm({ ...nomForm, flashStock: e.target.value })}
                  required
                />
              </label>
            </div>

            <button className="btn btn-primary" disabled={nominating || !campaigns.length || !products.length}>
              {nominating ? 'Submitting…' : 'Submit Nomination'}
            </button>
          </form>

          <div className="seller-product-list">
            <h3>Your Flash Sale Nominations ({nominations.length})</h3>
            {nominations.length ? (
              nominations.map(n => (
                <div className="seller-product-row" key={n.id}>
                  <img src={imageUrl(n.image_url)} alt="" />
                  <span>
                    <b>{n.product_title}</b>
                    <small>
                      {n.campaign_title} · Flash <b>{money(n.flash_price)}</b> (was {money(n.original_price)}) · Qty {n.flash_stock}
                    </small>
                  </span>
                  <span className={`status-chip ${n.approval_status}`}>{n.approval_status}</span>
                </div>
              ))
            ) : (
              <p style={{ color: '#64748b' }}>No flash sale nominations yet.</p>
            )}
          </div>
        </div>
      )}

      {tab === 'support' && <SupportInbox/>}

      {tab === 'settings' && (
        <form className="form-card stack-form shop-settings-form" onSubmit={saveShop}>
          <div className="card-title"><Store/><div><h3>Shop profile & support policies</h3><p>Update your shop logo, profile and support policies.</p></div></div>

          <div>
            <span style={{ display: 'block', fontSize: '13.5px', fontWeight: 600, marginBottom: '6px' }}>Shop Logo / Cover Photo</span>
            <label style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '14px', border: '1.5px dashed #93c5fd', borderRadius: '12px', cursor: 'pointer', background: '#f8fafc' }}>
              {shopSettings.logoUrl ? (
                <img src={imageUrl(shopSettings.logoUrl)} alt="Shop logo" style={{ width: '60px', height: '60px', objectFit: 'cover', borderRadius: '12px', border: '1px solid #cbd5e1', background: '#fff' }}/>
              ) : (
                <UploadCloud size={28} style={{ color: '#2563eb' }}/>
              )}
              <div style={{ fontSize: '13px' }}>
                <strong style={{ color: '#2563eb' }}>{uploading ? 'Uploading logo…' : shopSettings.logoUrl ? 'Click to change shop photo' : 'Click to upload shop photo'}</strong>
                <div style={{ color: '#64748b', fontSize: '12px', marginTop: '2px' }}>Shows on Homepage & Verified Official Store header (JPG, PNG, WEBP, AVIF)</div>
              </div>
              <input type="file" accept="image/*,.avif" style={{ display: 'none' }} onChange={e => handleImageUpload(e.target.files?.[0], 'shopSettings')}/>
            </label>
          </div>

          <label>Shop name<input value={shopSettings.name} onChange={e => setShopSettings({ ...shopSettings, name: e.target.value })} required/></label>
          <label>Description<textarea rows="3" value={shopSettings.description} onChange={e => setShopSettings({ ...shopSettings, description: e.target.value })}/></label>
          <label>Support email<input type="email" value={shopSettings.supportEmail} onChange={e => setShopSettings({ ...shopSettings, supportEmail: e.target.value })}/></label>
          <label>Shipping policy<textarea rows="3" value={shopSettings.shippingPolicy} onChange={e => setShopSettings({ ...shopSettings, shippingPolicy: e.target.value })} placeholder="Delivery times, fees and courier details"/></label>
          <label>Return policy<textarea rows="3" value={shopSettings.returnPolicy} onChange={e => setShopSettings({ ...shopSettings, returnPolicy: e.target.value })} placeholder="Return window and conditions"/></label>
          <button className="btn btn-primary" disabled={uploading}>Save shop settings</button>
        </form>
      )}

      {tab === 'orders' && (
        <div className="dashboard-panel">
          <h3>Orders from your shop</h3>
          {orders.length ? orders.map(o => (
            <div className="seller-order-row" key={o.order_item_id}>
              <span><b>{o.product_title} × {o.quantity}</b><small>{o.order_number} · {o.customer_name} · {o.customer_phone || 'No phone'}</small></span>
              <strong>{money(o.unit_price * o.quantity)}</strong>
              <select value={o.status} onChange={e => status(o.order_item_id, e.target.value)}>
                <option value="placed">Placed</option>
                <option value="processing">Processing</option>
                <option value="shipped">Shipped</option>
                <option value="delivered">Delivered</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          )) : <p>No orders yet.</p>}
        </div>
      )}
    </main>
  );
}