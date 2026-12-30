import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Scale, Sparkles, ArrowRight, Trash2, Plus, SlidersHorizontal, CheckCircle2, AlertTriangle, ShoppingBag, ThumbsUp, ThumbsDown } from 'lucide-react';
import { toast } from 'sonner';
import { api, money, imageUrl, notifyCartChanged } from '../api';
import { useAuth } from '../context/AuthContext';
import './ComparePage.css';

const PRESETS = [
  { id: 'balanced', label: 'Balanced Choice', weights: { price: 0.35, quality: 0, availability: 0.25, rating: 0.4 } },
  { id: 'budget', label: 'Best Value / Low Price', weights: { price: 0.6, quality: 0, availability: 0.2, rating: 0.2 } },
  { id: 'quality', label: 'Customer Rating', weights: { price: 0.15, quality: 0, availability: 0.1, rating: 0.75 } },
  { id: 'stock', label: 'Ready Stock & Fast', weights: { price: 0.2, quality: 0, availability: 0.6, rating: 0.2 } }
];

function readStoredIds() {
  try {
    const raw = JSON.parse(localStorage.getItem('shopsense_compare') || '[]');
    if (!Array.isArray(raw)) return [];
    return [...new Set(raw.map(Number).filter(n => Number.isFinite(n) && n > 0))].slice(0, 4);
  } catch {
    return [];
  }
}

export default function ComparePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [ids, setIds] = useState(readStoredIds);
  const [singleProduct, setSingleProduct] = useState(null);
  const [sameCatSuggestions, setSameCatSuggestions] = useState([]);
  const [result, setResult] = useState(null);
  const [preset, setPreset] = useState('balanced');
  const [userPrompt, setUserPrompt] = useState('');
  const [showSliders, setShowSliders] = useState(false);
  const [priorities, setPriorities] = useState(PRESETS[0].weights);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const requestId = useRef(0);

  const syncIds = nextIds => {
    const cleaned = [...new Set(nextIds.map(Number).filter(n => Number.isFinite(n) && n > 0))].slice(0, 4);
    setIds(cleaned);
    localStorage.setItem('shopsense_compare', JSON.stringify(cleaned));
    if (cleaned.length === 0) localStorage.removeItem('shopsense_compare_category');
    return cleaned;
  };

  const runCompare = async (targetIds = ids, customWeights = priorities, customPrompt = userPrompt, customPreset = preset) => {
    const seq = ++requestId.current;
    if (targetIds.length < 2) {
      setResult(null);
      return;
    }
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await api('/ai/compare', {
        method: 'POST',
        body: JSON.stringify({
          productIds: targetIds,
          priorities: { ...customWeights, userPrompt: customPrompt.trim(), preset: customPreset }
        })
      });
      if (seq !== requestId.current) return;
      setResult(res);
      const firstCat = res?.products?.[0]?.category_slug || '';
      if (firstCat) localStorage.setItem('shopsense_compare_category', firstCat);
    } catch (e) {
      if (seq !== requestId.current) return;
      setError(e.message || 'Could not compare products.');
    } finally {
      if (seq === requestId.current) setLoading(false);
    }
  };

  useEffect(() => {
    ++requestId.current;
    setLoading(false);
    setError('');
    let active = true;
    if (ids.length >= 2) {
      setSingleProduct(null);
      runCompare(ids);
    } else if (ids.length === 1) {
      setResult(null);
      api(`/products/${ids[0]}`)
        .then(res => {
          if (!active) return;
          const prod = res?.product || null;
          setSingleProduct(prod);
          if (prod?.category_slug) localStorage.setItem('shopsense_compare_category', prod.category_slug);
        })
        .catch(() => { if (active) setSingleProduct(null); });
    } else {
      setResult(null);
      setSingleProduct(null);
    }
    return () => { active = false; ++requestId.current; };
  }, [ids.join(',')]);

  const activeCategorySlug = useMemo(() => {
    if (result?.products?.length) return result.products[0].category_slug || '';
    if (singleProduct?.category_slug) return singleProduct.category_slug;
    return '';
  }, [result, singleProduct]);

  const activeCategoryName = useMemo(() => {
    if (result?.products?.length) return result.products[0].category_name || activeCategorySlug;
    if (singleProduct?.category_name) return singleProduct.category_name;
    return 'this category';
  }, [result, singleProduct, activeCategorySlug]);

  // একই ক্যাটাগরির আরও প্রোডাক্ট সাজেশন (যাতে Compare পেজ থেকেই ২য়/৩য় প্রোডাক্ট অ্যাড করা যায়)
  useEffect(() => {
    if (!activeCategorySlug || ids.length >= 4) {
      setSameCatSuggestions([]);
      return;
    }
    api(`/products?category=${encodeURIComponent(activeCategorySlug)}&limit=8&sort=popular`)
      .then(res => {
        const list = (res?.products || []).filter(p => !ids.includes(Number(p.id))).slice(0, 4);
        setSameCatSuggestions(list);
      })
      .catch(() => setSameCatSuggestions([]));
  }, [activeCategorySlug, ids.join(',')]);

  // ভুল করে আলাদা ক্যাটাগরি (যেমন ড্রেস + ফোন) থাকলে ডিটেক্ট করবে
  const distinctCategories = useMemo(() => {
    if (!result?.products?.length) return [];
    const map = new Map();
    for (const p of result.products) {
      const slug = p.category_slug || 'other';
      if (!map.has(slug)) map.set(slug, p.category_name || slug);
    }
    return Array.from(map.entries());
  }, [result]);

  const hasMixedCategories = distinctCategories.length > 1;

  const keepOnlyCategory = slug => {
    if (!result?.products?.length) return;
    const filtered = result.products.filter(p => (p.category_slug || 'other') === slug).map(p => Number(p.id));
    syncIds(filtered);
    localStorage.setItem('shopsense_compare_category', slug);
    toast.success('Filtered to matching category items.');
  };

  const remove = id => {
    const next = syncIds(ids.filter(x => Number(x) !== Number(id)));
    toast.success('Product removed from comparison');
    if (next.length < 2) setResult(null);
  };

  const clearAll = () => {
    syncIds([]);
    setResult(null);
    setSingleProduct(null);
    setUserPrompt('');
    toast.success('Comparison list cleared');
  };

  const addFromSuggestion = p => {
    if (ids.length >= 4) {
      toast.error('You can compare up to 4 products at a time.');
      return;
    }
    syncIds([...ids, Number(p.id)]);
    toast.success(`Added ${p.title} to compare`);
  };

  const selectPreset = item => {
    setPreset(item.id);
    setPriorities(item.weights);
    setUserPrompt('');
    if (ids.length >= 2) runCompare(ids, item.weights, '', item.id);
  };

  const addToCart = async productId => {
    if (!user) {
      toast('Sign in as a Customer to add to basket');
      navigate('/auth');
      return;
    }
    try {
      await api('/cart/items', { method: 'POST', body: JSON.stringify({ productId, quantity: 1 }) });
      notifyCartChanged();
      toast.success('Added to basket');
    } catch (e) {
      toast.error(e.message);
    }
  };

  const winner = result?.winner;
  const purpose = result?.purpose;
  const displayRating = p => Number(p.review_count) > 0 && Number(p.rating) > 0 ? `${Number(p.rating).toFixed(1)} / 5 (${p.review_count})` : 'Not rated';
  const displayStock = p => p.stock == null ? 'Unknown' : Number(p.stock) > 0 ? 'In stock' : 'Out of stock';
  return (
    <main className="container page-shell lum-compare">
      <header className="lc-header">
        <div>
          <Link className="lc-back" to="/shop">Shop <ArrowRight size={12}/> Compare</Link>
          <h1>Find your <em>best fit.</em></h1>
          <p>Compare products by what matters to you.</p>
        </div>
        {ids.length > 0 && <button className="lc-quiet" type="button" onClick={clearAll}><Trash2 size={15}/> Clear all · {ids.length}</button>}
      </header>
      {ids.length === 0 && <section className="lc-empty"><Scale size={34}/><h2>No products to compare</h2><p>Choose two to four products from the shop.</p><Link className="lc-primary" to="/shop">Explore products <ArrowRight size={16}/></Link></section>}
      {ids.length === 1 && singleProduct && <section className="lc-one">
        <img src={imageUrl(singleProduct.image_url)} alt={singleProduct.title}/>
        <div><small>{singleProduct.category_name}</small><h2>{singleProduct.title}</h2><strong>{money(singleProduct.price)}</strong><p>Add one more product to start comparing.</p></div>
        <button className="lc-quiet" onClick={() => remove(singleProduct.id)}><Trash2 size={15}/> Remove</button>
        <Link className="lc-primary" to={`/shop?category=${encodeURIComponent(singleProduct.category_slug || '')}`}>Browse more <ArrowRight size={15}/></Link>
      </section>}
      {ids.length >= 2 && <>
        {hasMixedCategories && <section className="lc-notice"><AlertTriangle size={19}/><div><b>Different categories selected.</b><p>For a more useful comparison, choose similar products.</p><div className="lc-presets">{distinctCategories.map(([slug,name]) => <button key={slug} onClick={() => keepOnlyCategory(slug)}>Keep {name}</button>)}</div></div></section>}
        <section className="lc-priority">
          <div className="lc-priority-heading"><div><h2>What matters most?</h2><p>Ask in Bangla, Banglish or English.</p></div><button className="lc-quiet" type="button" aria-expanded={showSliders} onClick={() => setShowSliders(v=>!v)}><SlidersHorizontal size={16}/> Fine tune</button></div>
          <form className="lc-form" onSubmit={e=>{e.preventDefault();runCompare(ids,priorities,userPrompt,preset);}}>
            <input aria-label="Comparison purpose" maxLength={500} placeholder="e.g. gaming er jonno konta valo?" value={userPrompt} onChange={e=>setUserPrompt(e.target.value)}/>
            <button className="lc-primary" disabled={loading} type="submit"><Sparkles size={17}/>{loading ? 'Comparing…' : 'Compare with AI'} <ArrowRight size={16}/></button>
          </form>
          <div className="lc-presets">{PRESETS.map(item=><button type="button" key={item.id} className={!userPrompt.trim() && preset===item.id?'is-active':''} aria-pressed={!userPrompt.trim() && preset===item.id} onClick={()=>selectPreset(item)}>{item.label}</button>)}</div>
          {showSliders && <div className="lc-sliders"><p>These weights apply when no custom purpose is entered.</p>{Object.entries(priorities).filter(([k])=>k!=='quality').map(([k,v])=><label key={k}>{k}<span>{Math.round(v*100)}%</span><input type="range" min="0" max="1" step=".05" value={v} onChange={e=>setPriorities(old=>({...old,[k]:Number(e.target.value)}))}/></label>)}</div>}
        </section>
        {loading && <div role="status" className="lc-loading"><span className="lc-spinner"/> Comparing the available product information…</div>}
        {error && <div role="alert" className="lc-notice"><AlertTriangle size={18}/><div>{error} <button className="lc-quiet" onClick={()=>runCompare()}>Retry</button></div></div>}
        {result && <>
          <section className={`lc-verdict ${winner?'has-winner':''}`} aria-live="polite">
            <div className="lc-verdict-icon">{winner?<CheckCircle2 size={24}/>:<AlertTriangle size={23}/>}</div>
            <div><small>{result.ai_mode==='groq-purpose'?'AI comparison':result.ai_mode==='local-purpose'?'Listing-based recommendation':result.ai_mode==='weighted'?'Weighted comparison':'Comparison status'}</small>
              <h2>{winner?.title || 'No clear winner'}</h2><p>{result.explanation}</p>
              {purpose && <div className="lc-purpose">Your priority: {purpose}</div>}
              {!!result.criteria?.length && <div className="lc-criteria">{result.criteria.map((c,i)=><span key={i}>{c}</span>)}</div>}
            </div>
          </section>
          <section className="lc-products" aria-label="Compared products" style={{'--lc-count':Math.min(result.products?.length||2,4)}}>
            {result.products?.map(p=>{
              const isWinner=winner && Number(p.id)===Number(winner.id);
              const hasScore=p.comparison_score!=null && Number.isFinite(Number(p.comparison_score));
              return <article className={`lc-product ${isWinner?'is-winner':''}`} key={p.id}>
                <div className="lc-product-top"><span className={isWinner?'lc-match':'lc-category'}>{isWinner?<><CheckCircle2 size={14}/> Recommended</>:p.category_name||'Product'}</span><button type="button" className="lc-remove" onClick={()=>remove(p.id)} aria-label={`Remove ${p.title}`}><Trash2 size={16}/></button></div>
                <Link className="lc-image" to={`/product/${p.id}`}><img src={imageUrl(p.image_url)} alt={p.title}/></Link>
                <div className="lc-info"><small>{p.shop_name}</small><Link to={`/product/${p.id}`} className="lc-title" title={p.title}>{p.title}</Link><strong>{money(p.price)}</strong></div>
                {hasScore && <div className="lc-score"><span>Weighted score</span><b>{p.comparison_score}/100</b><div><i style={{width:`${Math.min(100,Math.max(0,Number(p.comparison_score)))}%`}}/></div></div>}
                <dl className="lc-facts"><div><dt>Customer rating</dt><dd>{displayRating(p)}</dd></div><div><dt>Availability</dt><dd>{displayStock(p)}</dd></div>{p.comparison_facts?.map((fact,i)=><div key={i}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}</dl>
                {purpose && !p.comparison_facts?.length && <p className="lc-missing">No purpose-specific evidence confirmed in this listing.</p>}
                {p.purpose_fit==='not_fit'&&<p className="lc-missing">Does not meet a stated requirement.</p>}
                <div className="lc-actions"><button type="button" className="lc-primary" onClick={()=>addToCart(p.id)} disabled={p.stock!=null && Number(p.stock)<=0}><ShoppingBag size={16}/> Add to basket</button><Link className="lc-quiet" to={`/product/${p.id}`}>View <ArrowRight size={15}/></Link></div>
              </article>;
            })}
          </section>
        </>}
      </>}
      {sameCatSuggestions.length>0 && ids.length<4 && <section className="lc-suggestions"><h2>Compare more from {activeCategoryName}</h2><div>{sameCatSuggestions.map(p=><article key={p.id}><img src={imageUrl(p.image_url)} alt={p.title}/><div><strong title={p.title}>{p.title}</strong><small>{money(p.price)}</small></div><button className="lc-quiet" type="button" onClick={()=>addFromSuggestion(p)} aria-label={`Add ${p.title} to comparison`}><Plus size={17}/></button></article>)}</div></section>}
    </main>
  );
}
