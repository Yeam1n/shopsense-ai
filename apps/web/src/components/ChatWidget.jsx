import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { MessageCircle, Send, X, Sparkles, Headset, Store, UserCheck, Package } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

export default function ChatWidget({ shopId = null }) {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [context, setContext] = useState({ shopId: null, shopName: '', productId: null, productTitle: '' });
  const [conversationId, setConversationId] = useState(null);
  const [botPaused, setBotPaused] = useState(false);
  const [status, setStatus] = useState('bot_active');
  const [messages, setMessages] = useState([]);
  const [faqs, setFaqs] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadingChat, setLoadingChat] = useState(false);
  const bottomRef = useRef(null);

  // Detect current page context: Product page -> Shop page -> Global Platform
  useEffect(() => {
    let alive = true;
    const detectContext = async () => {
      try {
        if (shopId) {
          if (alive) setContext({ shopId, shopName: 'Shop Seller', productId: null, productTitle: '' });
          return;
        }
        const productMatch = location.pathname.match(/^\/product\/(\d+)/);
        if (productMatch) {
          const res = await api(`/products/${productMatch[1]}`);
          const p = res?.product;
          if (alive && p?.shop_id) {
            setContext({
              shopId: Number(p.shop_id),
              shopName: p.shop_name || 'Shop Seller',
              productId: Number(p.id),
              productTitle: p.title || ''
            });
            return;
          }
        }

        const params = new URLSearchParams(location.search);
        const queryShop = params.get('shop');
        const pathShopMatch = location.pathname.match(/^\/shop\/([^/]+)/);
        const shopRef = queryShop || (pathShopMatch ? pathShopMatch[1] : '');

        if (shopRef) {
          const shops = await api('/shops');
          const matched = (Array.isArray(shops) ? shops : []).find(
            s => s.slug === shopRef || String(s.id) === String(shopRef)
          );
          if (alive && matched) {
            setContext({ shopId: Number(matched.id), shopName: matched.name, productId: null, productTitle: '' });
            return;
          }
        }

        if (alive) setContext({ shopId: null, shopName: '', productId: null, productTitle: '' });
      } catch {
        if (alive) setContext({ shopId: null, shopName: '', productId: null, productTitle: '' });
      }
    };
    detectContext();
    return () => { alive = false; };
  }, [location.pathname, location.search, shopId]);

  // Load FAQs for current context (platform or specific shop)
  useEffect(() => {
    let alive = true;
    const url = context.shopId ? `/support/faqs?shopId=${context.shopId}` : '/support/faqs';
    api(url)
      .then(list => { if (alive) setFaqs(Array.isArray(list) ? list : []); })
      .catch(() => { if (alive) setFaqs([]); });
    return () => { alive = false; };
  }, [context.shopId]);

  // Reset active thread when switching between shops/platform
  useEffect(() => {
    setConversationId(null);
    setMessages([]);
    setBotPaused(false);
    setStatus('bot_active');
    if (open && user) {
      openOrResolveThread(context);
    }
  }, [context.shopId, context.productId]);

  const openOrResolveThread = async ctx => {
    if (!user) return;
    setLoadingChat(true);
    try {
      const res = await api('/support/conversations', {
        method: 'POST',
        body: JSON.stringify({
          shopId: ctx.shopId || null,
          productId: ctx.productId || null,
          productTitle: ctx.productTitle || null,
          subject: ctx.productTitle ? `About: ${ctx.productTitle}` : ctx.shopName ? `Chat with ${ctx.shopName}` : 'Platform Support'
        })
      });
      setConversationId(res.id);
      setMessages(res.messages || []);
      setBotPaused(Boolean(res.bot_paused));
      setStatus(res.status || 'bot_active');
    } catch (e) {
      toast.error(e.message || 'Could not open chat.');
    } finally {
      setLoadingChat(false);
    }
  };

  const handleLauncherClick = async () => {
    if (open) {
      setOpen(false);
      return;
    }
    setOpen(true);
    if (user) {
      await openOrResolveThread(context);
    }
  };

  // Real-time 3s polling while chat drawer is open
  useEffect(() => {
    if (!open || !user || !conversationId) return undefined;
    const poll = setInterval(async () => {
      try {
        const [conv, msgs] = await Promise.all([
          api(`/support/conversations/${conversationId}`),
          api(`/support/conversations/${conversationId}/messages`)
        ]);
        if (Array.isArray(msgs)) setMessages(msgs);
        if (conv) {
          setBotPaused(Boolean(conv.bot_paused));
          setStatus(conv.status || 'bot_active');
        }
      } catch {
        // Silent retry on transient network error
      }
    }, 3000);
    return () => clearInterval(poll);
  }, [open, user, conversationId]);

  // Auto-scroll to latest message
  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, open]);

  const sendMessage = async rawText => {
    const clean = String(rawText ?? text).trim();
    if (!clean || !user || busy) return;
    setBusy(true);
    try {
      let id = conversationId;
      if (!id) {
        const created = await api('/support/conversations', {
          method: 'POST',
          body: JSON.stringify({
            shopId: context.shopId || null,
            productId: context.productId || null,
            productTitle: context.productTitle || null
          })
        });
        id = created.id;
        setConversationId(id);
      }
      const res = await api(`/support/conversations/${id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ message: clean })
      });
      setMessages(res.messages || []);
      setBotPaused(Boolean(res.bot_paused));
      setStatus(res.status || 'bot_active');
      setText('');
      if (res.handoff) {
        toast.success(`Forwarded to ${context.shopName || 'the seller'}!`);
      }
    } catch (e) {
      toast.error(e.message || 'Failed to send message.');
    } finally {
      setBusy(false);
    }
  };

  const requestSellerHandoff = async () => {
    if (!user || !context.shopId || busy) return;
    setBusy(true);
    try {
      let id = conversationId;
      if (!id) {
        const created = await api('/support/conversations', {
          method: 'POST',
          body: JSON.stringify({
            shopId: context.shopId,
            productId: context.productId || null,
            productTitle: context.productTitle || null
          })
        });
        id = created.id;
        setConversationId(id);
      }
      const res = await api(`/support/conversations/${id}/handoff`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Customer clicked Talk to Seller' })
      });
      setMessages(res.messages || []);
      setBotPaused(true);
      setStatus('handoff_pending');
      toast.success(`Connected to ${context.shopName}!`);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const isShopMode = Boolean(context.shopId);
  const launcherLabel = isShopMode
    ? (context.productId ? `Ask ${context.shopName}` : `Chat with ${context.shopName}`)
    : 'Luminae AI';

  return (
    <>
      <button id="support-launcher" className="chat-launcher" onClick={handleLauncherClick}>
        {isShopMode ? <Store size={18} /> : <MessageCircle size={18} />}
        <span>{launcherLabel}</span>
      </button>

      {open && (
        <div className="chat-panel" style={{ width: 375, maxWidth: 'calc(100vw - 24px)', maxHeight: '78vh', display: 'flex', flexDirection: 'column' }}>
          <div className="chat-head" style={{ background: isShopMode ? 'linear-gradient(135deg, #0f172a, #1e3a8a)' : '#0f172a', color: '#fff' }}>
            <div className="chat-head-icon" style={{ background: 'rgba(255,255,255,0.16)', color: '#fff' }}>
              {isShopMode ? <Store size={17} /> : <Sparkles size={17} />}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <strong style={{ display: 'block', fontSize: 14.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {isShopMode ? context.shopName : 'Luminae AI Assistant'}
              </strong>
              <small style={{ fontSize: 11.5, color: '#cbd5e1', display: 'flex', alignItems: 'center', gap: 5 }}>
                {isShopMode
                  ? (botPaused
                      ? <><span style={{ color: '#4ade80' }}>●</span> Live Seller Chat (AI Paused)</>
                      : <>AI + Direct Seller Handoff</>)
                  : 'Platform guide · Orders, Squad Deal & Help'}
              </small>
            </div>
            <button onClick={() => setOpen(false)} style={{ color: '#fff' }} aria-label="Close chat">
              <X size={18} />
            </button>
          </div>

          {context.productTitle && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '7px 12px', background: '#eff6ff', borderBottom: '1px solid #dbeafe', fontSize: 12, color: '#1e3a8a' }}>
              <Package size={14} style={{ flexShrink: 0 }} />
              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                Asking about: <b>{context.productTitle}</b>
              </span>
            </div>
          )}

          {!user ? (
            <div className="chat-login" style={{ padding: 28, textAlign: 'center' }}>
              <Headset size={28} style={{ color: '#2563eb', marginBottom: 8 }} />
              <p style={{ margin: '0 0 12px', fontSize: 13.5, color: '#475569' }}>
                Sign in as a Customer to chat with {isShopMode ? context.shopName : 'Luminae Assistant'}.
              </p>
              <button
                type="button"
                onClick={() => { setOpen(false); navigate('/auth'); }}
                className="lm-btn lm-btn-primary"
                style={{ fontSize: 13, padding: '8px 16px' }}
              >
                Sign in now
              </button>
            </div>
          ) : (
            <>
              <div className="chat-messages" style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {loadingChat ? (
                  <div style={{ textAlign: 'center', fontSize: 12.5, color: '#64748b', padding: 16 }}>Loading conversation…</div>
                ) : (
                  <>
                    <div className="bot-bubble" style={{ fontSize: 13 }}>
                      {isShopMode
                        ? `Hi! Welcome to ${context.shopName}. Tap a quick question below, ask anything in Bangla or English, or connect directly with the seller.`
                        : 'Hello! I am Luminae AI. Ask me about SQUAD DEAL discounts, order tracking, payments, or tap a quick topic below.'}
                    </div>

                    {messages.map(m => {
                      const isMine = m.sender_type === 'customer';
                      const isSeller = m.sender_type === 'seller' || m.sender_type === 'admin';
                      return (
                        <div key={m.id} style={{ display: 'flex', flexDirection: 'column', alignItems: isMine ? 'flex-end' : 'flex-start' }}>
                          <span style={{ fontSize: 10.5, fontWeight: 700, color: isSeller ? '#15803d' : '#64748b', marginBottom: 2, padding: '0 4px' }}>
                            {isMine ? 'You' : isSeller ? `${context.shopName || 'Seller'} (Live)` : 'AI Assistant'}
                          </span>
                          <div
                            className={`chat-bubble ${isMine ? 'mine' : isSeller ? 'seller-bubble' : 'bot-bubble'}`}
                            style={{
                              maxWidth: '86%',
                              fontSize: 13,
                              lineHeight: 1.5,
                              ...(isSeller ? { background: '#dcfce7', color: '#064e3b', border: '1px solid #86efac' } : {})
                            }}
                          >
                            {m.message}
                          </div>
                        </div>
                      );
                    })}
                    <div ref={bottomRef} />
                  </>
                )}
              </div>

              {/* Quick-Reply Predefined FAQ Chips */}
              {faqs.length > 0 && !botPaused && (
                <div style={{ padding: '8px 10px', borderTop: '1px solid #f1f5f9', background: '#f8fafc', display: 'flex', gap: 6, overflowX: 'auto', scrollbarWidth: 'thin' }}>
                  {faqs.slice(0, 10).map(faq => (
                    <button
                      key={faq.id}
                      type="button"
                      disabled={busy}
                      onClick={() => sendMessage(faq.question)}
                      style={{
                        flexShrink: 0,
                        padding: '5px 10px',
                        borderRadius: 999,
                        border: '1px solid #bfdbfe',
                        background: '#eff6ff',
                        color: '#1e40af',
                        fontSize: 11.5,
                        fontWeight: 600,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {faq.question}
                    </button>
                  ))}
                </div>
              )}

              {/* Direct Seller Handoff Bar (Shop mode only) */}
              {isShopMode && (
                <div style={{ padding: '6px 12px', borderTop: '1px solid #f1f5f9', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11.5 }}>
                  {botPaused ? (
                    <span style={{ color: '#15803d', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <UserCheck size={13} /> {status === 'handoff_pending' ? 'Waiting for seller reply…' : `Connected with ${context.shopName}`}
                    </span>
                  ) : (
                    <>
                      <span style={{ color: '#64748b' }}>Need personal help?</span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={requestSellerHandoff}
                        style={{ border: 'none', background: '#fef3c7', color: '#92400e', fontWeight: 700, fontSize: 11.5, padding: '4px 10px', borderRadius: 999, cursor: 'pointer' }}
                      >
                        Talk to Seller →
                      </button>
                    </>
                  )}
                </div>
              )}

              <form
                className="chat-compose"
                onSubmit={e => { e.preventDefault(); sendMessage(text); }}
              >
                <input
                  value={text}
                  onChange={e => setText(e.target.value)}
                  placeholder={botPaused ? `Message ${context.shopName} directly…` : 'Ask in Bangla or English…'}
                />
                <button disabled={busy || !text.trim()} aria-label="Send message">
                  <Send size={17} />
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </>
  );
}