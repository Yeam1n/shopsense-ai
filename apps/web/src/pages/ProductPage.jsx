import { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Heart, ShoppingBag, Scale, Truck, Star, ChevronRight, ChevronLeft, Sparkles, ShieldCheck, Plus, Minus, Check, Shirt, PackageCheck, Send, Eye, Users, Flame, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { api, money, imageUrl, notifyCartChanged, readJson } from '../api';
import { useAuth } from '../context/AuthContext';
import LuminaeProductCard from '../components/LuminaeProductCard';

const colourDots = { black:'#292929', white:'#f4f4f0', cream:'#e9dfc6', beige:'#d5b996', blue:'#6e9ecb', navy:'#293c65', green:'#2d9871', sage:'#a6b59a','sage green':'#a6b59a', pink:'#dc8fae', red:'#b84043', purple:'#7b6397', yellow:'#e7c65a', orange:'#e98b35', multicolor:'linear-gradient(135deg,#d75c63,#e6bc4e,#4c86ba)' };

const reviewQuestions = [
  'Is it worth buying?',
  'What are the bad reviews about?',
  'Quality & fit kemon?',
  'Delivery & value kemon?'
];

function formatFlashCountdown(remainingMs) {
  if (remainingMs <= 0) return { expired: true, hours: '00', minutes: '00', seconds: '00' };
  const totalSec = Math.floor(remainingMs / 1000);
  const hours = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const minutes = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const seconds = String(totalSec % 60).padStart(2, '0');
  return { expired: false, hours, minutes, seconds };
}

export default function ProductPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isBusinessAccount = user?.role === 'seller' || user?.role === 'admin';
  const dashboardPath = user?.role === 'admin' ? '/admin' : '/seller';

  const [data, setData] = useState(null);
  const [summary, setSummary] = useState(null);
  const [shopSquad, setShopSquad] = useState(null);
  const [similar, setSimilar] = useState([]);
  const [selectedImage, setSelectedImage] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedStorage, setSelectedStorage] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState('details');
  const [showMore, setShowMore] = useState(false);
  const [shippingCity, setShippingCity] = useState('Dhaka');
  const [shippingQuotes, setShippingQuotes] = useState([]);
  const [selectedShipping, setSelectedShipping] = useState('standard');
  const [insurance, setInsurance] = useState(false);
  const [review, setReview] = useState({ rating: 5, title: '', body: '' });
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiResult, setAiResult] = useState(null);
  const [askingAi, setAskingAi] = useState(false);
  const [busy, setBusy] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let alive = true;
    setData(null); setShopSquad(null); setActiveTab('details'); setQuantity(1); setAiResult(null); setAiQuestion('');
    api(`/products/${id}`).then(r => {
      if (!alive) return;
      setData(r); setSelectedImage(r.product.image_url);
      const attrs = readJson(r.product.attributes_json, {});
      setSelectedSize(
        Array.isArray(attrs.sizes)
          ? attrs.sizes[0]
          : r.product.category_slug === 'shoes-footwear'
            ? '41'
            : ['fashion-clothing', 'sports-outdoor', 'baby-kids'].includes(r.product.category_slug)
              ? 'M'
              : ''
      );
      setSelectedColor(Array.isArray(attrs.colors) ? attrs.colors[0] : (attrs.color || ''));
      setSelectedStorage(attrs.storage || '');
    }).catch(e => { if (alive) toast.error(e.message); });
    api(`/ai/reviews/${id}/summary`).then(r => { if (alive) setSummary(r); }).catch(() => {});
    if (user && !isBusinessAccount) api('/interactions', { method: 'POST', body: JSON.stringify({ productId: Number(id), eventType: 'view' }) }).catch(() => {});
    return () => { alive = false; };
  }, [id, user, isBusinessAccount]);

  const rawProduct = data?.product;

  const flashCountdown = useMemo(() => {
    if (!rawProduct?.is_flash_sale || !rawProduct?.flash_ends_at) return null;
    return formatFlashCountdown(new Date(rawProduct.flash_ends_at).getTime() - nowTick);
  }, [rawProduct, nowTick]);

  const flashActive = Boolean(
    rawProduct?.is_flash_sale &&
    flashCountdown &&
    !flashCountdown.expired &&
    Number(rawProduct?.flash_remaining ?? 1) > 0
  );

  const p = useMemo(() => {
    if (!rawProduct) return null;
    if (!rawProduct.is_flash_sale || flashActive) return rawProduct;
    const regularPrice = Number(rawProduct.compare_at_price || rawProduct.price);
    return {
      ...rawProduct,
      price: regularPrice,
      compare_at_price: null,
      is_flash_sale: false
    };
  }, [rawProduct, flashActive]);

  useEffect(() => {
    if ((!p?.shop_slug && !p?.shop_id) || isBusinessAccount) { setShopSquad(null); return; }
    let alive = true;
    api(`/squads/shop/${encodeURIComponent(p.shop_slug || p.shop_id)}`)
      .then(res => { if (alive) setShopSquad(res); })
      .catch(() => { if (alive) setShopSquad(null); });
    return () => { alive = false; };
  }, [p?.shop_slug, p?.shop_id, user?.id, isBusinessAccount]);

  const attrs = useMemo(() => readJson(p?.attributes_json, {}), [p]);
  const gallery = useMemo(() => {
    if (!p) return [];
    const saved = readJson(p.images_json, []);
    const list = [p.image_url, ...(Array.isArray(saved) ? saved : [])].filter(Boolean);
    if (list.length < 2 && p.category_slug === 'electronics') list.push('/assets/products/phone-angle.webp', '/assets/products/phone-back.webp', '/assets/products/phone-side.webp');
    if (list.length < 2 && p.category_slug === 'fashion-clothing') list.push('/assets/products/floral-dress.webp', '/assets/products/blue-dress.webp', '/assets/products/striped-dress.webp');
    return [...new Set(list)].slice(0, 8);
  }, [p]);
  const isShoes = p?.category_slug === 'shoes-footwear';
  const isFashion = ['fashion-clothing', 'sports-outdoor', 'baby-kids'].includes(p?.category_slug);
  const sizes = Array.isArray(attrs.sizes)
    ? attrs.sizes
    : isShoes
      ? ['39', '40', '41', '42', '43', '44']
      : isFashion
        ? ['XS', 'S', 'M', 'L', 'XL']
        : [];
  const colors = Array.isArray(attrs.colors) ? attrs.colors : (attrs.color ? [attrs.color, 'Black', 'Blue', 'Cream'].filter((v,i,a)=>a.findIndex(x=>String(x).toLowerCase()===String(v).toLowerCase())===i) : ['Black', 'White', 'Blue', 'Cream']);
  const storageOptions = Array.isArray(attrs.storage_options) ? attrs.storage_options : (['electronics', 'computers-gaming'].includes(p?.category_slug) ? ['128GB', '256GB', '512GB', '1TB'] : []);
  const chosenQuote = shippingQuotes.find(q => q.id === selectedShipping) || shippingQuotes[0];

  const mySquad = !isBusinessAccount && shopSquad?.mySquad && !shopSquad.mySquad.isExpired ? shopSquad.mySquad : null;
  const squadDiscountPct = mySquad ? Number(mySquad.discountPct || 0) : 0;
  const baseUnitPrice = Number(p?.price || 0);
  const unitSquadDiscount = squadDiscountPct > 0 ? Math.round((baseUnitPrice * squadDiscountPct) / 100) : 0;
  const effectiveUnitPrice = Math.max(0, baseUnitPrice - unitSquadDiscount);
  const subtotal = baseUnitPrice * quantity;
  const squadSavings = squadDiscountPct > 0 ? Math.round((subtotal * squadDiscountPct) / 100) : 0;
  const shippingCost = Number(chosenQuote?.cost || 0);
  const insuranceFee = insurance ? Number(chosenQuote?.insurance_fee || 90) : 0;
  const total = Math.max(0, subtotal - squadSavings) + shippingCost + insuranceFee;
  const maxSelectableQty = flashActive
    ? Math.max(1, Math.min(Number(p?.stock || 1), Number(p?.flash_remaining || p?.stock || 1)))
    : Math.max(1, Number(p?.stock || 1));

  useEffect(() => {
    let alive = true;
    api(`/shipping/options?city=${encodeURIComponent(shippingCity)}`).then(r => {
      if (!alive) return;
      setShippingQuotes(r.options || []);
      if (!(r.options || []).some(q => q.id === selectedShipping)) setSelectedShipping(r.options?.[0]?.id || 'standard');
    }).catch(() => { if (alive) setShippingQuotes([]); });
    return () => { alive = false; };
  }, [shippingCity]);

  useEffect(() => {
    if (!p?.category_slug) return;
    let alive = true;
    api(`/products?category=${encodeURIComponent(p.category_slug)}&limit=8&sort=popular`).then(r => {
      if (alive) setSimilar((r.products || []).filter(x => Number(x.id) !== Number(id)).slice(0, 4));
    }).catch(() => {});
    return () => { alive = false; };
  }, [p?.category_slug, id]);

  const askAboutReviews = async qText => {
    const clean = String(qText ?? aiQuestion).trim();
    if (!clean) return;
    setAiQuestion(clean);
    setAskingAi(true);
    try {
      const res = await api(`/ai/reviews/${id}/ask`, {
        method: 'POST',
        body: JSON.stringify({ question: clean })
      });
      setAiResult({
        answer: res.answer || '',
        verdict: res.verdict || null,
        matchedReviews: Number(res.matchedReviews || 0),
        highlights: Array.isArray(res.highlights) ? res.highlights : []
      });
    } catch (e) {
      toast.error(e.message || 'Could not analyze reviews');
    } finally {
      setAskingAi(false);
    }
  };

  const blockBusinessAction = () => {
    toast.error('Purchasing, wishlist, and reviews are only available for Customer accounts.');
  };

  const addToBasket = async (buyNow = false) => {
    if (isBusinessAccount) { blockBusinessAction(); return; }
    if (!user) { toast('Sign in to add this item to your basket'); navigate('/auth'); return; }
    if (sizes.length > 0 && !selectedSize) { toast.error('Please choose a size first'); return; }
    setBusy(true);
    try {
      const variant = { ...(selectedSize ? { size: selectedSize } : {}), ...(selectedColor ? { color: selectedColor } : {}), ...(selectedStorage ? { storage: selectedStorage } : {}) };
      await api('/cart/items', { method: 'POST', body: JSON.stringify({ productId: p.id, quantity, variant }) });
      notifyCartChanged();
      toast.success(buyNow ? 'Added to basket. Continue to checkout.' : 'Added to your basket');
      if (buyNow) navigate('/checkout');
    } catch (e) { toast.error(e.message); }
    finally { setBusy(false); }
  };

  const addWishlist = async () => {
    if (isBusinessAccount) { blockBusinessAction(); return; }
    if (!user) { navigate('/auth'); return; }
    try { await api('/wishlist', { method: 'POST', body: JSON.stringify({ productId: p.id }) }); toast.success('Saved to favourites'); }
    catch (e) { toast.error(e.message); }
  };

  const addCompare = maybeProduct => {
    if (isBusinessAccount) { blockBusinessAction(); return; }
    const target = maybeProduct?.id ? maybeProduct : p;
    if (!target?.id) return;

    const old = JSON.parse(localStorage.getItem('shopsense_compare') || '[]').map(Number);
    const savedCat = localStorage.getItem('shopsense_compare_category') || '';
    const itemCat = target.category_slug || '';

    if (old.length > 0 && savedCat && itemCat && savedCat !== itemCat) {
      toast.error(`You can only compare similar products (${savedCat}). Clear your compare list first.`);
      return;
    }
    if (old.length >= 4 && !old.includes(Number(target.id))) {
      toast.error('Compare up to four products at a time');
      return;
    }
    if (!old.includes(Number(target.id))) {
      old.push(Number(target.id));
      localStorage.setItem('shopsense_compare', JSON.stringify(old));
      if (itemCat) localStorage.setItem('shopsense_compare_category', itemCat);
    }
    toast.success('Added to comparison');
  };

  const startProductSquad = async () => {
    if (isBusinessAccount) { blockBusinessAction(); return; }
    if (!user) { toast('Sign in as a Customer to start a SQUAD DEAL'); navigate('/auth'); return; }
    try {
      const res = await api('/squads', {
        method: 'POST',
        body: JSON.stringify({ shopId: p.shop_id, isPublic: true })
      });
      toast.success(res.message);
      navigate(`/squad/${res.squad.code}`);
    } catch (e) {
      toast.error(e.message);
    }
  };

  const submitReview = async e => {
    e.preventDefault();
    if (isBusinessAccount) { blockBusinessAction(); return; }
    try {
      await api('/reviews', { method: 'POST', body: JSON.stringify({ productId: p.id, ...review }) });
      toast.success('Your review has been saved'); setReview({ rating: 5, title: '', body: '' });
      const [fresh, freshSummary] = await Promise.all([api(`/products/${id}`), api(`/ai/reviews/${id}/summary`)]);
      setData(fresh); setSummary(freshSummary);
    } catch (e) { toast.error(e.message); }
  };

  if (!p) return <main className="lm-page-width lm-product-loading"><div className="lm-loading">Loading product details…</div></main>;
  const reviews = data.reviews || [];
  const rating = Number(p.rating || 0);
  const ratingCounts = [5, 4, 3, 2, 1].map(star => ({ star, count: reviews.filter(r => Number(r.rating) === star).length }));
  const maxRatingCount = Math.max(1, ...ratingCounts.map(x => x.count));
  const discount = p.compare_at_price > p.price ? Math.round((1 - Number(p.price) / Number(p.compare_at_price)) * 100) : 0;
  const detailEntries = Object.entries(attrs).filter(([key]) => !['sizes','colors','storage_options'].includes(key));

  const verdictBadgeStyle = verdict => {
    if (verdict === 'Recommended') return { background: '#dcfce7', color: '#166534' };
    if (verdict === 'Be Careful') return { background: '#fee2e2', color: '#991b1b' };
    return { background: '#fef3c7', color: '#92400e' };
  };

  const renderCustomerAiReviewBox = () => (
    <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '22px', marginTop: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontWeight: 700, fontSize: '14px', color: '#1d4ed8' }}>
          <Sparkles size={17}/> AI REVIEW ANALYZER & BUYER ASSISTANT
        </span>
        {summary && summary.total > 0 && (
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', fontSize: '12.5px', fontWeight: 600 }}>
            <span style={{ background: '#dcfce7', color: '#166534', padding: '4px 10px', borderRadius: '999px' }}>✓ Good / Positive: {summary.positive}</span>
            <span style={{ background: '#f1f5f9', color: '#334155', padding: '4px 10px', borderRadius: '999px' }}>• Neutral: {summary.neutral}</span>
            <span style={{ background: '#fee2e2', color: '#991b1b', padding: '4px 10px', borderRadius: '999px' }}>✕ Bad / Negative: {summary.negative}</span>
          </div>
        )}
      </div>

      <p style={{ margin: 0, fontSize: '14px', color: '#1e293b', lineHeight: 1.6 }}>
        {summary?.summary || 'No customer reviews available yet for AI analysis.'}
      </p>

      <div style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px solid #e2e8f0' }}>
        <div style={{ fontSize: '12.5px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>
          Ask AI anything in English or Banglish — it reads all reviews for this product:
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
          {reviewQuestions.map(qItem => (
            <button
              key={qItem}
              type="button"
              onClick={() => askAboutReviews(qItem)}
              style={{ background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e40af', borderRadius: '999px', padding: '5px 11px', fontSize: '12px', cursor: 'pointer', fontWeight: 500 }}
            >
              {qItem}
            </button>
          ))}
        </div>

        <form onSubmit={e => { e.preventDefault(); askAboutReviews(aiQuestion); }} style={{ display: 'flex', gap: '8px' }}>
          <input
            type="text"
            value={aiQuestion}
            onChange={e => setAiQuestion(e.target.value)}
            placeholder="Ask anything in English or Banglish (e.g. bhalo naki kharap? / quality kemon? / any delivery issue?)"
            style={{ flex: 1, padding: '10px 14px', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '13.5px', background: '#fff' }}
          />
          <button
            type="submit"
            disabled={askingAi || !aiQuestion.trim()}
            style={{ padding: '0 16px', borderRadius: '10px', border: 'none', background: '#2563eb', color: '#fff', fontWeight: 600, fontSize: '13px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <Send size={14}/> {askingAi ? 'Analyzing…' : 'Ask AI'}
          </button>
        </form>

        {aiResult?.answer && (
          <div style={{ marginTop: '12px', padding: '14px 16px', borderRadius: '12px', background: '#eff6ff', border: '1px solid #93c5fd', color: '#0f172a', fontSize: '13.5px', lineHeight: 1.55 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
              <strong style={{ color: '#1d4ed8' }}>AI Review Verdict</strong>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '12px' }}>
                {aiResult.verdict && (
                  <span style={{ ...verdictBadgeStyle(aiResult.verdict), padding: '2px 9px', borderRadius: '999px', fontWeight: 700 }}>
                    {aiResult.verdict}
                  </span>
                )}
                {aiResult.matchedReviews > 0 && (
                  <span style={{ color: '#475569', fontWeight: 600 }}>
                    Based on {aiResult.matchedReviews} matched review(s)
                  </span>
                )}
              </div>
            </div>
            <div>{aiResult.answer}</div>
            {aiResult.highlights?.length > 0 && (
              <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid #bfdbfe', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {aiResult.highlights.map((h, idx) => (
                  <div key={idx} style={{ background: '#ffffff', border: '1px solid #dbeafe', borderRadius: '8px', padding: '8px 10px', fontSize: '12.5px', color: '#334155' }}>
                    <span style={{ color: '#f59e0b', fontWeight: 700, marginRight: '6px' }}>{'★'.repeat(h.rating || 0)}</span>
                    <span>“{h.body}”</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return <main className="lm-product-page lm-page-width">
    {isBusinessAccount && (
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', padding: '12px 18px', borderRadius: '12px', background: '#eff6ff', border: '1px solid #93c5fd', color: '#1e3a8a', marginBottom: '16px', fontSize: '13.5px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
          <Eye size={17} style={{ flexShrink: 0 }}/>
          <span><strong>Preview Mode ({user.role === 'admin' ? 'Admin' : 'Seller'}):</strong> Purchasing, wishlist, compare, and customer reviews are only available for Customer accounts.</span>
        </div>
        <Link to={dashboardPath} style={{ padding: '6px 14px', borderRadius: '8px', background: '#1d4ed8', color: '#fff', textDecoration: 'none', fontWeight: 600, fontSize: '12.5px' }}>
          Back to {user.role === 'admin' ? 'Admin Panel' : 'Seller Studio'}
        </Link>
      </div>
    )}

    {flashActive && flashCountdown && (
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, padding: '12px 18px', borderRadius: 12, background: 'linear-gradient(90deg, #0f172a, #7f1d1d)', color: '#fff', marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, fontWeight: 700 }}>
          <Flame size={17} style={{ color: '#fca5a5' }} />
          <span>{p.flash_campaign_title || 'Flash Sale Live'}</span>
          {Number(p.flash_remaining) > 0 && (
            <span style={{ background: 'rgba(255,255,255,0.16)', padding: '2px 9px', borderRadius: 999, fontSize: 11.5 }}>
              {p.flash_remaining} left in flash stock
            </span>
          )}
        </div>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
          <Clock size={14} style={{ color: '#fca5a5' }} />
          <span>Ends in:</span>
          <span style={{ background: '#ef4444', padding: '2px 7px', borderRadius: 6 }}>{flashCountdown.hours}h</span>:
          <span style={{ background: '#ef4444', padding: '2px 7px', borderRadius: 6 }}>{flashCountdown.minutes}m</span>:
          <span style={{ background: '#ef4444', padding: '2px 7px', borderRadius: 6 }}>{flashCountdown.seconds}s</span>
        </div>
      </div>
    )}

    <div className="lm-breadcrumb"><Link to={isBusinessAccount ? dashboardPath : '/'}>{isBusinessAccount ? 'Dashboard' : 'Homepage'}</Link><ChevronRight size={13}/><Link to="/shop">Shop</Link><ChevronRight size={13}/><Link to={`/shop?category=${p.category_slug}`}>{p.category_name || 'Collection'}</Link><ChevronRight size={13}/><span>{p.title}</span></div>
    <section className="lm-product-top">
      <div className="lm-gallery-wrap"><div className="lm-thumbnails">{gallery.map((src, i) => <button key={`${src}-${i}`} className={selectedImage === src ? 'active' : ''} onClick={() => setSelectedImage(src)}><img src={imageUrl(src)} alt={`${p.title} view ${i+1}`}/></button>)}</div><div className="lm-main-image"><img src={imageUrl(selectedImage || p.image_url)} alt={p.title}/><button className="lm-image-zoom" onClick={() => setSelectedImage(gallery[(gallery.indexOf(selectedImage)+1) % gallery.length] || p.image_url)} aria-label="Next product image"><ChevronRight/></button></div></div>
      <div className="lm-product-buybox">
        <div className="lm-product-title-row">
          <div><span className="lm-overline">{p.category_name || 'Luminae collection'} · <Link to={`/shop?shop=${encodeURIComponent(p.shop_slug || p.shop_id || '')}`} style={{ color: 'inherit', textDecoration: 'underline' }}>{p.shop_name}</Link></span><h1>{p.title}</h1></div>
          {!isBusinessAccount && <button className="lm-favourite-btn" onClick={addWishlist} aria-label="Add to favourites"><Heart/></button>}
        </div>
        <div className="lm-product-price-main">
          <strong>{money(effectiveUnitPrice)}</strong>
          {squadDiscountPct > 0 ? (
            <>
              <del>{money(baseUnitPrice)}</del>
              <span style={{ background: '#dcfce7', color: '#15803d' }}>-{squadDiscountPct}% SQUAD</span>
            </>
          ) : (
            p.compare_at_price > p.price && (
              <>
                <del>{money(p.compare_at_price)}</del>
                <span style={flashActive ? { background: '#fee2e2', color: '#dc2626' } : undefined}>
                  {flashActive ? `-${discount}% FLASH` : `-${discount}%`}
                </span>
              </>
            )
          )}
        </div>
        <div className="lm-product-rating"><span>★ {rating.toFixed(1)}</span><a href="#lm-reviews" onClick={() => setActiveTab('reviews')}>{p.review_count || 0} reviews</a><i/> <small>{p.stock > 0 ? `${p.stock} available` : 'Out of stock'}</small></div>
        {sizes.length > 0 && (
          <div className="lm-variant-row">
            <label>{isShoes ? 'Shoe Size (EU)' : 'Size'}</label>
            <div className="lm-variant-options">
              {sizes.map(size => <button key={size} className={selectedSize === size ? 'selected' : ''} onClick={() => setSelectedSize(size)}>{size}</button>)}
            </div>
            <button className="lm-size-guide" onClick={() => toast(isShoes ? 'EU Shoe Size guide: 40 = 25cm, 41 = 26cm, 42 = 26.5cm, 43 = 27.5cm.' : 'Size guide: choose your usual fit. Ask support if you need help.')}>Size guideline</button>
          </div>
        )}
        {storageOptions.length > 0 && <div className="lm-variant-row"><label>Storage</label><div className="lm-variant-options">{storageOptions.map(option => <button key={option} className={selectedStorage === option ? 'selected' : ''} onClick={() => setSelectedStorage(option)}>{option}</button>)}</div></div>}
        <div className="lm-variant-row"><label>Color</label><div className="lm-color-options">{colors.map(color => { const key = String(color).toLowerCase(); return <button key={color} title={color} aria-label={color} className={selectedColor === color ? 'selected' : ''} style={{ background: colourDots[key] || color }} onClick={() => setSelectedColor(color)}>{selectedColor === color && <Check size={12}/>}</button>; })}</div><small>{selectedColor || 'Select a colour'}</small></div>
        <div className="lm-shipping-preview"><Truck size={17}/><div><b>Shipping</b><span>{chosenQuote ? `${chosenQuote.name} · ${chosenQuote.eta}` : 'Choose delivery options below'}</span></div><button onClick={() => setActiveTab('shipping')}>See options <ChevronRight size={14}/></button></div>

        {isBusinessAccount ? (
          <div style={{ padding: '16px 18px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #e2e8f0', color: '#475569', fontSize: '13.5px', lineHeight: 1.5, marginTop: '14px' }}>
            <strong style={{ color: '#0f172a', display: 'block', marginBottom: '4px' }}>Customer Purchase Controls Hidden</strong>
            To place an order or save favourites, sign out and log in with a <b>Customer</b> account.
          </div>
        ) : (
          <>
            <div className="lm-quantity-row"><label>Quantity</label><div className="lm-qty-control"><button onClick={() => setQuantity(Math.max(1, quantity-1))} aria-label="Decrease quantity"><Minus size={14}/></button><span>{quantity}</span><button onClick={() => setQuantity(Math.min(maxSelectableQty, quantity+1))} disabled={quantity >= maxSelectableQty} aria-label="Increase quantity"><Plus size={14}/></button></div><small>{p.stock} available / {p.stock > 0 ? 'ready to ship' : 'currently unavailable'}</small></div>
            <div className="lm-total-box">
              <div>
                <strong>{money(total)}</strong>
                <small style={squadSavings > 0 || flashActive ? { color: '#15803d', fontWeight: 600 } : undefined}>
                  {squadSavings > 0
                    ? `Includes ${squadDiscountPct}% SQUAD DEAL (-${money(squadSavings)}) + selected delivery`
                    : flashActive
                      ? `Flash sale price applied (-${discount}% off) + selected delivery`
                      : 'Estimated total including selected delivery'}
                </small>
              </div>
              <label><input type="checkbox" checked={insurance} disabled={!chosenQuote?.insurance_available} onChange={e => setInsurance(e.target.checked)}/> Add shipping insurance for {money(chosenQuote?.insurance_fee || 90)} <small>(optional parcel protection)</small></label>
            </div>
            <div className="lm-product-cta"><button className="lm-btn lm-btn-primary" onClick={() => addToBasket(true)} disabled={busy || !p.stock}>{busy ? 'Please wait…' : 'SHOP NOW'}</button><button className="lm-btn lm-btn-outline" onClick={() => addToBasket(false)} disabled={busy || !p.stock}><ShoppingBag size={17}/> ADD TO BASKET</button></div>

            {mySquad ? (
              <div style={{ marginTop: 12, padding: '12px 14px', borderRadius: 12, background: '#ecfdf5', border: '1px solid #86efac', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ fontSize: 12.5, color: '#065f46', lineHeight: 1.45 }}>
                  <b style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Users size={14} /> SQUAD DEAL ACTIVE · {mySquad.code}
                  </b>
                  <div>
                    {squadDiscountPct > 0
                      ? <>You unlocked <b>{squadDiscountPct}% OFF</b> ({money(squadSavings)} saved) on {p.shop_name}!</>
                      : <>{mySquad.memberCount}/2 joined — invite 1 friend to unlock <b>8% OFF</b>!</>}
                  </div>
                </div>
                <Link
                  to={`/squad/${mySquad.code}`}
                  style={{ padding: '7px 13px', borderRadius: 9, background: '#16a34a', color: '#fff', fontWeight: 700, fontSize: 12, textDecoration: 'none', whiteSpace: 'nowrap' }}
                >
                  Open Squad Room →
                </Link>
              </div>
            ) : (
              <div style={{ marginTop: 12, padding: '12px 14px', borderRadius: 12, background: 'linear-gradient(135deg, #eff6ff, #f5f3ff)', border: '1px solid #bfdbfe', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ fontSize: 12.5, color: '#1e3a8a', lineHeight: 1.45 }}>
                  <b style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Users size={14} /> SQUAD DEAL · {p.shop_name}</b>
                  <div>Team up with 2–5 friends to unlock <b>8% – 20% OFF</b> automatically!</div>
                </div>
                <button
                  type="button"
                  onClick={startProductSquad}
                  style={{ padding: '7px 13px', borderRadius: 9, border: 'none', background: '#1d4ed8', color: '#fff', fontWeight: 700, fontSize: 12, cursor: 'pointer', whiteSpace: 'nowrap' }}
                >
                  Start / Join Squad →
                </button>
              </div>
            )}

            <div className="lm-product-trust"><span><ShieldCheck size={16}/> Secure checkout</span><span><PackageCheck size={16}/> Seller-managed fulfilment</span><button onClick={() => addCompare()}><Scale size={16}/> Add to compare</button></div>
          </>
        )}
      </div>
    </section>

    <nav className="lm-product-tabs" aria-label="Product information tabs">
      <button className={activeTab === 'details' ? 'active' : ''} onClick={() => setActiveTab('details')}>PRODUCT DETAILS</button>
      <button className={activeTab === 'reviews' ? 'active' : ''} onClick={() => setActiveTab('reviews')}>REVIEWS ({p.review_count || 0})</button>
      <button className={activeTab === 'shipping' ? 'active' : ''} onClick={() => setActiveTab('shipping')}>SHIPPING & PAYMENT</button>
    </nav>

    {activeTab === 'details' && <>
      <section className="lm-detail-content">
        <div className="lm-description-column"><h3>Product Description</h3><p>{p.description || 'A considered find from the Luminae collection, selected for everyday use and lasting style.'}</p><h3>Product Details</h3><ul className="lm-detail-list">{detailEntries.map(([key,value]) => <li key={key}><span>{key.replaceAll('_',' ')}</span><b>{Array.isArray(value) ? value.join(', ') : String(value)}</b></li>)}{sizes.length > 0 && <><li><span>Fit</span><b>{attrs.fit || 'Regular fit'}</b></li><li><span>Available sizes</span><b>{sizes.join(', ')}</b></li></>}</ul></div>
        <div className="lm-description-column"><h3>Composition</h3><p>{attrs.material || attrs.composition || 'Material and composition details are provided by the seller.'}</p><h3>Care instructions</h3><ul className="lm-care-list"><li><Shirt size={16}/> Follow the care label supplied with the product</li><li><ShieldCheck size={16}/> Keep away from harsh chemicals and bleach</li><li><PackageCheck size={16}/> Store in a clean, dry place</li>{showMore && <><li><Truck size={16}/> Check the seller’s shipping and return policy</li><li><Star size={16}/> Contact the shop for product-specific guidance</li></>}</ul></div>
        <button className="lm-show-more" onClick={() => setShowMore(!showMore)}>{showMore ? '↑ SHOW LESS' : '↓ SHOW MORE'}</button>
      </section>
      <section id="lm-reviews" className="lm-reviews-panel" style={{ marginTop: '24px' }}>
        {renderCustomerAiReviewBox()}
      </section>
    </>}

    {activeTab === 'reviews' && <section id="lm-reviews" className="lm-reviews-panel">
      <div className="lm-rating-overview">
        <div className="lm-rating-summary">
          <span className="lm-overline">Customer feedback</span>
          <h2>Total review rate</h2>
          <strong>{rating.toFixed(1)}<small>/5</small></strong>
          <div className="lm-large-stars">{'★'.repeat(Math.round(rating))}{'☆'.repeat(5-Math.round(rating))}</div>
          <p>Based on {p.review_count || reviews.length} customer review(s)</p>
          {!isBusinessAccount && (
            <button className="lm-btn lm-btn-outline" onClick={() => user ? document.getElementById('lm-review-form')?.scrollIntoView({behavior:'smooth'}) : navigate('/auth')}>Write a customer review</button>
          )}
        </div>
        <div className="lm-rating-bars">{ratingCounts.map(item => <div key={item.star}><span>{item.star} Stars</span><div><i style={{width:`${(item.count/maxRatingCount)*100}%`}}/></div><b>{item.count}</b></div>)}</div>
      </div>

      {renderCustomerAiReviewBox()}

      <div className="lm-review-list">{reviews.length ? reviews.map(r => <article className="lm-review-card" key={r.id}><div className="lm-review-stars">{'★'.repeat(r.rating)}{'☆'.repeat(5-r.rating)}</div><div className="lm-review-body"><div className="lm-review-head"><div><b>{r.title || 'Customer review'}</b><small>By {r.full_name || 'Customer'} · {new Date(r.created_at).toLocaleDateString()}</small></div><span>Verified order</span></div><p>{r.body}</p></div></article>) : <div className="lm-empty-reviews"><Star/><h3>No reviews yet</h3><p>Be the first customer to share your experience.</p></div>}</div>
      {user && !isBusinessAccount && <form id="lm-review-form" className="lm-review-form" onSubmit={submitReview}><h3>Write a customer review</h3><div className="lm-review-form-grid"><label>Rating<select value={review.rating} onChange={e => setReview({...review,rating:Number(e.target.value)})}>{[5,4,3,2,1].map(n=><option key={n} value={n}>{n} stars</option>)}</select></label><label>Review title<input value={review.title} onChange={e => setReview({...review,title:e.target.value})} placeholder="Summarise your experience"/></label></div><label>Your review<textarea rows="4" value={review.body} onChange={e => setReview({...review,body:e.target.value})} placeholder="What did you like or dislike?" required/></label><button className="lm-btn lm-btn-primary">Submit review</button><small>Only customers who have ordered this product can publish a review.</small></form>}
    </section>}

    {activeTab === 'shipping' && <section className="lm-shipping-panel"><div className="lm-shipping-heading"><h3>Shipping</h3><p>Choose a delivery area to see estimated shipping options.</p><label>Shipping to<select value={shippingCity} onChange={e => setShippingCity(e.target.value)}>{['Dhaka','Chattogram','Sylhet','Rajshahi','Khulna','Barishal','Rangpur','Other'].map(city=><option key={city}>{city}</option>)}</select></label></div><div className="lm-shipping-table"><div className="lm-shipping-table-head"><span>Shipping company</span><span>Shipping cost</span><span>Estimated delivery time</span><span>Parcel insurance</span></div>{shippingQuotes.map(option=><label className={`lm-shipping-option ${selectedShipping===option.id?'selected':''}`} key={option.id}><span className="lm-carrier"><i>{option.name.slice(0,1)}</i><b>{option.name}</b></span><strong>{option.cost === 0 ? 'Free' : money(option.cost)}</strong><span>{option.eta}</span><span><input type="radio" name="shippingOption" checked={selectedShipping===option.id} onChange={() => setSelectedShipping(option.id)}/> {option.insurance_available ? 'Available' : 'Unavailable'}</span></label>)}</div><div className="lm-insurance-choice"><label><input type="checkbox" checked={insurance} onChange={e => setInsurance(e.target.checked)}/> Add parcel insurance ({money(chosenQuote?.insurance_fee || 90)})</label><small>Optional demo shipping estimate. No courier is booked until a real provider integration is configured.</small></div><div className="lm-payment-methods"><h3>Payment</h3><p>Payment methods currently supported by this academic demo.</p><div><span className="lm-paypal">PayPal*</span><span className="lm-master"><i/><i/><small>mastercard*</small></span><span className="lm-visa">VISA*</span><b>Cash on delivery</b><small>*Card logos are design references; real card processing is not enabled.</small></div></div></section>}

    {similar.length > 0 && <section className="lm-related-section"><div className="lm-section-heading"><div><span className="lm-overline">Curated for you</span><h2>You might also like</h2></div><div className="lm-carousel-controls"><button onClick={() => document.getElementById('lm-related-track')?.scrollBy({left:-300,behavior:'smooth'})} aria-label="Previous products"><ChevronLeft/></button><button onClick={() => document.getElementById('lm-related-track')?.scrollBy({left:300,behavior:'smooth'})} aria-label="Next products"><ChevronRight/></button></div></div><div id="lm-related-track" className="lm-related-track">{similar.map(item=><LuminaeProductCard key={item.id} product={item} compact onAdd={async x=>{if(isBusinessAccount){blockBusinessAction();return;}if(!user){navigate('/auth');return;}try{await api('/cart/items',{method:'POST',body:JSON.stringify({productId:x.id})});notifyCartChanged();toast.success('Added to basket');}catch(e){toast.error(e.message)}}} onWishlist={async x=>{if(isBusinessAccount){blockBusinessAction();return;}if(!user){navigate('/auth');return;}try{await api('/wishlist',{method:'POST',body:JSON.stringify({productId:x.id})});toast.success('Saved to favourites');}catch(e){toast.error(e.message)}}} onCompare={addCompare}/>)}</div></section>}
  </main>;
}