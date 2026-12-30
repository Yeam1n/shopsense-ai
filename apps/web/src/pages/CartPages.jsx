import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Minus, Plus, Trash2, ArrowRight, ShieldCheck, ShoppingBag,
  LockKeyhole, CheckCircle2, CreditCard, Printer, MapPin, CalendarClock
} from 'lucide-react';
import { toast } from 'sonner';
import { api, money, imageUrl, notifyCartChanged, readJson } from '../api';
import SSLCommerzModal from '../components/SSLCommerzModal';

export function CartPage() {
  const [cart, setCart] = useState({ items: [], subtotal: 0, discount: 0 });
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const load = () => api('/cart').then(setCart).catch(e => toast.error(e.message)).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const update = async (item, quantity) => {
    try {
      await api(`/cart/items/${item.cart_item_id}`, { method: 'PUT', body: JSON.stringify({ quantity }) });
      await load();
      notifyCartChanged();
    } catch (e) { toast.error(e.message); }
  };

  const remove = async item => {
    try {
      await api(`/cart/items/${item.cart_item_id}`, { method: 'DELETE' });
      await load();
      notifyCartChanged();
      toast.success('Item removed');
    } catch (e) { toast.error(e.message); }
  };

  const discount = Number(cart.discount || 0);
  const estimatedTotal = Math.max(0, Number(cart.subtotal || 0) - discount);

  return (
    <main className="lm-page-width lm-cart-page">
      <div className="lm-page-heading">
        <span className="lm-overline">Your considered choices</span>
        <h1>Your <em>basket.</em></h1>
        <p>{cart.totalItems || 0} item(s) in your basket</p>
      </div>
      {loading ? (
        <div className="lm-loading">Loading your basket…</div>
      ) : cart.items.length ? (
        <div className="lm-cart-layout">
          <section className="lm-cart-items">
            {cart.items.map(item => {
              const variant = readJson(item.variant_json, {});
              const hasFlash = Boolean(item.is_flash_sale && Number(item.regular_price) > Number(item.price));
              return (
                <article className="lm-cart-item" key={item.cart_item_id}>
                  <Link to={`/product/${item.product_id}`}><img src={imageUrl(item.image_url)} alt={item.title} /></Link>
                  <div className="lm-cart-item-copy">
                    <small>{item.shop_name}</small>
                    <Link to={`/product/${item.product_id}`}><b>{item.title}</b></Link>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong>{money(item.price)}</strong>
                      {hasFlash && (
                        <>
                          <del style={{ fontSize: 12.5, color: '#64748b' }}>{money(item.regular_price)}</del>
                          <span style={{ fontSize: 10.5, fontWeight: 700, padding: '2px 7px', borderRadius: 999, background: '#fee2e2', color: '#dc2626' }}>
                            FLASH SALE
                          </span>
                        </>
                      )}
                    </div>
                    {item.squad_discount_pct > 0 && (
                      <span style={{ display: 'inline-block', width: 'fit-content', fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: '#dcfce7', color: '#15803d' }}>
                        SQUAD DEAL -{item.squad_discount_pct}% ({item.squad_code})
                      </span>
                    )}
                    <small>{[variant.size, variant.color, variant.storage].filter(Boolean).join(' · ') || 'Standard option'}</small>
                    <small>{item.stock} available</small>
                  </div>
                  <div className="lm-cart-qty">
                    <button onClick={() => update(item, Math.max(1, item.quantity - 1))}><Minus size={14} /></button>
                    <span>{item.quantity}</span>
                    <button onClick={() => update(item, Math.min(Number(item.stock), item.quantity + 1))}><Plus size={14} /></button>
                  </div>
                  <strong className="lm-cart-line-total">{money(item.price * item.quantity)}</strong>
                  <button className="lm-cart-remove" onClick={() => remove(item)} aria-label="Remove item"><Trash2 size={17} /></button>
                </article>
              );
            })}
          </section>
          <aside className="lm-order-summary">
            <h3>Order summary</h3>
            <div><span>Subtotal</span><b>{money(cart.subtotal)}</b></div>
            {discount > 0 && (
              <div style={{ color: '#15803d' }}><span>SQUAD DEAL Discount</span><b>-{money(discount)}</b></div>
            )}
            <div><span>Shipping</span><b>Calculated at checkout</b></div>
            <div className="lm-order-total"><span>Estimated total</span><strong>{money(estimatedTotal)}</strong></div>
            <p>Choose your delivery area and courier option on the next step.</p>
            <button className="lm-btn lm-btn-primary" onClick={() => navigate('/checkout')}>Continue to checkout <ArrowRight size={16} /></button>
            <small><ShieldCheck size={15} /> Secure checkout · Stock is checked before order placement</small>
          </aside>
        </div>
      ) : (
        <div className="lm-empty-basket">
          <ShoppingBag size={36} />
          <h2>Your basket is taking a little break.</h2>
          <p>Find something that feels like you.</p>
          <Link className="lm-btn lm-btn-primary" to="/shop">Explore the collection <ArrowRight size={16} /></Link>
        </div>
      )}
    </main>
  );
}

export function CheckoutPage() {
  const [cart, setCart] = useState({ items: [], subtotal: 0, discount: 0 });
  const [quotes, setQuotes] = useState([]);
  const [selectedShipping, setSelectedShipping] = useState('standard');
  const [insurance, setInsurance] = useState(false);
  const [busy, setBusy] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [gatewayOpen, setGatewayOpen] = useState(false);

  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    address: '',
    city: 'Dhaka',
    postalCode: '',
    country: 'Bangladesh',
    paymentMethod: 'cash_on_delivery'
  });

  const navigate = useNavigate();

  const loadCart = () => api('/cart').then(setCart).catch(e => toast.error(e.message));
  useEffect(() => { loadCart(); }, []);

  useEffect(() => {
    api(`/shipping/options?city=${encodeURIComponent(form.city)}`)
      .then(r => {
        setQuotes(r.options || []);
        if (!(r.options || []).some(x => x.id === selectedShipping)) {
          setSelectedShipping(r.options?.[0]?.id || 'standard');
        }
      })
      .catch(e => toast.error(e.message));
  }, [form.city]);

  const updateCheckoutQty = async (item, nextQty) => {
    if (updatingId) return;
    setUpdatingId(item.cart_item_id);
    try {
      if (nextQty <= 0) {
        await api(`/cart/items/${item.cart_item_id}`, { method: 'DELETE' });
        toast.success('Item removed from order');
      } else {
        const clamped = Math.min(Number(item.stock || 20), nextQty);
        await api(`/cart/items/${item.cart_item_id}`, {
          method: 'PUT',
          body: JSON.stringify({ quantity: clamped })
        });
      }
      await loadCart();
      notifyCartChanged();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setUpdatingId(null);
    }
  };

  const chosen = quotes.find(x => x.id === selectedShipping) || quotes[0];
  const shipping = Number(chosen?.cost || 0);
  const insuranceFee = insurance && chosen?.insurance_available ? Number(chosen.insurance_fee || 0) : 0;
  const discount = Number(cart.discount || 0);
  const total = Math.max(0, Number(cart.subtotal || 0) - discount) + shipping + insuranceFee;

  const update = e => setForm({ ...form, [e.target.name]: e.target.value });

  const placeOrder = async (paymentMeta = null) => {
    setBusy(true);
    try {
      const result = await api('/orders', {
        method: 'POST',
        body: JSON.stringify({
          shippingAddress: {
            fullName: form.fullName,
            phone: form.phone,
            address: form.address,
            city: form.city,
            postalCode: form.postalCode,
            country: form.country
          },
          paymentMethod: form.paymentMethod,
          paymentProvider: paymentMeta ? `${paymentMeta.provider} (SSLCommerz)` : 'Cash on Delivery',
          paymentDetails: paymentMeta
            ? {
                type: paymentMeta.channel,
                provider: paymentMeta.provider,
                transactionId: paymentMeta.transactionId,
                accountMasked: paymentMeta.accountMasked,
                reference: paymentMeta.transactionId
              }
            : null,
          shippingMethod: selectedShipping,
          shippingInsurance: insurance
        })
      });

      if (paymentMeta && result?.order?.id) {
        try {
          localStorage.setItem(`shopsense_txn_${result.order.id}`, JSON.stringify(paymentMeta));
        } catch {}
      }

      notifyCartChanged();
      toast.success(paymentMeta ? `Payment verified! Order placed (${paymentMeta.transactionId})` : 'Your order has been placed!');
      navigate(`/order-confirmation/${result.order.id}`, {
        state: { ...result.order, paymentMeta }
      });
    } catch (e) {
      toast.error(e.message || 'Could not place order.');
    } finally {
      setBusy(false);
    }
  };

  const submit = async e => {
    e.preventDefault();
    if (!cart.items.length) {
      toast.error('Your order bag is empty.');
      return;
    }

    if (form.paymentMethod === 'demo_card') {
      setGatewayOpen(true);
      return;
    }

    await placeOrder(null);
  };

  const handleGatewaySuccess = async paymentMeta => {
    setGatewayOpen(false);
    await placeOrder(paymentMeta);
  };

  return (
    <main className="lm-page-width lm-checkout-page">
      <div className="lm-page-heading">
        <span className="lm-overline">Almost yours</span>
        <h1>Checkout.</h1>
        <p>Delivery, payment and one last look at your order.</p>
      </div>

      <form className="lm-checkout-layout" onSubmit={submit}>
        <section className="lm-checkout-main">
          <div className="lm-checkout-step"><span>01</span><div><h3>Contact & delivery</h3><p>Where should we send your order?</p></div></div>
          <div className="lm-checkout-fields">
            <label>Full name<input name="fullName" value={form.fullName} onChange={update} required /></label>
            <label>Phone number<input name="phone" value={form.phone} onChange={update} required placeholder="017XXXXXXXX" /></label>
            <label className="wide">Street address<input name="address" value={form.address} onChange={update} required placeholder="House, road and area" /></label>
            <label>City
              <select name="city" value={form.city} onChange={update}>
                {['Dhaka', 'Chattogram', 'Sylhet', 'Rajshahi', 'Khulna', 'Barishal', 'Rangpur', 'Other'].map(city => <option key={city}>{city}</option>)}
              </select>
            </label>
            <label>Postal code<input name="postalCode" value={form.postalCode} onChange={update} /></label>
            <label>Country<input name="country" value={form.country} onChange={update} required /></label>
          </div>

          <div className="lm-checkout-step"><span>02</span><div><h3>Shipping method</h3><p>Choose an estimated delivery option for {form.city}.</p></div></div>
          <div className="lm-checkout-shipping">
            {quotes.map(q => (
              <label className={selectedShipping === q.id ? 'selected' : ''} key={q.id}>
                <input type="radio" name="shipping" checked={selectedShipping === q.id} onChange={() => setSelectedShipping(q.id)} />
                <span><b>{q.name}</b><small>{q.eta}</small></span>
                <strong>{q.cost === 0 ? 'Free' : money(q.cost)}</strong>
              </label>
            ))}
          </div>

          <label className="lm-checkout-insurance">
            <input type="checkbox" checked={insurance} onChange={e => setInsurance(e.target.checked)} disabled={!chosen?.insurance_available} />
            Add parcel insurance {chosen?.insurance_available ? `(${money(chosen.insurance_fee)})` : '(not available for this option)'}
          </label>

          <div className="lm-checkout-step"><span>03</span><div><h3>Payment method</h3><p>Choose Cash on Delivery or pay securely via SSLCommerz Demo Gateway.</p></div></div>
          <div className="lm-checkout-payment">
            <label className={form.paymentMethod === 'cash_on_delivery' ? 'selected' : ''}>
              <input type="radio" name="paymentMethod" value="cash_on_delivery" checked={form.paymentMethod === 'cash_on_delivery'} onChange={update} />
              <span><b>Cash on delivery</b><small>Pay in cash when your parcel arrives</small></span>
            </label>
            <label className={form.paymentMethod === 'demo_card' ? 'selected' : ''}>
              <input type="radio" name="paymentMethod" value="demo_card" checked={form.paymentMethod === 'demo_card'} onChange={update} />
              <span><b>Pay Online via SSLCommerz (Demo Gateway)</b><small>bKash, Nagad, Rocket, Upay, Visa, Mastercard & Net Banking</small></span>
            </label>
          </div>

          {form.paymentMethod === 'demo_card' && (
            <div style={{ marginTop: 14, padding: '14px 16px', borderRadius: 12, border: '1px solid #bfdbfe', background: 'linear-gradient(135deg, #eff6ff, #f8fafc)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 13.5, color: '#1e3a8a', marginBottom: 8 }}>
                <CreditCard size={16} /> SSLCommerz Interactive Demo Gateway
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                {[
                  { label: 'bKash', bg: '#E2136E' },
                  { label: 'Nagad', bg: '#F6921E' },
                  { label: 'Rocket', bg: '#8C3494' },
                  { label: 'Upay', bg: '#00529B' },
                  { label: 'VISA', bg: '#1A1F71' },
                  { label: 'Mastercard', bg: '#EB001B' },
                  { label: 'Net Banking', bg: '#0f766e' }
                ].map(b => (
                  <span key={b.label} style={{ padding: '3px 9px', borderRadius: 6, background: b.bg, color: '#fff', fontSize: 11, fontWeight: 700 }}>
                    {b.label}
                  </span>
                ))}
              </div>
              <small style={{ color: '#475569', display: 'block', lineHeight: 1.45 }}>
                Click the button below to launch the SSLCommerz checkout popup (Demo OTP: <b>123456</b>). No real money is charged.
              </small>
            </div>
          )}

          <button className="lm-btn lm-btn-primary lm-place-order" disabled={busy || !cart.items.length}>
            {busy
              ? 'Placing order…'
              : form.paymentMethod === 'demo_card'
                ? `Proceed to SSLCommerz Payment (${money(total)})`
                : `Place your order (${money(total)})`} <ArrowRight size={16} />
          </button>
        </section>

        <aside className="lm-order-summary lm-checkout-summary">
          <h3>Your order</h3>
          {cart.items.length === 0 && <p>Your order bag is empty.</p>}
          {cart.items.map(item => {
            const variant = readJson(item.variant_json, {});
            const isUpdating = updatingId === item.cart_item_id;
            const hasFlash = Boolean(item.is_flash_sale && Number(item.regular_price) > Number(item.price));
            return (
              <div className="lm-checkout-item" key={item.cart_item_id} style={{ alignItems: 'flex-start' }}>
                <img src={imageUrl(item.image_url)} alt={item.title} />
                <span style={{ flex: 1 }}>
                  {item.title}
                  <small>
                    {[variant.size, variant.color, variant.storage].filter(Boolean).join(' / ') || 'Standard'}
                  </small>
                  {hasFlash && (
                    <div style={{ marginTop: 3 }}>
                      <span style={{ display: 'inline-block', fontSize: 10.5, fontWeight: 700, padding: '1px 7px', borderRadius: 999, background: '#fee2e2', color: '#dc2626' }}>
                        FLASH SALE · <del>{money(item.regular_price)}</del>
                      </span>
                    </div>
                  )}
                  {item.squad_discount_pct > 0 && (
                    <div style={{ marginTop: 3 }}>
                      <span style={{ display: 'inline-block', fontSize: 10.5, fontWeight: 700, padding: '1px 7px', borderRadius: 999, background: '#dcfce7', color: '#15803d' }}>
                        SQUAD DEAL -{item.squad_discount_pct}%
                      </span>
                    </div>
                  )}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6 }}>
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => updateCheckoutQty(item, item.quantity - 1)}
                      aria-label="Decrease quantity"
                      style={{ width: 24, height: 24, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                    >
                      <Minus size={12} />
                    </button>
                    <b style={{ fontSize: 12.5, minWidth: 18, textAlign: 'center' }}>{item.quantity}</b>
                    <button
                      type="button"
                      disabled={isUpdating || item.quantity >= Number(item.stock || 20)}
                      onClick={() => updateCheckoutQty(item, item.quantity + 1)}
                      aria-label="Increase quantity"
                      style={{ width: 24, height: 24, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                    >
                      <Plus size={12} />
                    </button>
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => updateCheckoutQty(item, 0)}
                      aria-label="Remove item"
                      style={{ marginLeft: 6, border: 'none', background: 'none', color: '#dc2626', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 11.5 }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </span>
                <b>{money(item.price * item.quantity)}</b>
              </div>
            );
          })}
          <div><span>Subtotal</span><b>{money(cart.subtotal)}</b></div>
          {discount > 0 && <div style={{ color: '#15803d' }}><span>SQUAD DEAL Discount</span><b>-{money(discount)}</b></div>}
          <div><span>Shipping</span><b>{shipping === 0 ? 'Free' : money(shipping)}</b></div>
          {insuranceFee > 0 && <div><span>Insurance</span><b>{money(insuranceFee)}</b></div>}
          <div className="lm-order-total"><span>Total</span><strong>{money(total)}</strong></div>
          <p>Shipping prices are demo estimates. You can modify item quantities right here before placing your order.</p>
          <small><LockKeyhole size={14} /> Your order is saved to the ShopSense MySQL database.</small>
        </aside>
      </form>

      <SSLCommerzModal
        open={gatewayOpen}
        amount={total}
        customerName={form.fullName}
        customerPhone={form.phone}
        onClose={() => setGatewayOpen(false)}
        onSuccess={handleGatewaySuccess}
      />
    </main>
  );
}

export function OrderConfirmationPage() {
  const { orderId } = useParams();
  const location = useLocation();
  const [order, setOrder] = useState(location.state || null);
  const [loading, setLoading] = useState(!location.state);

  const savedPaymentMeta = (() => {
    if (location.state?.paymentMeta) return location.state.paymentMeta;
    try {
      return JSON.parse(localStorage.getItem(`shopsense_txn_${orderId}`) || 'null');
    } catch {
      return null;
    }
  })();

  useEffect(() => {
    api(`/orders/${orderId}`)
      .then(data => setOrder(prev => ({ ...data, paymentMeta: prev?.paymentMeta || savedPaymentMeta })))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [orderId]);

  if (loading) {
    return <main className="lm-page-width lm-order-confirmation"><div className="lm-loading">Loading your order confirmation…</div></main>;
  }

  const steps = ['Order Placed', 'Confirmed', 'Shipped', 'Delivered'];
  const currentStep = order?.status === 'delivered' ? 3 : order?.status === 'shipped' ? 2 : order?.status === 'confirmed' ? 1 : 0;
  const txnMeta = order?.paymentMeta || savedPaymentMeta;

  return (
    <main className="lm-page-width lm-order-confirmation" style={{ maxWidth: 860, margin: '32px auto', padding: '0 16px' }}>
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 18, padding: 28, boxShadow: '0 12px 32px rgba(15,23,42,0.06)' }}>
        <div style={{ textAlign: 'center', paddingBottom: 22, borderBottom: '1px solid #f1f5f9' }}>
          <div style={{ width: 56, height: 56, borderRadius: '50%', background: '#dcfce7', color: '#16a34a', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
            <CheckCircle2 size={32} />
          </div>
          <span className="lm-overline" style={{ display: 'block' }}>Thank you for shopping with Luminae</span>
          <h1 style={{ margin: '6px 0 8px' }}>Your order has been <em>placed!</em></h1>
          <p style={{ color: '#475569', margin: 0 }}>
            Order Number: <strong>{order?.orderNumber || `#${orderId}`}</strong>
            {order?.placedAt && <> · Placed on {new Date(order.placedAt).toLocaleString()}</>}
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, margin: '22px 0', textAlign: 'center' }}>
          {steps.map((step, idx) => (
            <div key={step} style={{ padding: '10px 6px', borderRadius: 10, background: idx <= currentStep ? '#eff6ff' : '#f8fafc', border: idx <= currentStep ? '1px solid #93c5fd' : '1px solid #e2e8f0' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: idx <= currentStep ? '#2563eb' : '#94a3b8' }}>0{idx + 1}</div>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: idx <= currentStep ? '#0f172a' : '#94a3b8' }}>{step}</div>
            </div>
          ))}
        </div>

        {order && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14, marginBottom: 22 }}>
            <div style={{ padding: 14, borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#64748b', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                <MapPin size={14} /> SHIPPING ADDRESS
              </div>
              <div style={{ fontWeight: 600, color: '#0f172a' }}>{order.shippingAddress?.fullName}</div>
              <div style={{ fontSize: 13, color: '#475569' }}>{order.shippingAddress?.phone}</div>
              <div style={{ fontSize: 13, color: '#475569' }}>
                {order.shippingAddress?.address}, {order.shippingAddress?.city} {order.shippingAddress?.postalCode}
              </div>
            </div>

            <div style={{ padding: 14, borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#64748b', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                <CalendarClock size={14} /> DELIVERY & PAYMENT
              </div>
              <div style={{ fontSize: 13, color: '#0f172a' }}><b>Courier:</b> {order.shippingCompany || order.shippingMethod}</div>
              <div style={{ fontSize: 13, color: '#475569' }}><b>Estimated Delivery:</b> {order.deliveryEstimate || '2–3 business days'}</div>
              <div style={{ fontSize: 13, color: '#0f172a', marginTop: 4 }}>
                <b>Payment:</b> {order.paymentProvider || (txnMeta ? `${txnMeta.provider} (SSLCommerz)` : order.paymentMethod === 'demo_card' ? 'Online Demo' : 'Cash on Delivery')}{' '}
                <span style={{
                  fontSize: 11, fontWeight: 700, padding: '2px 7px', borderRadius: 999,
                  background: order.paymentStatus === 'demo_paid' || txnMeta ? '#dcfce7' : '#fef3c7',
                  color: order.paymentStatus === 'demo_paid' || txnMeta ? '#15803d' : '#b45309'
                }}>
                  {order.paymentStatus === 'demo_paid' || txnMeta ? 'Paid (Demo)' : 'Pay on Delivery'}
                </span>
              </div>
              {txnMeta?.transactionId && (
                <div style={{ fontSize: 12, color: '#1e3a8a', marginTop: 5, padding: '5px 8px', borderRadius: 7, background: '#eff6ff', border: '1px solid #bfdbfe' }}>
                  <b>Txn ID:</b> {txnMeta.transactionId}
                  {txnMeta.accountMasked && <> · <span style={{ color: '#475569' }}>{txnMeta.accountMasked}</span></>}
                </div>
              )}
            </div>
          </div>
        )}

        {order?.items?.length > 0 && (
          <div style={{ marginBottom: 20 }}>
            <h3 style={{ fontSize: 15, marginBottom: 10 }}>Order items ({order.items.length})</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {order.items.map((item, idx) => {
                const v = readJson(item.variant_json, {});
                return (
                  <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 10, borderRadius: 10, border: '1px solid #f1f5f9' }}>
                    <img src={imageUrl(item.product_image)} alt={item.product_title} style={{ width: 52, height: 52, objectFit: 'cover', borderRadius: 8 }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{item.product_title}</div>
                      <small style={{ color: '#64748b' }}>
                        Qty {item.quantity}{[v.size, v.color, v.storage].filter(Boolean).length ? ` · ${[v.size, v.color, v.storage].filter(Boolean).join(' / ')}` : ''}
                      </small>
                    </div>
                    <strong>{money(Number(item.unit_price) * Number(item.quantity))}</strong>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {order && (
          <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 6, maxWidth: 320, marginLeft: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5 }}><span>Subtotal</span><b>{money(order.subtotal)}</b></div>
            {Number(order.discount) > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, color: '#15803d' }}>
                <span>SQUAD DEAL Discount</span><b>-{money(order.discount)}</b>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5 }}><span>Shipping</span><b>{order.shippingFee === 0 ? 'Free' : money(order.shippingFee)}</b></div>
            {Number(order.insuranceFee) > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5 }}><span>Parcel insurance</span><b>{money(order.insuranceFee)}</b></div>}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 16, fontWeight: 700, borderTop: '1px solid #e2e8f0', paddingTop: 8, marginTop: 4 }}>
              <span>Total</span><strong>{money(order.total)}</strong>
            </div>
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 24, paddingTop: 18, borderTop: '1px solid #f1f5f9' }}>
          <button type="button" className="lm-btn" onClick={() => window.print()} style={{ border: '1px solid #cbd5e1', background: '#fff' }}>
            <Printer size={15} /> Print / Save Invoice
          </button>
          <Link className="lm-btn lm-btn-primary" to="/orders">
            Track my orders <ArrowRight size={16} />
          </Link>
          <Link className="lm-btn" to="/shop" style={{ border: '1px solid #cbd5e1', background: '#fff' }}>
            Continue shopping
          </Link>
        </div>
      </div>
    </main>
  );
}