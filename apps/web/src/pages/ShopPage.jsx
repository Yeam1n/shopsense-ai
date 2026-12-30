import { useEffect, useRef, useState } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { SlidersHorizontal, Search, ArrowUpDown, Sparkles, X, RotateCcw, Store, Star, ArrowRight, Camera, Users } from 'lucide-react';
import { toast } from 'sonner';
import { api, imageUrl, notifyCartChanged } from '../api';
import { useAuth } from '../context/AuthContext';
import LuminaeProductCard from '../components/LuminaeProductCard';

function getShopLogo(shop) {
  if (!shop) return '';
  if (shop.logo_url) return shop.logo_url;
  try {
    return localStorage.getItem(`shopsense_shop_logo_${String(shop.name || '').trim().toLowerCase()}`) || '';
  } catch {
    return '';
  }
}

export default function ShopPage() {
  const [params, setParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [shops, setShops] = useState([]);
  const [query, setQuery] = useState(params.get('q') || '');
  const [category, setCategory] = useState(params.get('category') || '');
  const [shop, setShop] = useState(params.get('shop') || '');
  const [sort, setSort] = useState(params.get('sort') || 'featured');
  const [maxPrice, setMaxPrice] = useState('');
  const [aiMode, setAiMode] = useState(params.get('ai') === '1');
  const [aiMessage, setAiMessage] = useState('');
  const [nearMiss, setNearMiss] = useState(null);
  const [visualMeta, setVisualMeta] = useState(null);
  const [squadInfo, setSquadInfo] = useState(null);
  const [creatingSquad, setCreatingSquad] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searchFailed, setSearchFailed] = useState(false);
  const requestId = useRef(0);
  const [mobileFilters, setMobileFilters] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();

  const isVisual = params.get('visual') === '1';
  const isBusiness = user?.role === 'seller' || user?.role === 'admin';

  useEffect(() => {
    api('/categories').then(setCategories).catch(() => {});
    api('/shops').then(setShops).catch(() => {});
  }, []);

  useEffect(() => {
    setQuery(params.get('q') || '');
    setCategory(params.get('category') || '');
    setShop(params.get('shop') || '');
    setAiMode(params.get('ai') === '1' || params.get('visual') === '1');
    setSort(params.get('sort') || 'featured');
  }, [params]);

  const activeShop = shops.find(s => s.slug === shop || String(s.id) === String(shop)) || null;
  const activeShopLogo = getShopLogo(activeShop);

  useEffect(() => {
    if (!activeShop) { setSquadInfo(null); return; }
    api(`/squads/shop/${encodeURIComponent(activeShop.slug)}`)
      .then(setSquadInfo)
      .catch(() => setSquadInfo(null));
  }, [activeShop?.slug, user?.id]);

  const startShopSquad = async () => {
    if (!activeShop) return;
    if (!user) { toast('Sign in as a Customer to start a SQUAD DEAL'); navigate('/auth'); return; }
    if (isBusiness) { toast.error('Only Customer accounts can start a SQUAD DEAL.'); return; }
    setCreatingSquad(true);
    try {
      const res = await api('/squads', {
        method: 'POST',
        body: JSON.stringify({ shopId: activeShop.id, isPublic: true })
      });
      toast.success(res.message);
      navigate(`/squad/${res.squad.code}`);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setCreatingSquad(false);
    }
  };

  const load = async () => {
    const currentRequest = ++requestId.current;
    const visualFlag = params.get('visual') === '1';
    const aiFlag = params.get('ai') === '1';
    const searchTerm = params.get('q') || '';
    const activeShopParam = params.get('shop') || '';
    const activeCategory = params.get('category') || '';
    const activeSort = params.get('sort') || 'featured';

    setLoading(true);
    setSearchFailed(false);
    setSuggestions([]);
    setAiMessage('');
    setNearMiss(null);

    if (visualFlag) {
      try {
        const raw = sessionStorage.getItem('shopsense_visual_search');
        if (raw) {
          const saved = JSON.parse(raw);
          setVisualMeta({
            preview: saved.preview,
            note: saved.note,
            detected: saved.result?.detected || null,
            status: saved.result?.visual_status || (String(saved.result?.ai_mode || "").startsWith("vision-error") || saved.result?.ai_mode === "vision-no-key" ? "unavailable" : "no_match"),
            exactCount: saved.result?.exact_count || 0
          });
          setProducts(saved.result?.results || []);
          setAiMessage(saved.result?.message || '');
          setNearMiss(saved.result?.near_miss || null);
        } else {
          setVisualMeta(null);
          setProducts([]);
          setAiMessage('ছবি দিয়ে আবার সার্চ করুন।');
        }
      } catch {
        setVisualMeta(null);
        setProducts([]);
      } finally {
        setLoading(false);
      }
      return;
    }

    setVisualMeta(null);
    try {
      if (aiFlag && searchTerm.trim()) {
        const result = await api('/ai/search', {
          method: 'POST',
          body: JSON.stringify({ query: searchTerm, filters: { category: activeCategory, shop: activeShopParam, maxPrice } })
        });
        if (requestId.current !== currentRequest) return;
        setProducts(result.results || []);
        setAiMessage(result.message || '');
        setNearMiss(result.near_miss || null);
      } else {
        const result = await api(`/products?limit=48&sort=${encodeURIComponent(activeSort)}&category=${encodeURIComponent(activeCategory)}&shop=${encodeURIComponent(activeShopParam)}&maxPrice=${encodeURIComponent(maxPrice)}&q=${encodeURIComponent(searchTerm)}`);
        if (requestId.current !== currentRequest) return;
        setProducts(result.products || []);
      }
    } catch (e) {
      if (requestId.current !== currentRequest) return;
      setSearchFailed(true);
      toast.error(e.message);
      setAiMessage(e.message || "Search could not be completed. Please try again.");
      setProducts([]);
    } finally {
      if (requestId.current === currentRequest) setLoading(false);
    }
  };

  useEffect(() => { load(); return () => { requestId.current++; }; }, [params]);

  useEffect(() => {
    if (!loading && products.length === 0 && (!aiMode || isVisual)) api('/products?limit=4&sort=popular').then(r => setSuggestions(r.products || [])).catch(() => {});
  }, [loading, products.length, aiMode, isVisual]);

  const updateUrl = next => {
    const nextQ = next.q !== undefined ? next.q : query;
    const nextCat = next.category !== undefined ? next.category : category;
    const nextShop = next.shop !== undefined ? next.shop : shop;
    const nextAi = next.ai !== undefined ? next.ai : aiMode;
    const nextSort = next.sort !== undefined ? next.sort : sort;
    setParams({
      ...(nextQ ? { q: nextQ } : {}),
      ...(nextCat ? { category: nextCat } : {}),
      ...(nextShop ? { shop: nextShop } : {}),
      ...(nextAi ? { ai: '1' } : {}),
      ...(nextSort !== 'featured' ? { sort: nextSort } : {})
    });
  };

  const submit = e => { e.preventDefault(); updateUrl({ ai: aiMode }); };

  const applyNearMiss = () => {
    if (!nearMiss?.suggested_query) return;
    setQuery(nearMiss.suggested_query);
    setAiMode(true);
    setParams({
      q: nearMiss.suggested_query,
      ai: '1',
      ...(category ? { category } : {}),
      ...(shop ? { shop } : {})
    });
  };

  const add = async p => {
    if (isBusiness) { toast.error('Only Customer accounts can add to basket.'); return; }
    if (!user) { navigate('/auth'); return; }
    try { await api('/cart/items', { method: 'POST', body: JSON.stringify({ productId: p.id }) }); notifyCartChanged(); toast.success('Added to basket'); }
    catch (e) { toast.error(e.message); }
  };

  const wish = async p => {
    if (isBusiness) { toast.error('Only Customer accounts can save favourites.'); return; }
    if (!user) { navigate('/auth'); return; }
    try { await api('/wishlist', { method: 'POST', body: JSON.stringify({ productId: p.id }) }); toast.success('Saved to favourites'); }
    catch (e) { toast.error(e.message); }
  };

  const compare = p => {
    if (isBusiness) { toast.error('Compare is for Customer accounts.'); return; }
    if (!p?.id) return;
    const old = JSON.parse(localStorage.getItem('shopsense_compare') || '[]').map(Number);
    const savedCat = localStorage.getItem('shopsense_compare_category') || '';
    const itemCat = p.category_slug || '';

    if (old.length > 0 && savedCat && itemCat && savedCat !== itemCat) {
      toast.error(`You can only compare similar products (${savedCat}). Clear your compare list first.`);
      return;
    }
    if (old.length >= 4 && !old.includes(Number(p.id))) {
      toast.error('Compare up to four products at a time');
      return;
    }
    if (!old.includes(Number(p.id))) {
      old.push(Number(p.id));
      localStorage.setItem('shopsense_compare', JSON.stringify(old));
      if (itemCat) localStorage.setItem('shopsense_compare_category', itemCat);
    }
    toast.success('Added to comparison');
  };

  const clear = () => {
    setQuery(''); setCategory(''); setShop(''); setMaxPrice(''); setAiMode(false); setSort('featured');
    setAiMessage(''); setNearMiss(null); setVisualMeta(null);
    sessionStorage.removeItem('shopsense_visual_search');
    setParams({});
  };

  const firstPublicSquad = squadInfo?.publicSquads?.[0] || null;
  const mySquad = !isBusiness && squadInfo?.mySquad && !squadInfo.mySquad.isExpired ? squadInfo.mySquad : null;

  const applySquadPricing = p => {
    if (!mySquad?.discountPct || Number(p.shop_id) !== Number(mySquad.shopId)) return p;
    const origPrice = Number(p.price || 0);
    const discountedPrice = Math.max(0, origPrice - Math.round((origPrice * mySquad.discountPct) / 100));
    return {
      ...p,
      price: discountedPrice,
      compare_at_price: Math.max(Number(p.compare_at_price || 0), origPrice)
    };
  };

  return <main className="lm-shop-page lm-page-width">
    {activeShop ? (
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '18px', padding: '22px 26px', borderRadius: '18px', background: 'linear-gradient(135deg, #0f172a, #1e3a8a)', color: '#fff', marginBottom: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: '1 1 320px' }}>
          {activeShopLogo ? (
            <img
              src={imageUrl(activeShopLogo)}
              alt={activeShop.name}
              style={{ width: '62px', height: '62px', borderRadius: '14px', objectFit: 'cover', background: '#fff', border: '2px solid rgba(255,255,255,0.28)', flexShrink: 0 }}
            />
          ) : (
            <div style={{ width: '62px', height: '62px', borderRadius: '14px', background: 'rgba(255,255,255,0.14)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Store size={26}/>
            </div>
          )}
          <div>
            <span style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.1em', color: '#93c5fd', fontWeight: 700 }}>Verified Official Store</span>
            <h1 style={{ margin: '2px 0 4px', fontSize: '26px', color: '#fff' }}>{activeShop.name}</h1>
            <p style={{ margin: 0, fontSize: '13.5px', color: '#cbd5e1', maxWidth: '520px' }}>{activeShop.description || 'Trusted marketplace seller on Luminae.'}</p>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '8px', fontSize: '13px' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 700 }}>
                <Star size={14} fill="#facc15" color="#facc15"/>
                {Number(activeShop.rating) > 0 ? Number(activeShop.rating).toFixed(1) : 'New'}
                <span style={{ fontWeight: 400, color: '#cbd5e1' }}>({activeShop.review_count || 0})</span>
              </span>
              <span style={{ color: '#93c5fd' }}>· {activeShop.product_count} active products</span>
              <button type="button" onClick={() => { setShop(''); updateUrl({ shop: '' }); }} style={{ padding: '4px 10px', borderRadius: '7px', border: '1px solid rgba(255,255,255,0.3)', background: 'transparent', color: '#fff', cursor: 'pointer', fontSize: '12px' }}>
                All stores
              </button>
            </div>
          </div>
        </div>

        {!isBusiness && (
          <div style={{ flex: '0 1 330px', background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(147,197,253,0.35)', borderRadius: '14px', padding: '14px 16px', backdropFilter: 'blur(6px)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11px', fontWeight: 800, letterSpacing: '0.08em', color: '#fde047' }}>
                <Users size={14}/> SQUAD DEAL · ALL PRODUCTS
              </span>
              {mySquad && (
                <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: '#16a34a', color: '#fff' }}>
                  {mySquad.discountPct > 0 ? `${mySquad.discountPct}% OFF LIVE` : `${mySquad.memberCount}/2 Joined`}
                </span>
              )}
            </div>
            <div style={{ fontSize: '12.5px', color: '#e2e8f0', lineHeight: 1.45, marginBottom: '10px' }}>
              {mySquad?.discountPct > 0
                ? <><b>{mySquad.discountPct}% OFF</b> is now applied to all prices below for your Squad!</>
                : <>Team up with friends & save together: <b>2+ = 8%</b> · <b>3+ = 12%</b> · <b>5+ = 20% OFF</b></>}
            </div>

            {mySquad ? (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <Link
                  to={`/squad/${mySquad.code}`}
                  style={{ flex: 1, textAlign: 'center', padding: '8px 12px', borderRadius: '9px', background: '#22c55e', color: '#052e16', fontWeight: 700, fontSize: '12.5px', textDecoration: 'none' }}
                >
                  Open My Squad ({mySquad.code}) →
                </Link>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={startShopSquad}
                  disabled={creatingSquad}
                  style={{ flex: 1, padding: '8px 12px', borderRadius: '9px', border: 'none', background: '#facc15', color: '#0f172a', fontWeight: 700, fontSize: '12.5px', cursor: 'pointer' }}
                >
                  {creatingSquad ? 'Creating…' : 'Start Squad Deal'}
                </button>
                {firstPublicSquad && (
                  <Link
                    to={`/squad/${firstPublicSquad.code}`}
                    style={{ padding: '8px 12px', borderRadius: '9px', border: '1px solid rgba(255,255,255,0.35)', background: 'rgba(255,255,255,0.12)', color: '#fff', fontWeight: 600, fontSize: '12.5px', textDecoration: 'none' }}
                  >
                    Join Live ({firstPublicSquad.memberCount}/6)
                  </Link>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    ) : (
      <div className="lm-shop-intro">
        <div><span className="lm-overline">The Luminae collection</span><h1>Find your <em>favourite.</em></h1><p>Browse verified shops or tell our AI what you have in mind.</p></div>
        <form className="lm-shop-search" onSubmit={submit}><Search size={18}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search products in Bangla or English…"/><button>Search</button></form>
      </div>
    )}

    {isVisual && visualMeta && (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px', padding: '14px 18px', borderRadius: '14px', background: '#eff6ff', border: '1px solid #bfdbfe', marginBottom: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          {visualMeta.preview && (
            <img src={visualMeta.preview} alt="Uploaded search preview" style={{ width: '58px', height: '58px', objectFit: 'cover', borderRadius: '10px', border: '1px solid #93c5fd' }}/>
          )}
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 700, color: '#1d4ed8', textTransform: 'uppercase' }}>
              <Camera size={14}/> Visual AI Search · {visualMeta.exactCount > 0 ? `${visualMeta.exactCount} Identical / Near-identical Image Match(es)` : products.length > 0 ? `${products.length} Related Match(es) Found` : ['unavailable','invalid_image'].includes(visualMeta.status) ? 'Image search incomplete' : 'No confident match'}
            </div>
            <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a', marginTop: '2px' }}>
              {visualMeta.detected?.item ? `Detected item: ${visualMeta.detected.item}` : products.length ? 'Ranked catalog matches' : 'Product identification not confirmed'}
              {visualMeta.detected?.color ? ` · Color: ${visualMeta.detected.color}` : ''}
            </div>
            {visualMeta.detected?.keywords?.length > 0 && (
              <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>
                Searched tags: {visualMeta.detected.keywords.join(', ')}
              </div>
            )}
            {visualMeta.note && <div style={{ fontSize: '12.5px', color: '#475569' }}>Note: “{visualMeta.note}”</div>}
          </div>
        </div>
        <button type="button" onClick={clear} style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid #93c5fd', background: '#fff', color: '#1e40af', fontSize: '12.5px', fontWeight: 600, cursor: 'pointer' }}>
          Clear visual search
        </button>
      </div>
    )}

    <div className="lm-shop-layout">
      <aside className={`lm-filter-panel ${mobileFilters ? 'is-open' : ''}`}>
        <div className="lm-filter-head"><h3><SlidersHorizontal size={17}/> Filters</h3><button onClick={clear}>Clear all</button><button className="lm-filter-close" onClick={() => setMobileFilters(false)}><X/></button></div>

        {shops.length > 0 && (
          <div className="lm-filter-group">
            <b>Stores ({shops.length})</b>
            <button className={!shop ? 'selected' : ''} onClick={() => { setShop(''); updateUrl({ shop: '' }); }}>All stores</button>
            {shops.map(s => (
              <button
                key={s.id}
                className={shop === s.slug ? 'selected' : ''}
                onClick={() => { setShop(s.slug); updateUrl({ shop: s.slug }); }}
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
              >
                <span>{s.name}</span>
                <small style={{ opacity: 0.7 }}>{s.product_count}</small>
              </button>
            ))}
          </div>
        )}

        <div className="lm-filter-group">
          <b>Categories</b>
          <button className={!category ? 'selected' : ''} onClick={() => { setCategory(''); updateUrl({ category: '' }); }}>All categories</button>
          {categories.map(c => (
            <button key={c.id} className={category === c.slug ? 'selected' : ''} onClick={() => { setCategory(c.slug); updateUrl({ category: c.slug }); }}>{c.name}</button>
          ))}
        </div>

        <div className="lm-filter-group"><b>Maximum budget</b><label className="lm-budget-input">৳<input type="number" min="0" value={maxPrice} onChange={e => setMaxPrice(e.target.value)} placeholder="e.g. 5000"/></label><button className="lm-apply-filter" onClick={load}>Apply filters</button></div>
        <div className="lm-filter-note"><Sparkles size={15}/><span>Switch on AI search to rank results around your budget, purpose and product details.</span></div>
      </aside>
      {mobileFilters && <button className="lm-filter-backdrop" onClick={() => setMobileFilters(false)} aria-label="Close filters"/>}
      <section className="lm-shop-results">
        <div className="lm-shop-toolbar"><button className="lm-mobile-filter-button" onClick={() => setMobileFilters(true)}><SlidersHorizontal size={15}/> Filters</button><div className="lm-result-count">{loading ? 'Finding products…' : `${products.length} results`} {aiMode && <span><Sparkles size={13}/> AI-ranked matches</span>}</div><button className={`lm-ai-toggle ${aiMode ? 'active' : ''}`} onClick={() => { const next = !aiMode; setAiMode(next); updateUrl({ ai: next }); }}><Sparkles size={14}/> AI search {aiMode ? 'on' : 'off'}</button><label className="lm-sort-select"><ArrowUpDown size={14}/><select value={sort} onChange={e => { setSort(e.target.value); updateUrl({ sort: e.target.value }); }}><option value="featured">Featured</option><option value="popular">Best sellers</option><option value="newest">Newest</option><option value="price_low">Price: low to high</option><option value="price_high">Price: high to low</option></select></label></div>
        {loading ? (
          <div className="lm-shop-loading">Curating the collection…</div>
        ) : products.length ? (
          <div className="lm-product-grid">
            {products.map(p => {
              const hasSquad = Boolean(mySquad?.discountPct && Number(p.shop_id) === Number(mySquad.shopId));
              const displayProduct = applySquadPricing(p);
              return (
                <div key={p.id} style={{ position: 'relative' }}>
                  {hasSquad && (
                    <span style={{
                      position: 'absolute',
                      top: 10,
                      left: 10,
                      zIndex: 5,
                      padding: '4px 10px',
                      borderRadius: 999,
                      background: '#16a34a',
                      color: '#fff',
                      fontSize: 11,
                      fontWeight: 800,
                      letterSpacing: '0.03em',
                      boxShadow: '0 4px 10px rgba(22, 163, 74, 0.35)',
                      pointerEvents: 'none'
                    }}>
                      SQUAD -{mySquad.discountPct}%
                    </span>
                  )}
                  <LuminaeProductCard product={displayProduct} onAdd={add} onWishlist={wish} onCompare={compare}/>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="lm-no-results">
            <div className="lm-no-results-art"><img src="/assets/brand/search-empty.webp" alt="No search results"/></div>
            <div>
              <span className="lm-overline">ShopSense AI</span>
              <h2>{searchFailed ? 'সার্চ সম্পন্ন হয়নি' : isVisual && ['unavailable','invalid_image'].includes(visualMeta?.status) ? 'ছবি সার্চ সম্পন্ন হয়নি' : aiMessage ? 'আপনার দেওয়া শর্তে প্রোডাক্ট মেলেনি' : `No results were found${query ? ` for “${query}”` : ''}.`}</h2>
              <p style={{ lineHeight: 1.6 }}>
                {aiMessage || (aiMode && !isVisual ? 'Try another product name or adjust your budget.' : 'Try a different keyword or a broader category. We’ve picked a few popular products below to get you started.')}
              </p>

              {nearMiss && (
                <div style={{ margin: '14px 0 18px', padding: '14px 16px', borderRadius: '12px', background: '#eff6ff', border: '1px solid #93c5fd' }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#1d4ed8', marginBottom: '8px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <Sparkles size={14}/> SMART BUDGET SUGGESTION
                  </div>
                  <div>
                    <button
                      type="button"
                      onClick={applyNearMiss}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '10px 18px',
                        borderRadius: '10px',
                        border: 'none',
                        background: '#2563eb',
                        color: '#fff',
                        fontWeight: 600,
                        fontSize: '13.5px',
                        cursor: 'pointer'
                      }}
                    >
                      <span>{nearMiss.label}</span>
                      <ArrowRight size={16}/>
                    </button>
                  </div>
                </div>
              )}

              <button className="lm-btn lm-btn-outline" onClick={clear}><RotateCcw size={15}/> Clear search and filters</button>
            </div>
          </div>
        )}
        {!loading && products.length === 0 && (!aiMode || isVisual) && suggestions.length > 0 && <section className="lm-suggestions"><div className="lm-section-heading"><div><span className="lm-overline">Popular with shoppers</span><h2>{isVisual ? 'Popular products (not image matches)' : 'Most related finds'}</h2></div></div><div className="lm-product-grid">{suggestions.map(p => <LuminaeProductCard key={p.id} product={p} onAdd={add} onWishlist={wish} onCompare={compare}/>)}</div></section>}
      </section>
    </div>
  </main>;
}