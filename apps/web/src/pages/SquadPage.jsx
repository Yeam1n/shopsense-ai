import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Users, Copy, Check, Clock, Sparkles, Store, ArrowRight, Share2, LogOut, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { api, imageUrl } from '../api';
import { useAuth } from '../context/AuthContext';

function formatCountdown(expiresAt) {
  const diff = Math.max(0, new Date(expiresAt).getTime() - Date.now());
  if (diff <= 0) return 'Expired';
  const hrs = Math.floor(diff / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  const secs = Math.floor((diff % 60000) / 1000);
  return `${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

export default function SquadPage() {
  const { code } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [squad, setSquad] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [timeLeft, setTimeLeft] = useState('');
  const prevCountRef = useRef(null);

  const isBusiness = user?.role === 'seller' || user?.role === 'admin';
  const shareUrl = `${window.location.origin}/squad/${code}`;

  const load = (silent = false) => {
    api(`/squads/${encodeURIComponent(code)}`)
      .then(data => {
        if (silent && prevCountRef.current !== null && data.memberCount > prevCountRef.current) {
          toast.success(
            data.discountPct > 0
              ? `A friend joined! ${data.discountPct}% OFF is now unlocked!`
              : 'A new member joined your Squad!'
          );
        }
        prevCountRef.current = data.memberCount;
        setSquad(data);
        setTimeLeft(formatCountdown(data.expiresAt));
      })
      .catch(e => {
        if (!silent) {
          toast.error(e.message || 'Squad Deal not found.');
          setSquad(null);
        }
      })
      .finally(() => {
        if (!silent) setLoading(false);
      });
  };

  useEffect(() => {
    prevCountRef.current = null;
    setLoading(true);
    load(false);
  }, [code]);

  useEffect(() => {
    if (!squad || squad.isExpired) return undefined;
    const poll = setInterval(() => load(true), 3000);
    return () => clearInterval(poll);
  }, [code, squad?.isExpired]);

  useEffect(() => {
    if (!squad?.expiresAt || squad.isExpired) return undefined;
    const t = setInterval(() => setTimeLeft(formatCountdown(squad.expiresAt)), 1000);
    return () => clearInterval(t);
  }, [squad?.expiresAt, squad?.isExpired]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success('Invite link copied! Share it with your friends.');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error('Could not copy link.');
    }
  };

  const shareWhatsApp = () => {
    const text = `Join my SQUAD DEAL for ${squad.shopName} and unlock up to 20% OFF on any product! ${shareUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const joinSquad = async () => {
    if (!user) {
      toast('Sign in as a Customer to join this Squad Deal');
      navigate('/auth');
      return;
    }
    if (isBusiness) {
      toast.error('Only Customer accounts can join a Squad Deal.');
      return;
    }
    setBusy(true);
    try {
      const res = await api(`/squads/${encodeURIComponent(code)}/join`, { method: 'POST' });
      prevCountRef.current = res.squad.memberCount;
      setSquad(res.squad);
      toast.success(res.message);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const leaveSquad = async () => {
    setBusy(true);
    try {
      await api(`/squads/${encodeURIComponent(code)}/leave`, { method: 'POST' });
      toast.success('You left the Squad Deal.');
      navigate(`/shop?shop=${encodeURIComponent(squad.shopSlug)}`);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <main className="lm-page-width" style={{ padding: '60px 16px', textAlign: 'center' }}><div className="lm-loading">Loading Squad Deal room…</div></main>;
  }

  if (!squad) {
    return (
      <main className="lm-page-width" style={{ padding: '60px 16px', maxWidth: 560, margin: '0 auto', textAlign: 'center' }}>
        <h1>Squad Deal not found</h1>
        <p style={{ color: '#64748b' }}>This invite link may be invalid or no longer active.</p>
        <Link to="/shop" className="lm-btn lm-btn-primary">Browse Stores</Link>
      </main>
    );
  }

  const progressPct = Math.min(100, Math.round((squad.memberCount / 5) * 100));

  return (
    <main className="lm-page-width" style={{ maxWidth: 880, margin: '32px auto', padding: '0 16px 48px' }}>
      <div style={{ background: 'linear-gradient(135deg, #0f172a, #1e3a8a)', color: '#fff', borderRadius: 20, padding: '26px 28px', marginBottom: 22 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            {squad.shopLogo ? (
              <img src={imageUrl(squad.shopLogo)} alt={squad.shopName} style={{ width: 60, height: 60, borderRadius: 14, objectFit: 'cover', background: '#fff' }} />
            ) : (
              <div style={{ width: 60, height: 60, borderRadius: 14, background: 'rgba(255,255,255,0.14)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Store size={28} />
              </div>
            )}
            <div>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#93c5fd' }}>
                <Sparkles size={13} /> SQUAD DEAL · ALL PRODUCTS IN STORE
              </span>
              <h1 style={{ margin: '4px 0 2px', fontSize: 26, color: '#fff' }}>{squad.shopName}</h1>
              <div style={{ fontSize: 13, color: '#cbd5e1' }}>
                Squad Code: <strong style={{ color: '#fff' }}>{squad.code}</strong> · {squad.isPublic ? 'Public Squad' : 'Private Invite'} · <span style={{ color: '#4ade80' }}>● Live</span>
              </div>
            </div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 999, background: squad.isExpired ? 'rgba(239,68,68,0.25)' : 'rgba(255,255,255,0.14)', fontSize: 13, fontWeight: 600 }}>
              <Clock size={14} /> {squad.isExpired ? 'Expired' : `${timeLeft} left`}
            </div>
            <div style={{ marginTop: 8, fontSize: 22, fontWeight: 800, color: squad.discountPct > 0 ? '#4ade80' : '#facc15' }}>
              {squad.discountPct > 0 ? `${squad.discountPct}% OFF UNLOCKED!` : 'Invite 1 friend for 8% OFF'}
            </div>
          </div>
        </div>
      </div>

      <section style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 18, padding: '22px 24px', marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Squad Discount Tiers</h2>
          <span style={{ fontSize: 13.5, fontWeight: 600, color: '#1d4ed8' }}>
            {squad.memberCount} / {squad.maxMembers} Members Joined
          </span>
        </div>

        <div style={{ height: 10, borderRadius: 999, background: '#e2e8f0', overflow: 'hidden', marginBottom: 16 }}>
          <div style={{ width: `${progressPct}%`, height: '100%', background: 'linear-gradient(90deg, #2563eb, #10b981)', transition: 'width 0.35s ease' }} />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
          {squad.tiers.map(tier => {
            const reached = squad.memberCount >= tier.minMembers && !squad.isExpired;
            return (
              <div
                key={tier.minMembers}
                style={{
                  padding: '12px 14px',
                  borderRadius: 12,
                  border: reached ? '1.5px solid #10b981' : '1px solid #e2e8f0',
                  background: reached ? '#ecfdf5' : '#f8fafc',
                  textAlign: 'center'
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 700, color: reached ? '#047857' : '#64748b' }}>
                  {tier.minMembers}+ Friends
                </div>
                <div style={{ fontSize: 20, fontWeight: 800, color: reached ? '#065f46' : '#0f172a', marginTop: 2 }}>
                  {tier.discountPct}% OFF
                </div>
                <div style={{ fontSize: 11.5, color: reached ? '#059669' : '#94a3b8', marginTop: 2 }}>
                  {reached ? '✓ Unlocked' : `Need ${tier.minMembers - squad.memberCount} more`}
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 20 }}>
          {!squad.isExpired && !squad.isMember && !isBusiness && (
            <button type="button" onClick={joinSquad} disabled={busy} className="lm-btn lm-btn-primary">
              <Users size={16} /> {busy ? 'Joining…' : 'Join This Squad Deal'}
            </button>
          )}

          {!squad.isExpired && (
            <>
              <button type="button" onClick={copyLink} className="lm-btn lm-btn-outline">
                {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? 'Link Copied!' : 'Copy Invite Link'}
              </button>
              <button
                type="button"
                onClick={shareWhatsApp}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '10px 16px', borderRadius: 10, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 600, fontSize: 13.5, cursor: 'pointer' }}
              >
                <Share2 size={15} /> Share on WhatsApp
              </button>
            </>
          )}

          <Link
            to={`/shop?shop=${encodeURIComponent(squad.shopSlug)}`}
            className="lm-btn lm-btn-primary"
            style={{ marginLeft: 'auto', textDecoration: 'none' }}
          >
            Shop {squad.shopName} {squad.discountPct > 0 ? `(${squad.discountPct}% OFF)` : ''} <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 18 }}>
        <section style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 18, padding: '20px 22px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>Squad Members ({squad.memberCount})</h3>
            {squad.isMember && !squad.isExpired && (
              <button type="button" onClick={leaveSquad} disabled={busy} style={{ background: 'none', border: 'none', color: '#dc2626', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <LogOut size={13} /> Leave
              </button>
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {squad.members.map(m => (
              <div key={m.userId} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 10, background: '#f8fafc', border: '1px solid #f1f5f9' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ width: 34, height: 34, borderRadius: '50%', background: '#dbeafe', color: '#1d4ed8', fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                    {(m.fullName || 'U').slice(0, 1).toUpperCase()}
                  </span>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{m.fullName}</div>
                    <small style={{ color: '#64748b' }}>Joined {new Date(m.joinedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small>
                  </div>
                </div>
                {m.isHost && <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 999, background: '#eff6ff', color: '#1d4ed8' }}>Host</span>}
              </div>
            ))}
          </div>
        </section>

        <section style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 18, padding: '20px 22px' }}>
          <h3 style={{ margin: '0 0 10px', fontSize: 16, display: 'flex', alignItems: 'center', gap: 7 }}>
            <ShieldCheck size={18} style={{ color: '#2563eb' }} /> How SQUAD DEAL works
          </h3>
          <ul style={{ margin: 0, paddingLeft: 18, color: '#475569', fontSize: 13.5, lineHeight: 1.75 }}>
            <li>Applies to <b>every product</b> inside <b>{squad.shopName}</b>.</li>
            <li>Each friend can choose different products, sizes, and their own delivery address.</li>
            <li>Once 2+ friends join, the unlocked discount applies <b>automatically</b> in your Cart & Checkout—no coupon code needed!</li>
            <li>Invite up to 5+ friends within 24 hours to maximize everyone’s discount to <b>20% OFF</b>.</li>
          </ul>
        </section>
      </div>
    </main>
  );
}