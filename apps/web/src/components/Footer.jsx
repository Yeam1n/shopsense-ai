import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Instagram, Facebook, Send, ArrowUpRight, Mail, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../api';

export default function Footer({ compact = false }) {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const subscribe = async e => {
    e.preventDefault(); setBusy(true);
    try { const r = await api('/newsletter', { method: 'POST', body: JSON.stringify({ email }) }); toast.success(r.message || 'You are on the list.'); setEmail(''); }
    catch (err) { toast.error(err.message); }
    finally { setBusy(false); }
  };
  return <footer className={`lm-footer ${compact ? 'lm-footer-compact' : ''}`}>
    <div className="lm-newsletter-wrap"><div className="lm-newsletter-card"><span className="lm-newsletter-mark"><Mail size={18}/></span><h2>Luminae Store</h2><p>Register your email not to miss the latest offers and new arrivals.</p><form onSubmit={subscribe}><input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Enter your email" required/><button disabled={busy} aria-label="Subscribe">{busy ? '…' : <ArrowUpRight size={18}/>}</button></form><small><ShieldCheck size={12}/> Thoughtful updates. Unsubscribe whenever you like.</small></div></div>
    <div className="lm-footer-main"><div className="lm-footer-grid">
      <div><h4>Company</h4><Link to="/about">About Us</Link><Link to="/shop">Our Store</Link><Link to="/about#contact">Contact us</Link></div>
      <div><h4>Career Opportunities</h4><Link to="/auth?mode=register&role=seller">Selling Programs</Link><Link to={compact ? '/auth?mode=register&role=seller' : '/about'}>{compact ? 'Advertise' : 'Become a seller'}</Link><Link to="/about">Cooperation</Link></div>
      <div><h4>How to Buy</h4><Link to="/checkout">Making Payments</Link><Link to="/shop">Delivery Options</Link><Link to="/about">Buyer Protection</Link><Link to="/auth?mode=register">New User Guide</Link></div>
      <div><h4>Help</h4>{compact ? <Link to="/about#contact">Contacts Us</Link> : <button onClick={() => document.getElementById('support-launcher')?.click()}>Contact Us</button>}{compact ? <Link to="/about">FAQ</Link> : <button onClick={() => document.getElementById('support-launcher')?.click()}>FAQ</button>}<Link to="/about">Privacy Policy</Link></div>
    </div></div>
    <div className="lm-footer-payments"><div className="lm-footer-inner"><div className="lm-payment-logos"><span className="lm-visa">VISA</span><span className="lm-master"><i></i><i></i><small>mastercard</small></span><span className="lm-paypal">PayPal</span></div><button>English⌄</button></div></div>
    <div className="lm-footer-bottom"><div className="lm-footer-inner"><span>{compact ? '165-179 Forster Road City of Monash, Melbourne, Australia' : 'Dhaka, Bangladesh'}</span><span>{compact ? '©2023 Copyright in reserved for luminae shop' : `© ${new Date().getFullYear()} Luminae · ShopSense AI`}</span><div className="lm-footer-social"><a href="#instagram" aria-label="Instagram"><Instagram/></a><a href="#facebook" aria-label="Facebook"><Facebook/></a><a href="#telegram" aria-label="Telegram"><Send/></a></div></div></div>
  </footer>;
}
