import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, ShoppingBag, Sparkles, Store, Star, Flame, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { api, imageUrl, notifyCartChanged } from '../api';
import { useAuth } from '../context/AuthContext';
import LuminaeProductCard from '../components/LuminaeProductCard';

const trendCards = [
  { image: '/assets/blog/blog-trends.webp', eyebrow: 'THE EVERYDAY EDIT', title: 'Cool & easy essentials', text: 'Pieces that make getting dressed feel simple.', query: 'everyday fashion' },
  { image: '/assets/blog/blog-style.webp', eyebrow: 'STYLE NOTES', title: 'A little more considered', text: 'Find the details that make a look your own.', query: 'style essentials' },
  { image: '/assets/blog/blog-fashion.webp', eyebrow: 'NEW SEASON', title: 'Fresh finds for now', text: 'New favourites from independent shops.', query: 'new fashion arrivals' }
];

const heroBanners = [
  {
    type: 'video',
    src: '/assets/banners/shoes.mp4',
    title: 'New Season Footwear',
    tag: 'FEATURED REEL',
    cta: 'Shop New Balance',
    shopMatch: ['new balance', 'new-balance', 'sneaker'],
    link: '/shop?category=accessories',
    duration: 7000
  },
  {
    type: 'image',
    src: '/assets/banners/sailor.jpg',
    title: 'Sailor Lifestyle Collection',
    tag: 'TRENDING NOW',
    cta: 'Visit Sailor Store',
    shopMatch: ['sailor'],
    link: '/shop?category=fashion-clothing',
    duration: 4200
  },
  {
    type: 'image',
    src: '/assets/banners/dorjibari.jpg',
    title: 'Dorjibari Men’s Edit',
    tag: 'NEW ARRIVAL',
    cta: 'Explore Dorjibari',
    shopMatch: ['dorjibari'],
    link: '/shop?category=fashion-clothing',
    duration: 4200
  },
  {
    type: 'image',
    src: '/assets/banners/new-balance.jpg',
    title: 'New Balance Sneakers',
    tag: 'STREETWEAR',
    cta: 'Visit New Balance',
    shopMatch: ['new balance', 'new-balance', 'sneaker'],
    link: '/shop?category=accessories',
    duration: 4200
  },
  {
    type: 'image',
    src: '/assets/banners/barca.jpg',
    title: 'Sport & Jersey Collection',
    tag: 'SPORT EDIT',
    cta: 'Shop KickOff Sports',
    shopMatch: ['kickoff', 'barca'],
    link: '/shop?category=accessories',
    duration: 4200
  },
  {
    type: 'image',
    src: '/assets/banners/gpu.jpg',
    title: 'Next-Gen Tech & Electronics',
    tag: 'TECH DEALS',
    cta: 'Shop TechZone BD',
    shopMatch: ['techzone', 'gpu'],
    link: '/shop?category=electronics',
    duration: 4200
  }
];

function getShopLogo(shop) {
  if (!shop) return '';
  if (shop.logo_url) return shop.logo_url;
  try {
    return localStorage.getItem(`shopsense_shop_logo_${String(shop.name || '').trim().toLowerCase()}`) || '';
  } catch {
    return '';
  }
}

function formatCountdown(remainingMs) {
  if (remainingMs <= 0) return { expired: true, hours: '00', minutes: '00', seconds: '00' };
  const totalSec = Math.floor(remainingMs / 1000);
  const hours = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const minutes = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const seconds = String(totalSec % 60).padStart(2, '0');
  return { expired: false, hours, minutes, seconds };
}

export default function HomePage() {
  const [products, setProducts] = useState([]);
  const [shops, setShops] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [flashCampaign, setFlashCampaign] = useState(null);
  const [flashItems, setFlashItems] = useState([]);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);
  const [heroSlide, setHeroSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [shelfPaused, setShelfPaused] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();

  const flashTrackRef = useRef(null);
  const topTrackRef = useRef(null);

  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const resolvedBanners = useMemo(() => {
    return heroBanners.map(banner => {
      if (!banner.shopMatch || !shops.length) return banner;
      const needles = Array.isArray(banner.shopMatch)
        ? banner.shopMatch.map(n => n.toLowerCase())
        : [String(banner.shopMatch).toLowerCase()];
      const matchedShop = shops.find(s => {
        const name = String(s.name || '').toLowerCase();
        const slug = String(s.slug || '').toLowerCase();
        return needles.some(needle => name.includes(needle) || slug.includes(needle));
      });
      if (!matchedShop) return banner;
      return {
        ...banner,
        link: `/shop?shop=${encodeURIComponent(matchedShop.slug)}`,
        cta: `Visit ${matchedShop.name}`
      };
    });
  }, [shops]);

  useEffect(() => {
    if (isPaused || resolvedBanners.length <= 1) return;
    const delay = resolvedBanners[heroSlide]?.duration || 4200;
    const timer = setTimeout(() => {
      setHeroSlide(prev => (prev + 1) % resolvedBanners.length);
    }, delay);
    return () => clearTimeout(timer);
  }, [heroSlide, isPaused, resolvedBanners]);

  useEffect(() => {
    let alive = true;
    Promise.all([
      api('/products?limit=48&sort=featured'),
      api('/shops').catch(() => []),
      api('/flash-sales/active').catch(() => ({ campaign: null, items: [] }))
    ])
      .then(([p, s, fs]) => {
        if (!alive) return;
        setProducts(p.products || []);
        setShops(Array.isArray(s) ? s : []);
        setFlashCampaign(fs?.campaign || null);
        setFlashItems(Array.isArray(fs?.items) ? fs.items : []);
      })
      .catch(e => toast.error(e.message))
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    let alive = true;
    if (user) api('/ai/recommendations').then(r => { if (alive) setRecommendations(r.recommendations || []); }).catch(() => {});
    else setRecommendations([]);
    return () => { alive = false; };
  }, [user]);

  const countdown = useMemo(() => {
    if (!flashCampaign?.ends_at) return null;
    const diff = new Date(flashCampaign.ends_at).getTime() - nowTick;
    return formatCountdown(diff);
  }, [flashCampaign, nowTick]);

  const activeFlashProducts = useMemo(() => {
    if (!flashCampaign || countdown?.expired || !flashItems.length) return [];
    return flashItems;
  }, [flashCampaign, countdown, flashItems]);

  const topProducts = useMemo(() => {
    if (!recommendations.length) return products;
    const seen = new Set(recommendations.map(r => Number(r.id)));
    const merged = [...recommendations, ...products.filter(p => !seen.has(Number(p.id)))];
    return merged.slice(0, 100);
  }, [recommendations, products]);

  const advanceTrack = (el, dir = 1) => {
    if (!el || el.scrollWidth <= el.clientWidth + 4) return;
    const step = Math.max(280, Math.round(el.clientWidth * 0.75));
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (dir > 0 && el.scrollLeft >= maxScroll - 8) {
      el.scrollTo({ left: 0, behavior: 'smooth' });
    } else if (dir < 0 && el.scrollLeft <= 8) {
      el.scrollTo({ left: maxScroll, behavior: 'smooth' });
    } else {
      el.scrollBy({ left: dir * step, behavior: 'smooth' });
    }
  };

  const scrollTrack = (ref, dir) => {
    advanceTrack(ref?.current, dir);
  };

  useEffect(() => {
    if (loading || shelfPaused) return undefined;
    const interval = setInterval(() => {
      if (topTrackRef.current && topProducts.length > 4) {
        advanceTrack(topTrackRef.current, 1);
      }
      if (flashTrackRef.current && activeFlashProducts.length > 4) {
        advanceTrack(flashTrackRef.current, 1);
      }
    }, 3800);
    return () => clearInterval(interval);
  }, [loading, shelfPaused, topProducts.length, activeFlashProducts.length]);

  const add = async p => {
    if (!user) { toast('Sign in to add items to your basket'); navigate('/auth'); return; }
    try { await api('/cart/items', { method: 'POST', body: JSON.stringify({ productId: p.id }) }); notifyCartChanged(); toast.success('Added to your basket'); }
    catch (e) { toast.error(e.message); }
  };

  const wish = async p => {
    if (!user) { navigate('/auth'); return; }
    try { await api('/wishlist', { method: 'POST', body: JSON.stringify({ productId: p.id }) }); toast.success('Saved to favourites'); }
    catch (e) { toast.error(e.message); }
  };

  const compare = p => {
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

  const prevSlide = () => setHeroSlide(prev => (prev + resolvedBanners.length - 1) % resolvedBanners.length);
  const nextSlide = () => setHeroSlide(prev => (prev + 1) % resolvedBanners.length);

  return (
    <main className="lm-home">
      <style>{`
        .lm-carousel-wrap {
          position: relative;
          width: 100%;
          height: clamp(250px, 34vw, 440px);
          overflow: hidden;
          background: #0f172a;
        }
        .lm-carousel-track {
          display: flex;
          height: 100%;
          transition: transform 0.72s cubic-bezier(0.22, 1, 0.36, 1);
          will-change: transform;
        }
        .lm-carousel-slide {
          min-width: 100%;
          height: 100%;
          position: relative;
          overflow: hidden;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .lm-carousel-bg-blur {
          position: absolute;
          inset: -20px;
          width: calc(100% + 40px);
          height: calc(100% + 40px);
          object-fit: cover;
          filter: blur(22px) brightness(0.75);
          transform: scale(1.06);
          pointer-events: none;
        }
        .lm-carousel-media {
          position: relative;
          z-index: 1;
          width: 100%;
          height: 100%;
          object-fit: contain;
          object-position: center;
          display: block;
        }
        .lm-carousel-video {
          position: relative;
          z-index: 1;
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }
        .lm-carousel-cta-pill {
          position: absolute;
          right: 22px;
          bottom: 52px;
          z-index: 3;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 8px 15px;
          border-radius: 999px;
          background: rgba(15, 23, 42, 0.78);
          border: 1px solid rgba(255, 255, 255, 0.28);
          backdrop-filter: blur(6px);
          color: #ffffff;
          font-size: 12.5px;
          font-weight: 600;
          text-decoration: none;
          transition: all 0.2s ease;
        }
        .lm-carousel-cta-pill:hover {
          background: #2563eb;
          border-color: #2563eb;
          transform: translateY(-2px);
        }
        .lm-carousel-arrow {
          position: absolute;
          top: 50%;
          transform: translateY(-50%);
          z-index: 3;
          width: 38px;
          height: 38px;
          border-radius: 50%;
          border: 1px solid rgba(255, 255, 255, 0.35);
          background: rgba(15, 23, 42, 0.45);
          backdrop-filter: blur(6px);
          color: #ffffff;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .lm-carousel-arrow:hover {
          background: rgba(15, 23, 42, 0.85);
          transform: translateY(-50%) scale(1.06);
        }
        .lm-carousel-arrow.prev { left: 12px; }
        .lm-carousel-arrow.next { right: 12px; }
        .lm-carousel-dots {
          position: absolute;
          bottom: 14px;
          left: 50%;
          transform: translateX(-50%);
          z-index: 3;
          display: flex;
          align-items: center;
          gap: 7px;
          padding: 5px 11px;
          border-radius: 999px;
          background: rgba(15, 23, 42, 0.45);
          backdrop-filter: blur(6px);
        }
        .lm-carousel-dot {
          width: 7px;
          height: 7px;
          border-radius: 999px;
          border: none;
          padding: 0;
          background: rgba(255, 255, 255, 0.45);
          cursor: pointer;
          transition: all 0.28s ease;
        }
        .lm-carousel-dot.active {
          width: 22px;
          background: #ffffff;
        }
        .lm-carousel-counter {
          position: absolute;
          right: 22px;
          bottom: 14px;
          z-index: 3;
          padding: 4px 10px;
          border-radius: 999px;
          background: rgba(15, 23, 42, 0.55);
          backdrop-filter: blur(6px);
          color: #ffffff;
          font-size: 11.5px;
          font-weight: 600;
        }
        .lm-flash-timer-bar {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          background: #0f172a;
          color: #fff;
          padding: 7px 14px;
          border-radius: 999px;
          font-size: 12.5px;
          font-weight: 700;
        }
        .lm-flash-timer-digits {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-variant-numeric: tabular-nums;
        }
        .lm-flash-timer-digits span {
          background: #ef4444;
          color: #fff;
          padding: 2px 6px;
          border-radius: 6px;
          font-size: 12px;
        }

        /* Side-by-side auto-transition slideshow shelf for Flash Sales & Top 100 */
        .lm-shelf-shell {
          position: relative;
        }
        .lm-shelf-track {
          display: grid;
          grid-auto-flow: column;
          grid-auto-columns: calc((100% - 48px) / 4);
          gap: 16px;
          overflow-x: auto;
          scroll-behavior: smooth;
          scrollbar-width: none;
          padding: 4px 2px 10px;
        }
        .lm-shelf-track::-webkit-scrollbar {
          display: none;
        }
        .lm-shelf-track > * {
          min-width: 0;
          transition: transform 0.28s ease;
        }
        .lm-shelf-nav {
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }
        .lm-shelf-btn {
          width: 34px;
          height: 34px;
          border-radius: 50%;
          border: 1px solid #cbd5e1;
          background: #ffffff;
          color: #0f172a;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.18s ease;
        }
        .lm-shelf-btn:hover {
          background: #2563eb;
          border-color: #2563eb;
          color: #ffffff;
          transform: translateY(-1px);
        }
      `}</style>

      <section
        className="lm-carousel-wrap"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        aria-label="Featured promotions"
      >
        <div
          className="lm-carousel-track"
          style={{ transform: `translateX(-${heroSlide * 100}%)` }}
        >
          {resolvedBanners.map((item, idx) => (
            <div
              className="lm-carousel-slide"
              key={idx}
              onClick={() => navigate(item.link)}
            >
              {item.type === 'video' ? (
                <video
                  className="lm-carousel-video"
                  src={item.src}
                  autoPlay
                  muted
                  loop
                  playsInline
                />
              ) : (
                <>
                  <img className="lm-carousel-bg-blur" src={item.src} alt="" aria-hidden="true" />
                  <img className="lm-carousel-media" src={item.src} alt={item.title} />
                </>
              )}
              <Link
                to={item.link}
                className="lm-carousel-cta-pill"
                onClick={e => e.stopPropagation()}
              >
                <ShoppingBag size={14} /> {item.cta} <ArrowUpRight size={14} />
              </Link>
            </div>
          ))}
        </div>

        <button className="lm-carousel-arrow prev" onClick={prevSlide} aria-label="Previous banner">
          <ChevronLeft size={19} />
        </button>
        <button className="lm-carousel-arrow next" onClick={nextSlide} aria-label="Next banner">
          <ChevronRight size={19} />
        </button>

        <div className="lm-carousel-dots" role="tablist" aria-label="Banner slides">
          {resolvedBanners.map((item, idx) => (
            <button
              key={idx}
              className={`lm-carousel-dot ${heroSlide === idx ? 'active' : ''}`}
              onClick={() => setHeroSlide(idx)}
              aria-label={`Go to ${item.title}`}
            />
          ))}
        </div>

        <div className="lm-carousel-counter">
          {String(heroSlide + 1).padStart(2, '0')} / {String(resolvedBanners.length).padStart(2, '0')}
        </div>
      </section>

      {!loading && activeFlashProducts.length > 0 && countdown && !countdown.expired && (
        <section
          className="lm-section lm-flash-section lm-page-width"
          onMouseEnter={() => setShelfPaused(true)}
          onMouseLeave={() => setShelfPaused(false)}
        >
          <div className="lm-section-heading" style={{ flexWrap: 'wrap', gap: 12 }}>
            <div>
              <span className="lm-overline" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Flame size={14} style={{ color: '#ef4444' }} /> {flashCampaign?.title || 'Limited Time Flash Sale'}
              </span>
              <h2>Flash Sales</h2>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div className="lm-flash-timer-bar" aria-live="polite">
                <Clock size={14} style={{ color: '#fca5a5' }} />
                <span>Ends in:</span>
                <div className="lm-flash-timer-digits">
                  <span>{countdown.hours}h</span>:<span>{countdown.minutes}m</span>:<span>{countdown.seconds}s</span>
                </div>
              </div>
              {activeFlashProducts.length > 4 && (
                <div className="lm-shelf-nav">
                  <button type="button" className="lm-shelf-btn" onClick={() => scrollTrack(flashTrackRef, -1)} aria-label="Previous flash items">
                    <ChevronLeft size={16} />
                  </button>
                  <button type="button" className="lm-shelf-btn" onClick={() => scrollTrack(flashTrackRef, 1)} aria-label="Next flash items">
                    <ChevronRight size={16} />
                  </button>
                </div>
              )}
              <Link to="/shop?sort=popular">View all <ArrowUpRight size={14} /></Link>
            </div>
          </div>

          <div ref={flashTrackRef} className="lm-shelf-track">
            {activeFlashProducts.map((p, i) => {
              const discountPct = p.compare_at_price > p.price
                ? Math.round(((p.compare_at_price - p.price) / p.compare_at_price) * 100)
                : 0;
              const remainingStock = Math.max(0, Number(p.flash_stock || 0) - Number(p.sold_count || 0));
              return (
                <article className="lm-flash-card" key={p.flash_item_id || p.id}>
                  <div className="lm-flash-top">
                    <span>{discountPct > 0 ? `-${discountPct}% FLASH` : 'Flash Deal'}</span>
                    <b>{String(i + 1).padStart(2, '0')}</b>
                  </div>
                  <Link to={`/product/${p.id}`} className="lm-flash-photo">
                    <img src={imageUrl(p.image_url)} alt={p.title} />
                  </Link>
                  <Link to={`/product/${p.id}`} className="lm-flash-name">{p.title}</Link>
                  <div style={{ fontSize: 11.5, color: '#ea580c', fontWeight: 700, marginBottom: 4 }}>
                    {remainingStock} left in flash stock
                  </div>
                  <div className="lm-flash-price">
                    <strong>{`৳${Number(p.price).toLocaleString('en-BD')}`}</strong>
                    {p.compare_at_price > p.price && <del>{`৳${Number(p.compare_at_price).toLocaleString('en-BD')}`}</del>}
                  </div>
                  <button onClick={() => add(p)}>Add to basket <ArrowUpRight size={13} /></button>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {shops.length > 0 && (
        <section className="lm-section lm-page-width">
          <div className="lm-section-heading">
            <div>
              <span className="lm-overline">Trusted sellers on Luminae</span>
              <h2>Official & Verified Stores</h2>
            </div>
            <Link to="/shop">Browse all <ArrowUpRight size={14}/></Link>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '16px' }}>
            {shops.map(s => {
              const logo = getShopLogo(s);
              return (
                <Link
                  key={s.id}
                  to={`/shop?shop=${encodeURIComponent(s.slug)}`}
                  style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '18px 20px', borderRadius: '14px', border: '1px solid #e2e8f0', background: '#ffffff', textDecoration: 'none', color: '#0f172a', transition: 'all 0.2s ease', boxShadow: '0 4px 12px rgba(15, 23, 42, 0.04)' }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                      {logo ? (
                        <img
                          src={imageUrl(logo)}
                          alt={s.name}
                          style={{ width: '56px', height: '56px', borderRadius: '12px', objectFit: 'cover', border: '1px solid #e2e8f0', background: '#f8fafc' }}
                        />
                      ) : (
                        <span style={{ width: '56px', height: '56px', borderRadius: '12px', background: '#eff6ff', color: '#2563eb', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                          <Store size={24}/>
                        </span>
                      )}
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12.5px', fontWeight: 600, color: '#475569', background: '#f8fafc', padding: '4px 8px', borderRadius: '999px' }}>
                        <Star size={13} fill="#facc15" color="#facc15"/>
                        {Number(s.rating) > 0 ? Number(s.rating).toFixed(1) : 'New'} ({s.review_count || 0})
                      </span>
                    </div>
                    <h3 style={{ margin: '0 0 4px', fontSize: '17px', fontWeight: 700 }}>{s.name}</h3>
                    <p style={{ margin: 0, fontSize: '13px', color: '#64748b', lineHeight: 1.45, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {s.description || 'Verified independent seller offering curated products.'}
                    </p>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '14px', paddingTop: '12px', borderTop: '1px solid #f1f5f9', fontSize: '12.5px', fontWeight: 600, color: '#2563eb' }}>
                    <span>{s.product_count} {Number(s.product_count) === 1 ? 'Product' : 'Products'}</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>Visit store <ArrowUpRight size={14}/></span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section className="lm-section lm-page-width">
        <div className="lm-section-heading"><div><span className="lm-overline">Made to be worn your way</span><h2>Trending must-haves</h2></div><Link to="/shop">View all <ArrowUpRight size={14}/></Link></div>
        <div className="lm-trend-grid">{trendCards.map(card=><button className="lm-trend-card" key={card.title} onClick={() => navigate(`/search?q=${encodeURIComponent(card.query)}`)}><img src={card.image} alt=""/><span className="lm-trend-shade"/><span className="lm-trend-copy"><small>{card.eyebrow}</small><strong>{card.title}</strong><em>{card.text}</em><b>Explore the edit <ArrowUpRight size={14}/></b></span></button>)}</div>
      </section>

      <section
        className="lm-section lm-top-section"
        onMouseEnter={() => setShelfPaused(true)}
        onMouseLeave={() => setShelfPaused(false)}
      >
        <div className="lm-page-width">
          <div className="lm-section-heading">
            <div><span className="lm-overline">Customer favourites</span><h2>Top 100</h2></div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              {topProducts.length > 4 && (
                <div className="lm-shelf-nav">
                  <button type="button" className="lm-shelf-btn" onClick={() => scrollTrack(topTrackRef, -1)} aria-label="Slide left">
                    <ChevronLeft size={16} />
                  </button>
                  <button type="button" className="lm-shelf-btn" onClick={() => scrollTrack(topTrackRef, 1)} aria-label="Slide right">
                    <ChevronRight size={16} />
                  </button>
                </div>
              )}
              <Link to="/shop?sort=popular">View all <ArrowUpRight size={14}/></Link>
            </div>
          </div>

          {loading ? (
            <div className="lm-loading">Curating the collection…</div>
          ) : (
            <div ref={topTrackRef} className="lm-shelf-track">
              {topProducts.map(p => (
                <LuminaeProductCard key={p.id} product={p} onAdd={add} onWishlist={wish} onCompare={compare} />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="lm-page-width lm-promo-grid">
        <Link to="/shop?category=fashion-clothing" className="lm-promo-tile lm-promo-red"><div><span>THE LUMINAE EDIT</span><h3>Never-ending<br/>summer</h3><p>Throwback shirts & easy all-day dressing</p><b>Explore all category <ArrowUpRight size={14}/></b></div><img src="/assets/products/green-dress.webp" alt="Summer fashion"/></Link>
        <Link to="/shop?category=electronics" className="lm-promo-tile lm-promo-teal"><div><span>TECH THAT FITS YOUR DAY</span><h3>The most loved<br/>everyday tech</h3><p>Little upgrades, better everyday moments</p><b>Explore all category <ArrowUpRight size={14}/></b></div><img src="/assets/products/iphone.webp" alt="Smartphone"/></Link>
      </section>

      <section className="lm-magsafe"><div className="lm-page-width"><div><span className="lm-overline">A smarter everyday</span><h2>MAGSAFE</h2><p>Snap on a magnetic case, wallet, or both.<br/>Make your everyday tech work a little better.</p><Link to="/shop?category=electronics">Explore accessories <ArrowUpRight size={14}/></Link></div><img src="/assets/products/phone-angle.webp" alt="Smartphone accessories"/><img className="lm-magsafe-back" src="/assets/products/phone-back.webp" alt="Phone back"/><button onClick={() => navigate('/shop?category=electronics')} aria-label="Explore electronics"><ChevronRight/></button></div></section>

      <section className="lm-page-width lm-promo-grid lm-promo-grid-bottom">
        <Link to="/shop?category=fashion-clothing" className="lm-promo-tile lm-promo-pink"><div><span>STYLE WITH A TWIST</span><h3>The pink edit</h3><p>Let’s play dress up.</p><b>Explore all category <ArrowUpRight size={14}/></b></div><img src="/assets/products/pink-dress.webp" alt="Pink dress"/></Link>
        <Link to="/shop?sort=popular" className="lm-promo-tile lm-promo-blue"><div><span>COMMUNITY FAVOURITES</span><h3>Best sellers<br/>everyone loves</h3><p>Find the pieces shoppers return to.</p><b>Explore all category <ArrowUpRight size={14}/></b></div><img src="/assets/products/printed-dress.webp" alt="Popular fashion"/></Link>
      </section>

      <section className="lm-ai-strip"><div className="lm-page-width"><div className="lm-ai-strip-icon"><Sparkles/></div><div><span className="lm-overline">Meet your shopping co-pilot</span><h2>Less scrolling. More certainty.</h2><p>Search in your own words, compare what matters and understand why a product fits.</p></div><Link to="/shop?ai=1">Try AI shopping <ArrowRight size={16}/></Link></div></section>
    </main>
  );
}