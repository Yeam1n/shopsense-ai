import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Search, Heart, ShoppingBag, UserRound, Menu, X, LogOut, Scale, ChevronDown, Instagram, Facebook, Send, ListFilter, Sparkles, ArrowUpRight, Mic, MicOff, Camera, UploadCloud, Loader2, Store, ShieldCheck, ExternalLink, LayoutDashboard } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

const categoryTabs = [
  {
    label: 'Woman',
    slug: 'fashion-clothing',
    image: '/assets/mega/mega-woman.jfif',
    fallbackImage: '/assets/products/summer-dress.webp',
    subtitle: 'Curated styles for every day',
    cta: 'Explore Woman edit',
    groups: [['CLOTHES', "Women’s clothing", 'Dresses', 'Tops & shirts', 'Outerwear', 'Denim', 'Knitwear'], ['SHOES & BAGS', 'Casual shoes', 'Boots', 'Sandals', 'Handbags', 'Wallets'], ['LUXURY & DESIGNER', 'New season', 'Occasion wear', 'Accessories']]
  },
  {
    label: 'Male',
    slug: 'fashion-clothing',
    image: '/assets/mega/mega-male.jfif',
    fallbackImage: '/assets/products/striped-dress.webp',
    subtitle: 'Sharp essentials & streetwear',
    cta: 'Explore Male edit',
    groups: [['CLOTHES', "Men’s clothing", 'Shirts', 'T-shirts', 'Jeans', 'Outerwear'], ['SHOES & ACCESSORIES', 'Sneakers', 'Formal shoes', 'Watches', 'Bags']]
  },
  {
    label: 'Shoes',
    slug: 'shoes-footwear',
    image: '/assets/mega/mega-shoes.jfif',
    fallbackImage: '/assets/banners/new-balance.jpg',
    subtitle: 'Sneakers, runners & daily comfort',
    cta: 'Shop all shoes',
    groups: [['FOOTWEAR', 'Sneakers', 'Running shoes', 'Formal shoes', 'Sandals', 'Boots'], ['POPULAR BRANDS', 'New Balance', 'Everyday comfort', 'Streetwear']]
  },
  {
    label: 'Sport & Outdoor',
    slug: 'sports-outdoor',
    image: '/assets/mega/mega-sports.jpg',
    fallbackImage: '/assets/banners/barca.jpg',
    subtitle: 'Jerseys, activewear & outdoor gear',
    cta: 'Explore sports & gear',
    groups: [['SPORT', 'Jerseys', 'Activewear', 'Team sports', 'Fitness equipment'], ['OUTDOOR', 'Travel gear', 'Outdoor recreation']]
  },
  {
    label: 'Electronic',
    slug: 'electronics',
    image: '/assets/mega/mega-electronics.jfif',
    fallbackImage: '/assets/products/iphone.webp',
    subtitle: 'Phones, cameras & smart devices',
    cta: 'Browse electronics',
    groups: [['ELECTRONICS', 'Phones', 'Cameras', 'Headphones', 'Smart watches'], ['ACCESSORIES', 'Chargers', 'Cases', 'Creator gear']]
  },
  {
    label: 'Computers & Gaming',
    slug: 'computers-gaming',
    image: '/assets/mega/mega-gaming.jpg',
    fallbackImage: '/assets/banners/gpu.jpg',
    subtitle: 'Laptops, GPUs & pro setups',
    cta: 'Explore PC & gaming',
    groups: [['PC & GAMING', 'Gaming Laptops', 'Graphics Cards (GPU)', 'Monitors', 'Keyboards & Mice']]
  },
  {
    label: 'Bags & Watches',
    slug: 'bags-luggage',
    image: '/assets/mega/mega-bags.jfif',
    fallbackImage: '/assets/products/camera.webp',
    subtitle: 'Everyday bags & timeless timepieces',
    cta: 'Shop bags & watches',
    groups: [['BAGS', 'Backpacks', 'Handbags', 'Crossbody', 'Wallets'], ['WATCHES', 'Analog watches', 'Smartwatches', 'Jewelry']]
  },
  {
    label: 'Cosmetics',
    slug: 'beauty-care',
    image: '/assets/mega/mega-cosmetics.jfif',
    fallbackImage: '/assets/products/green-dress.webp',
    subtitle: 'Skincare, beauty & daily self-care',
    cta: 'Explore beauty & care',
    groups: [['BEAUTY', 'Skincare', 'Makeup', 'Hair care'], ['CARE', 'Fragrance', 'Bath & body', 'Men’s grooming']]
  },
  {
    label: 'Home & Living',
    slug: 'home-living',
    image: '/assets/mega/mega-home.jfif',
    fallbackImage: '/assets/products/printed-dress.webp',
    subtitle: 'Warm textiles & modern living pieces',
    cta: 'Shop home & living',
    groups: [['HOME TEXTILE', 'Bedding', 'Pillows', 'Curtains', 'Towels'], ['HOME & LIVING', 'Decor', 'Lighting', 'Kitchen', 'Storage']]
  },
  {
    label: 'Baby & Kids',
    slug: 'baby-kids',
    image: '/assets/mega/mega-kids.jpg',
    fallbackImage: '/assets/products/floral-dress.webp',
    subtitle: 'Soft wear & playful essentials',
    cta: 'Explore baby & kids',
    groups: [['BABY & KIDS', 'Baby clothing', 'Kids clothing', 'Shoes', 'Toys'], ['FOR PARENTS', 'Maternity', 'Baby care']]
  },
  {
    label: 'Super market',
    slug: 'groceries-daily',
    image: '/assets/mega/mega-grocery.jpg',
    fallbackImage: '/assets/products/printed-dress.webp',
    subtitle: 'Pantry staples & daily essentials',
    cta: 'Shop supermarket',
    groups: [['GROCERY', 'Food cupboard', 'Snacks', 'Drinks'], ['EVERYDAY', 'Household', 'Cleaning', 'Personal care']]
  },
  {
    label: 'Best seller',
    slug: '',
    image: '/assets/mega/mega-bestseller.jpg',
    fallbackImage: '/assets/products/blue-dress.webp',
    subtitle: 'Top picks across Luminae stores',
    cta: 'View best sellers',
    groups: [['POPULAR NOW', 'Top rated', 'Trending products', 'New arrivals']]
  }
];

const aiTeaserPrompts = [
  { text: '১ লাখ ৬০ হাজার টাকার মধ্যে ভালো ল্যাপটপ দেখাও', tag: 'Bangla Voice + Budget' },
  { text: 'I need a good camera phone within 30000 BDT', tag: 'Budget + Feature AI' },
  { text: 'Show me black formal shoes under 2500 taka', tag: 'Color + Price Filter' },
  { text: 'আমার বাজেট ১২৬০ টাকা, ভালো jersey দেখাও', tag: 'Bangla + English AI' }
];

const AI_DISCOVERY_STYLES = `
.lm-discovery-overlay{
  position:fixed; inset:0; z-index:999999; display:grid; place-items:center;
  padding:24px; overflow-y:auto; background:rgba(21,27,35,.58); backdrop-filter:blur(5px);
  animation:lmDiscoveryFade .2s ease-out both;
}
.lm-discovery, .lm-discovery *{box-sizing:border-box}
.lm-discovery{
  --sd-ink:#252525; --sd-muted:#686b70; --sd-line:#e2e2df; --sd-blue:#426edb;
  width:min(100%, 820px); max-height:calc(100dvh - 48px); overflow-y:auto;
  background:#fff; color:var(--sd-ink); border:1px solid rgba(255,255,255,.5);
  border-radius:16px; box-shadow:0 26px 80px rgba(18,22,28,.28);
  font:14px/1.45 'DM Sans',Arial,sans-serif; animation:lmDiscoveryEnter .32s cubic-bezier(.2,.8,.2,1) both;
}
.lm-discovery:focus{outline:none}
.lm-discovery button,.lm-discovery input,.lm-discovery textarea{font:inherit}
.lm-discovery button{cursor:pointer; -webkit-tap-highlight-color:transparent}
.lm-discovery button:focus-visible,.lm-discovery input:focus-visible,.lm-discovery textarea:focus-visible,.lm-discovery-upload:focus-within {outline:2px solid var(--sd-blue);outline-offset:3px}
.lm-discovery button:disabled{cursor:not-allowed}
.lm-discovery-head{padding:30px 34px 0; position:relative}
.lm-discovery-brand{font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:.19em; color:var(--sd-muted); margin:0 0 11px}
.lm-discovery h2{font-family:'Manrope','DM Sans',sans-serif; font-weight:700; font-size:clamp(27px,4vw,36px); letter-spacing:-.045em; line-height:1.12; margin:0; padding-right:38px}
.lm-discovery h2 em{font-family:Georgia,serif; font-weight:400; color:var(--sd-blue)}
.lm-discovery-sub{margin:8px 0 24px; color:var(--sd-muted); font-size:13px}
.lm-discovery-close{position:absolute; right:26px; top:25px; border:1px solid var(--sd-line); width:36px; height:36px; display:grid; place-items:center; background:#fff; color:#4b4e53; border-radius:50%; transition:background .18s,transform .18s}
.lm-discovery-close:hover{background:#f2f3f4;transform:rotate(8deg)}
.lm-discovery-tabs{display:flex; position:relative; gap:24px; border-bottom:1px solid var(--sd-line)}
.lm-discovery-tab{display:flex; align-items:center; justify-content:center; gap:8px; padding:0 2px 15px; background:none; border:0; color:var(--sd-muted); font-weight:600; font-size:13px; flex:1; transition:color .2s}
.lm-discovery-tab[aria-pressed="true"]{color:var(--sd-ink);font-weight:700}
.lm-discovery-tab:hover{color:var(--sd-blue)}
.lm-discovery-tab:disabled{opacity:.5}
.lm-discovery-indicator{position:absolute; height:2px; bottom:-1px; width:calc((100% - 24px)/2); background:var(--sd-blue); left:0; transition:transform .28s cubic-bezier(.22,.8,.24,1)}
.lm-discovery-tabs[data-mode="image"] .lm-discovery-indicator{transform:translateX(calc(100% + 24px))}
.lm-discovery-body{display:grid; grid-template-columns:minmax(0,1.55fr) minmax(0,1fr); gap:0; padding:28px 34px 32px; animation:lmDiscoveryPanel .25s cubic-bezier(.2,.8,.2,1) both}
.lm-discovery-main{min-width:0; padding-right:28px}
.lm-discovery-aside{min-width:0; border-left:1px solid var(--sd-line); padding-left:25px; display:flex; flex-direction:column}
.lm-discovery-label{display:block;font-weight:700;margin:0 0 9px; font-size:13px;color:var(--sd-ink)}
.lm-discovery-input-wrap{background:#fafaf9;border:1px solid #dedfdf;border-radius:9px;transition:box-shadow .18s,border-color .18s}
.lm-discovery-input-wrap:focus-within{border-color:var(--sd-blue);box-shadow:0 0 0 3px rgba(66,110,219,.09)}
.lm-discovery-input-wrap[data-listening="true"]{border-color:#bf4848;box-shadow:0 0 0 3px rgba(191,72,72,.08)}
.lm-discovery textarea{display:block;width:100%;background:transparent;border:0;outline:none!important;box-shadow:none;resize:vertical;min-height:98px;max-height:180px;padding:14px 14px 10px;line-height:1.55;color:var(--sd-ink);font-size:15px}
.lm-discovery textarea::placeholder,.lm-discovery-note::placeholder{color:#84878b;opacity:1}
.lm-discovery-compose-tools{display:flex;align-items:center;justify-content:space-between;gap:8px; padding:8px 10px 10px; border-top:1px solid #ececea}
.lm-discovery-mic{display:inline-flex;align-items:center;gap:6px;border:0;background:transparent;color:var(--sd-ink);font-size:12px;font-weight:600;padding:7px 5px;border-radius:5px;white-space:nowrap}
.lm-discovery-mic:hover{color:var(--sd-blue)}
.lm-discovery-mic.is-listening{color:#b83a3a}
.lm-discovery-wave{display:inline-flex;align-items:center;gap:2px;height:18px;margin-left:3px}
.lm-discovery-wave i{display:block;background:currentColor;width:2px;height:13px;border-radius:3px;animation:lmDiscoveryWave .9s ease-in-out infinite alternate}
.lm-discovery-wave i:nth-child(2){animation-delay:-.6s}.lm-discovery-wave i:nth-child(3){animation-delay:-.3s}.lm-discovery-wave i:nth-child(4){animation-delay:-.5s}
.lm-discovery-langs{display:flex;gap:2px;align-items:center;background:#ececea;border-radius:6px;padding:3px;flex-shrink:0}
.lm-discovery-langs button{border:0;background:transparent;color:#666;font-size:11px;padding:4px 8px;line-height:1.4;border-radius:4px;font-weight:600}
.lm-discovery-langs button[aria-pressed="true"]{background:#fff;color:var(--sd-ink);box-shadow:0 1px 2px #0001}
.lm-discovery-langs button:disabled{opacity:.5}
.lm-discovery-status{min-height:20px;margin:6px 0 15px;color:var(--sd-muted);font-size:11px}
.lm-discovery-status.is-listening{color:#b83a3a;font-weight:600}
.lm-discovery-submit{width:100%;min-height:45px;border:0;border-radius:7px;display:flex;justify-content:space-between;align-items:center;padding:11px 15px;color:#fff;background:var(--sd-ink);font-weight:650;font-size:13px;transition:background .2s,transform .2s}
.lm-discovery-submit:not(:disabled):hover{background:#353f52;transform:translateY(-1px)}
.lm-discovery-submit:disabled{background:#e5e5e3;color:#777a7d}
.lm-discovery-submit svg{flex-shrink:0}
.lm-discovery-aside h3{font-size:13px;font-weight:700;margin:0 0 7px;color:var(--sd-ink)}
.lm-discovery-example{display:flex;align-items:center;justify-content:space-between;text-align:left;gap:8px;width:100%;padding:10px 1px;min-height:49px;background:transparent;color:#4b4e52;border:0;border-bottom:1px solid #ececea;font-size:12px;line-height:1.45;transition:color .18s}
.lm-discovery-example:last-child{border-bottom:0}
.lm-discovery-example svg{flex-shrink:0;color:var(--sd-blue);transition:transform .18s}
.lm-discovery-example:hover{color:var(--sd-blue)}
.lm-discovery-example:hover svg{transform:translate(2px,-2px)}
.lm-discovery-upload{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:8px;min-height:183px;padding:18px 12px;border:1px dashed #aeb8ca;background:#f8f9fb;border-radius:9px;cursor:pointer;color:var(--sd-ink);transition:background .2s,border-color .2s;overflow:hidden}
.lm-discovery-upload:hover,.lm-discovery-upload.is-dragging{background:#eef3ff;border-color:var(--sd-blue)}
.lm-discovery-upload[data-busy="true"]{cursor:wait}
.lm-discovery-upload-icon{width:42px;height:42px;display:grid;place-items:center;border:1px solid #dee3ec;background:#fff;color:var(--sd-blue);border-radius:50%}
.lm-discovery-upload strong{font-weight:700;font-size:14px}
.lm-discovery-upload small{color:var(--sd-muted);font-size:11px}
.lm-discovery-upload b{color:var(--sd-blue);font-weight:650;text-decoration:underline;text-underline-offset:2px}
.lm-discovery-upload img{height:126px;max-width:100%;object-fit:contain;border-radius:5px}
.lm-discovery-file{position:absolute;width:1px;height:1px;opacity:0;overflow:hidden}
.lm-discovery-note-wrap{margin:15px 0}
.lm-discovery-note-wrap small{color:var(--sd-muted);font-weight:400;margin-left:4px}
.lm-discovery-note{display:block;width:100%;border:1px solid #dedfdf;background:#fff;border-radius:7px;padding:11px 12px;color:var(--sd-ink);font-size:13px!important}
.lm-discovery-image-actions{display:flex;gap:8px}
.lm-discovery-remove{border:1px solid var(--sd-line);border-radius:7px;background:#fff;color:#555;min-width:72px;padding:8px 10px;font-size:12px;font-weight:600}
.lm-discovery-remove:hover{border-color:#8b8b8b}
.lm-discovery-example-photo{position:relative;display:block;overflow:hidden;background:#f0efed;aspect-ratio:4/3;border-radius:7px;margin:6px 0 11px}
.lm-discovery-example-photo img{display:block;width:100%;height:100%;object-fit:cover}
.lm-discovery-photo-frame{position:absolute;inset:18%;background:linear-gradient(#fff,#fff) top left/18px 2px,linear-gradient(#fff,#fff) top left/2px 18px,linear-gradient(#fff,#fff) top right/18px 2px,linear-gradient(#fff,#fff) top right/2px 18px,linear-gradient(#fff,#fff) bottom left/18px 2px,linear-gradient(#fff,#fff) bottom left/2px 18px,linear-gradient(#fff,#fff) bottom right/18px 2px,linear-gradient(#fff,#fff) bottom right/2px 18px;background-repeat:no-repeat;filter:drop-shadow(0 1px 2px #0008);pointer-events:none}
.lm-discovery-aside p{font-size:12px;color:var(--sd-muted);line-height:1.55;margin:0}
.lm-discovery-spinner{animation:lmDiscoverySpin .9s linear infinite}
@keyframes lmDiscoveryFade{from{opacity:0}to{opacity:1}}
@keyframes lmDiscoveryEnter{from{opacity:0;transform:translateY(14px) scale(.985)}to{opacity:1;transform:translateY(0) scale(1)}}
@keyframes lmDiscoveryPanel{from{opacity:.25;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}
@keyframes lmDiscoveryWave{from{transform:scaleY(.35)}to{transform:scaleY(1)}}
@keyframes lmDiscoverySpin{to{transform:rotate(360deg)}}
@media(max-width:640px){
  .lm-discovery-overlay{padding:12px;place-items:center}
  .lm-discovery{max-height:calc(100dvh - 24px);border-radius:12px}
  .lm-discovery-head{padding:23px 20px 0}.lm-discovery-close{top:17px;right:16px}
  .lm-discovery-sub{font-size:12px;margin-bottom:19px}.lm-discovery-tabs{gap:12px}.lm-discovery-tab{font-size:12px;gap:6px;padding-bottom:12px}.lm-discovery-indicator{width:calc((100% - 12px)/2)}.lm-discovery-tabs[data-mode="image"] .lm-discovery-indicator{transform:translateX(calc(100% + 12px))}
  .lm-discovery-body{grid-template-columns:1fr;padding:20px;gap:22px}.lm-discovery-main{padding:0}.lm-discovery-aside{border-left:0;border-top:1px solid var(--sd-line);padding:17px 0 0}.lm-discovery-example{min-height:42px;padding:9px 0}.lm-discovery-example-photo{max-width:200px}.lm-discovery-aside:has(.lm-discovery-example-photo){display:none}
  .lm-discovery-upload{min-height:156px}.lm-discovery textarea{min-height:84px}.lm-discovery-status{margin-bottom:10px}
}
@media(prefers-reduced-motion:reduce){.lm-discovery-overlay,.lm-discovery,.lm-discovery-body,.lm-discovery-wave i,.lm-discovery-spinner{animation-duration:.01ms!important;animation-iteration-count:1!important}.lm-discovery *{transition:none!important}}
`;

function compressImageToJpeg(file, maxSize = 768) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('Could not decode image. Try JPG or PNG.'));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

export default function Navbar({ compact = false }) {
  const { user, logout } = useAuth();
  const [query, setQuery] = useState('');
  const [searchCategory, setSearchCategory] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState('');
  const [mobileCategory, setMobileCategory] = useState('');
  const [cartCount, setCartCount] = useState(0);
  const [teaserIdx, setTeaserIdx] = useState(0);
  const [sellerShopSlug, setSellerShopSlug] = useState('');

  // AI Modal states
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiTab, setAiTab] = useState('text');
  const [aiPrompt, setAiPrompt] = useState('');
  const aiDialogRef = useRef(null);

  // Voice Search states
  const [voiceLang, setVoiceLang] = useState('bn-BD');
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);
  const voiceTranscriptRef = useRef('');

  // Visual Search states
  const [visualPreview, setVisualPreview] = useState('');
  const [visualNote, setVisualNote] = useState('');
  const [visualBusy, setVisualBusy] = useState(false);
  const [visualDragging, setVisualDragging] = useState(false);
  const [visualReading, setVisualReading] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();

  const isSeller = user?.role === 'seller';
  const isAdmin = user?.role === 'admin';
  const isWorkspaceUser = isSeller || isAdmin;

  useEffect(() => {
    if (isWorkspaceUser) return undefined;
    const timer = setInterval(() => {
      setTeaserIdx(prev => (prev + 1) % aiTeaserPrompts.length);
    }, 3600);
    return () => clearInterval(timer);
  }, [isWorkspaceUser]);

  useEffect(() => {
    let alive = true;
    if (!isSeller) { setSellerShopSlug(''); return undefined; }
    api('/seller/shop')
      .then(res => { if (alive && res?.shop?.slug) setSellerShopSlug(res.shop.slug); })
      .catch(() => {});
    return () => { alive = false; };
  }, [isSeller, location.pathname]);

  useEffect(() => {
    let alive = true;
    const loadCart = async () => {
      if (!user || isWorkspaceUser) { if (alive) setCartCount(0); return; }
      try { const cart = await api('/cart'); if (alive) setCartCount(Number(cart.totalItems || 0)); } catch { if (alive) setCartCount(0); }
    };
    loadCart();
    const update = () => loadCart();
    window.addEventListener('shopsense:cart-updated', update);
    return () => { alive = false; window.removeEventListener('shopsense:cart-updated', update); };
  }, [user, isWorkspaceUser, location.pathname]);

  useEffect(() => {
    setMobileOpen(false);
    setActiveMenu('');
    setAiModalOpen(false);
    stopVoice();
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!aiModalOpen) {
      stopVoice();
      return undefined;
    }
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    aiDialogRef.current?.focus({ preventScroll: true });
    const onKey = e => { if (e.key === 'Escape') setAiModalOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [aiModalOpen]);

  const stopVoice = () => {
    if (recognitionRef.current) {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      voiceTranscriptRef.current = '';
      try { rec.abort(); } catch {}
    }
    setListening(false);
  };

  const handleSignOut = async () => {
    const target = isAdmin ? '/admin/login' : '/';
    await logout();
    navigate(target, { replace: true });
  };

  if (isWorkspaceUser) {
    const homeTarget = isAdmin ? '/admin' : '/seller';
    const previewLink = isSeller && sellerShopSlug ? `/shop?shop=${encodeURIComponent(sellerShopSlug)}` : '/shop';
    return (
      <header style={{ position: 'sticky', top: 0, zIndex: 100, background: '#0f172a', color: '#fff', borderBottom: '1px solid rgba(148, 163, 184, 0.2)' }}>
        <style>{`
          .lm-ws-bar { max-width: 1280px; margin: 0 auto; padding: 12px 20px; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
          .lm-ws-brand { display: inline-flex; align-items: center; gap: 10px; text-decoration: none; color: #fff; font-weight: 700; font-size: 18px; transition: color 0.18s ease, transform 0.18s ease; }
          .lm-ws-brand:hover { color: #93c5fd; transform: translateX(2px); }
          .lm-ws-brand img { width: 32px; height: 32px; object-fit: contain; border-radius: 8px; }
          .lm-ws-badge { display: inline-flex; align-items: center; gap: 5px; padding: 3px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; background: rgba(59, 130, 246, 0.22); color: #93c5fd; border: 1px solid rgba(147, 197, 253, 0.3); }
          .lm-ws-actions { display: flex; align-items: center; gap: 10px; }
          .lm-ws-link { display: inline-flex; align-items: center; gap: 6px; padding: 8px 13px; border-radius: 9px; font-size: 13px; font-weight: 600; color: #e2e8f0; text-decoration: none; background: rgba(255, 255, 255, 0.07); border: 1px solid rgba(255, 255, 255, 0.12); transition: all 0.18s ease; }
          .lm-ws-link:hover, .lm-ws-link.active { background: #2563eb; border-color: #2563eb; color: #fff; transform: translateY(-1px); }
          .lm-ws-user { font-size: 12.5px; color: #cbd5e1; padding: 0 6px; }
          .lm-ws-logout { display: inline-flex; align-items: center; gap: 6px; padding: 8px 13px; border-radius: 9px; font-size: 13px; font-weight: 600; color: #fecaca; background: rgba(239, 68, 68, 0.15); border: 1px solid rgba(248, 113, 113, 0.35); cursor: pointer; transition: all 0.18s ease; }
          .lm-ws-logout:hover { background: #dc2626; color: #fff; border-color: #dc2626; transform: translateY(-1px); }
        `}</style>
        <div className="lm-ws-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <Link to={homeTarget} className="lm-ws-brand">
              <img src="/assets/brand/luminae-logo.webp" alt="Luminae" />
              <span>Luminae</span>
            </Link>
            <span className="lm-ws-badge">
              {isAdmin ? <><ShieldCheck size={13} /> Admin Panel</> : <><Store size={13} /> Seller Studio</>}
            </span>
          </div>

          <div className="lm-ws-actions">
            <NavLink to={homeTarget} className={({ isActive }) => `lm-ws-link ${isActive ? 'active' : ''}`}>
              <LayoutDashboard size={15} />
              <span>{isAdmin ? 'Dashboard' : 'My Studio'}</span>
            </NavLink>

            <Link to={previewLink} className="lm-ws-link">
              <ExternalLink size={14} />
              <span>{isAdmin ? 'Marketplace Preview' : 'Preview My Shop'}</span>
            </Link>

            <span className="lm-ws-user">{user.fullName || user.email}</span>

            <button type="button" className="lm-ws-logout" onClick={handleSignOut}>
              <LogOut size={15} />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>
    );
  }

  const toggleVoiceSearch = () => {
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch {}
      return;
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast.error('Voice search requires Chrome or Edge browser.');
      return;
    }

    const rec = new SpeechRecognition();
    rec.lang = voiceLang;
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    recognitionRef.current = rec;
    voiceTranscriptRef.current = '';

    rec.onstart = () => {
      if (recognitionRef.current !== rec) return;
      setListening(true);
    };

    rec.onresult = event => {
      if (recognitionRef.current !== rec) return;
      let fullText = '';
      for (let i = 0; i < event.results.length; i++) {
        fullText += event.results[i][0].transcript;
      }
      const clean = fullText.trim();
      if (clean) {
        voiceTranscriptRef.current = clean;
        setAiPrompt(clean);
      }
    };

    rec.onerror = err => {
      if (recognitionRef.current !== rec) return;
      setListening(false);
      if (err.error === 'not-allowed') toast.error('Microphone permission denied. Please allow mic access.');
      else if (err.error !== 'no-speech' && err.error !== 'aborted') toast.error(`Voice error: ${err.error}`);
    };

    rec.onend = () => {
      if (recognitionRef.current !== rec) return;
      setListening(false);
      recognitionRef.current = null;
      const spoken = voiceTranscriptRef.current.trim();
      if (spoken) {
        voiceTranscriptRef.current = '';
        runAiSearch(spoken);
      }
    };

    try {
      rec.start();
    } catch {
      recognitionRef.current = null;
      setListening(false);
    }
  };

  const handleVisualFile = async file => {
    if (!file || visualBusy || visualReading) return;
    if (!file.type.startsWith('image/') && !/\.(jpg|jpeg|png|webp|avif)$/i.test(file.name)) {
      toast.error('Please select a valid image file (JPG, PNG, WEBP, AVIF).');
      return;
    }
    setVisualReading(true);
    try {
      const jpegDataUrl = await compressImageToJpeg(file, 768);
      setVisualPreview(jpegDataUrl);
    } catch (e) {
      toast.error(e.message || 'Could not load image.');
    } finally {
      setVisualReading(false);
    }
  };

  const runVisualSearch = async e => {
    e?.preventDefault();
    if (visualBusy || visualReading) return;
    if (!visualPreview) {
      toast.error('Please upload a product photo first.');
      return;
    }
    setVisualBusy(true);
    try {
      const result = await api('/ai/visual-search', {
        method: 'POST',
        body: JSON.stringify({ imageDataUrl: visualPreview, note: visualNote.trim() })
      });
      sessionStorage.setItem('shopsense_visual_search', JSON.stringify({
        preview: visualPreview,
        note: visualNote.trim(),
        result
      }));
      setAiModalOpen(false);
      navigate(`/search?visual=1&ts=${Date.now()}`);
    } catch (err) {
      toast.error(err.message || 'Visual search failed.');
    } finally {
      setVisualBusy(false);
    }
  };

  const search = e => {
    e.preventDefault();
    if (query.trim()) navigate(`/search?q=${encodeURIComponent(query.trim())}&ai=1${searchCategory ? `&category=${encodeURIComponent(searchCategory)}` : ''}`);
  };

  const runAiSearch = promptText => {
    const clean = String(promptText || aiPrompt).trim();
    if (!clean) return;
    stopVoice();
    setAiModalOpen(false);
    navigate(`/search?q=${encodeURIComponent(clean)}&ai=1`);
  };

  const openSupport = () => document.getElementById('support-launcher')?.click();
  const goCategory = item => {
    if (item.slug) navigate(`/shop?category=${encodeURIComponent(item.slug)}`);
    else navigate('/shop?sort=popular');
    setActiveMenu(''); setMobileOpen(false);
  };

  const currentTeaser = aiTeaserPrompts[teaserIdx];
  const currentTabObj = categoryTabs.find(x => x.label === activeMenu) || categoryTabs[0];
  const featureImg = currentTabObj.image || currentTabObj.fallbackImage || '/assets/products/green-dress.webp';

  return <>
    <header className={`lm-header ${compact ? 'lm-auth-header' : ''}`}>
      <style>{`
        @keyframes lmAiFadeSlide {
          0% { opacity: 0; transform: translateY(6px); }
          15% { opacity: 1; transform: translateY(0); }
          85% { opacity: 1; transform: translateY(0); }
          100% { opacity: 0; transform: translateY(-6px); }
        }
        @keyframes lmAiPulse {
          0%, 100% { transform: scale(1); filter: drop-shadow(0 0 2px rgba(96, 165, 250, 0.5)); }
          50% { transform: scale(1.16); filter: drop-shadow(0 0 8px rgba(147, 197, 253, 0.95)); }
        }
        @keyframes lmMicPulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.55); }
          50% { box-shadow: 0 0 0 10px rgba(239, 68, 68, 0); }
        }

        .lm-header a,
        .lm-header button,
        .lm-home a,
        .lm-home button,
        .lm-product-page a,
        .lm-product-page button,
        .lm-flash-name,
        .lm-product-card a,
        .lm-card-title,
        .lm-card-shop {
          transition: color 0.18s ease, background-color 0.18s ease, border-color 0.18s ease, transform 0.18s ease, box-shadow 0.18s ease;
        }
        .lm-brand:hover {
          color: #2563eb;
          transform: translateY(-1px);
        }
        .lm-top-links a:hover,
        .lm-top-links button:hover {
          color: #2563eb;
          transform: translateY(-1px);
        }
        .lm-social-mini a:hover {
          color: #2563eb;
          transform: translateY(-2px) scale(1.08);
        }
        .lm-category-inner button {
          position: relative;
        }
        .lm-category-inner button:hover,
        .lm-category-inner button.active {
          color: #2563eb;
          background: #eff6ff;
          border-radius: 8px;
          transform: translateY(-1px);
        }
        .lm-mega-group button:hover {
          color: #2563eb;
          transform: translateX(4px);
        }
        .lm-account-links a:hover,
        .lm-account-links button:hover {
          color: #93c5fd;
          transform: translateY(-1px);
        }
        .lm-flash-name:hover,
        .lm-card-title:hover,
        .lm-card-shop:hover {
          color: #2563eb;
          text-decoration: underline;
          text-underline-offset: 3px;
        }

        .lm-ai-promo-btn {
          background: linear-gradient(90deg, rgba(37,99,235,0.22), rgba(124,58,237,0.22));
          border: 1px solid rgba(147, 197, 253, 0.28);
          border-radius: 10px;
          padding: 6px 14px;
          color: #fff;
          cursor: pointer;
          text-align: left;
          transition: all 0.25s ease;
          max-width: 420px;
        }
        .lm-ai-promo-btn:hover {
          background: linear-gradient(90deg, rgba(37,99,235,0.38), rgba(124,58,237,0.38));
          border-color: rgba(147, 197, 253, 0.65);
          transform: translateY(-1px);
        }
        .lm-ai-promo-art {
          color: #60a5fa;
          animation: lmAiPulse 2.4s infinite ease-in-out;
          display: inline-flex;
          align-items: center;
        }
        .lm-ai-teaser-swap {
          display: block;
          animation: lmAiFadeSlide 3.6s infinite ease-in-out;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 340px;
        }
        .lm-ai-pill-tag {
          display: inline-block;
          margin-left: 8px;
          padding: 1px 7px;
          font-size: 10px;
          font-weight: 600;
          border-radius: 999px;
          background: rgba(96, 165, 250, 0.25);
          color: #bfdbfe;
          vertical-align: middle;
        }
        .lm-mic-listening {
          animation: lmMicPulse 1.2s infinite;
        }
        .lm-mega-feature-card {
          position: relative;
          border-radius: 14px;
          overflow: hidden;
          aspect-ratio: 16 / 10;
          min-height: 190px;
          max-height: 245px;
          width: 100%;
          background: #0f172a;
        }
        .lm-mega-feature-card img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center top;
          display: block;
        }
        .lm-mega-feature-overlay {
          position: absolute;
          inset: 0;
          background: linear-gradient(180deg, rgba(15,23,42,0.08) 25%, rgba(15,23,42,0.82) 100%);
          display: flex;
          flex-direction: column;
          justify-content: flex-end;
          padding: 16px;
          color: #fff;
          text-align: left;
        }
        .lm-mega-feature-overlay span {
          font-size: 10.5px;
          font-weight: 700;
          letter-spacing: 0.08em;
          color: #bfdbfe;
        }
        .lm-mega-feature-overlay b {
          font-size: 15px;
          font-weight: 800;
          color: #fff;
          margin: 2px 0 8px;
        }
        .lm-mega-feature-overlay button {
          align-self: flex-start;
          background: #fff;
          color: #0f172a;
          border: none;
          border-radius: 8px;
          padding: 6px 12px;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }
        .lm-mega-feature-overlay button:hover {
          background: #2563eb;
          color: #fff;
          transform: translateY(-1px);
        }
      `}</style>

      <div className="lm-topbar">
        <div className="lm-header-inner">
          <button className="lm-mobile-toggle" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu/></button>
          <Link to="/" className="lm-brand"><img src="/assets/brand/luminae-logo.webp" alt="Luminae logo"/><span>Luminae</span></Link>
          <form className="lm-search" onSubmit={search} style={{ flex: 1, minWidth: 260 }}>
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search products in Bangla or English…" aria-label="Search products"/>
            <select aria-label="Search category" value={searchCategory} onChange={e => setSearchCategory(e.target.value)}>
              <option value="">All categories</option>
              <option value="fashion-clothing">Fashion & Clothing</option>
              <option value="shoes-footwear">Shoes & Footwear</option>
              <option value="sports-outdoor">Sports & Outdoor</option>
              <option value="electronics">Electronics</option>
              <option value="computers-gaming">Computers & Gaming</option>
              <option value="bags-luggage">Bags & Luggage</option>
              <option value="watches-jewelry">Watches & Jewelry</option>
              <option value="accessories">Accessories</option>
              <option value="beauty-care">Beauty & Care</option>
              <option value="home-living">Home & Living</option>
              <option value="baby-kids">Baby & Kids</option>
              <option value="groceries-daily">Groceries & Daily Needs</option>
            </select>
            <button aria-label="Search"><Search size={19}/></button>
          </form>
          <nav className="lm-top-links">
            <NavLink to="/about">About us</NavLink><NavLink to="/blog">Blog</NavLink><a href="/about#contact">Contact us</a><button onClick={openSupport}>Help & support</button>
          </nav>
          <div className="lm-social-mini"><a href="#instagram" aria-label="Instagram"><Instagram/></a><a href="#facebook" aria-label="Facebook"><Facebook/></a><a href="#telegram" aria-label="Telegram"><Send/></a></div>
        </div>
      </div>

      <div className="lm-darkbar">
        <div className="lm-header-inner lm-dark-inner">
          <button className={`lm-category-trigger ${activeMenu ? 'is-open' : ''}`} onClick={() => setActiveMenu(activeMenu ? '' : 'Woman')}><ListFilter size={17}/> Categories <ChevronDown size={13}/></button>

          <button
            type="button"
            className="lm-promo lm-ai-promo-btn"
            onClick={() => { setAiPrompt(''); setAiTab('text'); setAiModalOpen(true); }}
            title="Click to search by text, voice or photo"
          >
            <span className="lm-promo-art lm-ai-promo-art"><Sparkles size={20}/></span>
            <span>
              <b>Ask ShopSense AI <span className="lm-ai-pill-tag">VOICE · PHOTO · TEXT</span></b>
              <small key={teaserIdx} className="lm-ai-teaser-swap">“{currentTeaser.text}”</small>
            </span>
          </button>

          <div className="lm-account-links">
            {user ? <Link to="/account"><UserRound size={16}/> My account</Link> : <Link to="/auth"><UserRound size={16}/> Sign in</Link>}
            <Link to={user ? '/wishlist' : '/auth'}><Heart size={18}/> Favorites</Link>
            <Link className="lm-compare-link" to="/compare"><Scale size={17}/> Compare</Link>
            <Link to="/cart" className="lm-cart-link"><ShoppingBag size={17}/> Cart <span>{cartCount}</span></Link>
            {user && (
              <button className="lm-logout" onClick={handleSignOut} title="Sign out">
                <LogOut size={15}/> Sign out
              </button>
            )}
          </div>
        </div>
      </div>

      <nav className={`lm-category-nav ${compact ? 'lm-category-nav-compact' : ''}`} aria-label="Shop categories">
        <div className="lm-header-inner lm-category-inner">
          {categoryTabs.map(item => <button key={item.label} className={activeMenu === item.label ? 'active' : ''} onMouseEnter={() => setActiveMenu(item.label)} onClick={() => setActiveMenu(activeMenu === item.label ? '' : item.label)}>{item.label}</button>)}
        </div>
        {activeMenu && <div className="lm-mega-backdrop" onMouseLeave={() => setActiveMenu('')}>
          <div className="lm-mega-menu" onMouseEnter={e => e.stopPropagation()}>
            <div className="lm-mega-head"><strong>{activeMenu}</strong><button onClick={() => setActiveMenu('')}><X size={16}/></button></div>
            <div className="lm-mega-columns">
              {(currentTabObj?.groups || categoryTabs[0].groups).map((group, idx) => <div className="lm-mega-group" key={idx}><b>{group[0]}</b>{group.slice(1).map(label => <button key={label} onClick={() => goCategory(currentTabObj)}>{label}</button>)}</div>)}
              <div className="lm-mega-feature-card">
                <img
                  src={featureImg}
                  alt={`${currentTabObj.label} collection`}
                  onError={e => {
                    const fb = currentTabObj.fallbackImage || '/assets/products/green-dress.webp';
                    if (e.currentTarget.src !== window.location.origin + fb) {
                      e.currentTarget.src = fb;
                    }
                  }}
                />
                <div className="lm-mega-feature-overlay">
                  <span>{currentTabObj.label.toUpperCase()}</span>
                  <b>{currentTabObj.subtitle || 'Find your next favourite'}</b>
                  <button type="button" onClick={() => goCategory(currentTabObj)}>{currentTabObj.cta || 'Explore collection'} →</button>
                </div>
              </div>
            </div>
          </div>
        </div>}
      </nav>

      {mobileOpen && <div className="lm-mobile-overlay" role="dialog" aria-modal="true" aria-label="Main menu">
        <div className="lm-mobile-drawer">
          <div className="lm-mobile-head"><Link to="/" className="lm-brand"><img src="/assets/brand/luminae-logo.webp" alt=""/><span>Luminae</span></Link><button onClick={() => setMobileOpen(false)} aria-label="Close menu"><X/></button></div>
          <div className="lm-mobile-quick">
            <button onClick={() => { setMobileOpen(false); setAiTab('text'); setAiModalOpen(true); }} style={{ color: '#2563eb', fontWeight: 600 }}>Ask ShopSense AI <span>›</span></button>
            {!user && <Link to="/auth">Login / Register <span>›</span></Link>}
            <button onClick={openSupport}>Help & Support <span>›</span></button>
            <Link to="/about">About us <span>›</span></Link>
            <Link to="/blog">Blog <span>›</span></Link>
            {user && <button onClick={handleSignOut} style={{ color: '#dc2626', fontWeight: 600 }}>Sign out <span>›</span></button>}
          </div>
          <h3>Menu</h3>
          <div className="lm-mobile-cats">{categoryTabs.map(item => <div key={item.label}>
            <button className={mobileCategory === item.label ? 'active' : ''} onClick={() => setMobileCategory(mobileCategory === item.label ? '' : item.label)}>{item.label}<ChevronDown size={15}/></button>
            {mobileCategory === item.label && <div className="lm-mobile-subcats">{item.groups.flatMap(g => g.slice(1)).map(label => <button key={label} onClick={() => goCategory(item)}>{label}</button>)}</div>}
          </div>)}</div>
          <div className="lm-mobile-bottom"><Link to="/wishlist"><Heart size={17}/> Favorites</Link><Link className="lm-compare-link" to="/compare"><Scale size={17}/> Compare</Link><Link to="/cart"><ShoppingBag size={17}/> Cart ({cartCount})</Link></div>
        </div>
      </div>}
    </header>

    {aiModalOpen && createPortal(
      <div className="lm-discovery-overlay" onMouseDown={e => { if (e.target === e.currentTarget) setAiModalOpen(false); }}>
        <style>{AI_DISCOVERY_STYLES}</style>
        <div ref={aiDialogRef} className="lm-discovery" role="dialog" aria-modal="true" aria-labelledby="ai-search-modal-title" tabIndex={-1}
          onKeyDown={e => {
            if (e.key !== 'Tab') return;
            const focusable = [...e.currentTarget.querySelectorAll('button:not(:disabled),textarea:not(:disabled),input:not(:disabled),[tabindex="0"]')].filter(el => el.getClientRects().length > 0);
            if (!focusable.length) return;
            const first = focusable[0], last = focusable[focusable.length - 1];
            if (e.shiftKey && (document.activeElement === first || document.activeElement === e.currentTarget)) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
          }}>
          <div className="lm-discovery-head">
            <p className="lm-discovery-brand">Luminae / Smart search</p>
            <h2 id="ai-search-modal-title">Find your <em>favourite.</em></h2>
            <p className="lm-discovery-sub">Describe what you want, or search with a photo.</p>
            <button type="button" className="lm-discovery-close" aria-label="Close search" onClick={() => setAiModalOpen(false)}><X size={18}/></button>
            <div className="lm-discovery-tabs" data-mode={aiTab} aria-label="Search method">
              <button type="button" className="lm-discovery-tab" aria-pressed={aiTab === 'text'} disabled={visualBusy} onClick={() => setAiTab('text')}><Search size={16}/> Text &amp; voice</button>
              <button type="button" className="lm-discovery-tab" aria-pressed={aiTab === 'image'} onClick={() => { stopVoice(); setAiTab('image'); }}><Camera size={16}/> Search by photo</button>
              <span className="lm-discovery-indicator" aria-hidden="true"/>
            </div>
          </div>
          {aiTab === 'text' ? (
            <div className="lm-discovery-body" key="text">
              <form className="lm-discovery-main" onSubmit={e => { e.preventDefault(); runAiSearch(aiPrompt); }}>
                <label className="lm-discovery-label" htmlFor="lm-discovery-query">What are you looking for?</label>
                <div className="lm-discovery-input-wrap" data-listening={listening}>
                  <textarea id="lm-discovery-query" rows={3} value={aiPrompt} onChange={e => setAiPrompt(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); runAiSearch(aiPrompt); } }}
                    placeholder={listening ? (voiceLang === 'bn-BD' ? 'শুনছি… এখন বলুন' : 'Listening… speak now') : 'Running shoes under 3000… অথবা বাংলায় লিখুন'} />
                  <div className="lm-discovery-compose-tools">
                    <button type="button" className={`lm-discovery-mic ${listening ? 'is-listening' : ''}`} aria-pressed={listening} onClick={toggleVoiceSearch}>
                      {listening ? <MicOff size={16}/> : <Mic size={16}/>}
                      {listening ? 'Stop & search' : 'Use microphone'}
                      {listening && <span className="lm-discovery-wave" aria-hidden="true"><i/><i/><i/><i/></span>}
                    </button>
                    <div className="lm-discovery-langs" role="group" aria-label="Voice language">
                      <button type="button" lang="bn" aria-pressed={voiceLang === 'bn-BD'} disabled={listening} onClick={() => setVoiceLang('bn-BD')}>বাংলা</button>
                      <button type="button" aria-pressed={voiceLang === 'en-US'} disabled={listening} onClick={() => setVoiceLang('en-US')}>EN</button>
                    </div>
                  </div>
                </div>
                <p className={`lm-discovery-status ${listening ? 'is-listening' : ''}`} role="status">{listening ? (voiceLang === 'bn-BD' ? 'শুনছি… কথা বলা শেষ হলে সার্চ হবে।' : 'Listening. Search starts when you finish.') : 'Type in বাংলা or English · Enter to search'}</p>
                <button className="lm-discovery-submit" type="submit" disabled={!aiPrompt.trim()}><span>Find products</span><ArrowUpRight size={18}/></button>
              </form>
              <aside className="lm-discovery-aside">
                <h3>Try a search</h3>
                {aiTeaserPrompts.map(item => <button className="lm-discovery-example" type="button" key={item.text} onClick={() => runAiSearch(item.text)}><span>{item.text}</span><ArrowUpRight size={14}/></button>)}
              </aside>
            </div>
          ) : (
            <div className="lm-discovery-body" key="image">
              <form className="lm-discovery-main" onSubmit={runVisualSearch}>
                <label className="lm-discovery-label" htmlFor="lm-discovery-photo">Product photo</label>
                <label className={`lm-discovery-upload ${visualDragging ? 'is-dragging' : ''}`} data-busy={visualBusy || visualReading}
                  onDragOver={e => { e.preventDefault(); if (!visualBusy && !visualReading) setVisualDragging(true); }}
                  onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setVisualDragging(false); }}
                  onDrop={e => { e.preventDefault(); setVisualDragging(false); if (!visualBusy && !visualReading) handleVisualFile(e.dataTransfer.files?.[0]); }}>
                  {visualReading ? <><Loader2 size={30} className="lm-discovery-spinner"/><strong>Preparing photo…</strong></> : visualPreview ? <><img src={visualPreview} alt="Selected product photo"/><strong>Photo ready <b>· Change photo</b></strong></> : <><span className="lm-discovery-upload-icon"><UploadCloud size={23}/></span><strong>Drop a photo here or <b>browse</b></strong></>}
                  <small>JPG, PNG, WEBP or AVIF</small>
                  <input id="lm-discovery-photo" className="lm-discovery-file" type="file" accept="image/*,.avif" disabled={visualBusy || visualReading} onChange={e => { handleVisualFile(e.target.files?.[0]); e.target.value = ''; }}/>
                </label>
                <div className="lm-discovery-note-wrap">
                  <label className="lm-discovery-label" htmlFor="lm-discovery-note">Budget or details <small>(optional)</small></label>
                  <input id="lm-discovery-note" className="lm-discovery-note" value={visualNote} disabled={visualBusy} onChange={e => setVisualNote(e.target.value)} placeholder="e.g. under 3000, black / কালো"/>
                </div>
                <div className="lm-discovery-image-actions">
                  {visualPreview && <button className="lm-discovery-remove" type="button" disabled={visualBusy || visualReading} onClick={() => { setVisualPreview(''); setVisualNote(''); }}>Remove</button>}
                  <button className="lm-discovery-submit" type="submit" disabled={!visualPreview || visualBusy || visualReading}><span>{visualBusy ? 'Finding matches…' : 'Find similar products'}</span>{visualBusy ? <Loader2 className="lm-discovery-spinner" size={18}/> : <ArrowUpRight size={18}/>}</button>
                </div>
              </form>
              <aside className="lm-discovery-aside">
                <h3>For better matches</h3>
                <div className="lm-discovery-example-photo"><img src="/assets/products/camera.webp" alt="Example of a clearly framed product"/><span className="lm-discovery-photo-frame" aria-hidden="true"/></div>
                <p>Use one clear photo with the product fully visible. Add a budget or colour to narrow down your search.</p>
              </aside>
            </div>
          )}
        </div>
      </div>, document.body
    )}
  </>;
}