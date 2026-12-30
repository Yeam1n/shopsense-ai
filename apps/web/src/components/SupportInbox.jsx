import { useEffect, useRef, useState } from 'react';
import { MessageCircle, Send, Bot, UserCheck, Plus, Trash2, HelpCircle, Package, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

export default function SupportInbox() {
  const { user } = useAuth();
  const isSeller = user?.role === 'seller';

  const [subTab, setSubTab] = useState('chats');
  const [conversations, setConversations] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);

  // Seller Custom FAQs
  const [faqs, setFaqs] = useState([]);
  const [faqForm, setFaqForm] = useState({ question: '', answer: '', keywords: '' });
  const [savingFaq, setSavingFaq] = useState(false);
  const bottomRef = useRef(null);

  const selectedConv = conversations.find(c => Number(c.id) === Number(selectedId)) || null;

  const loadConversations = async () => {
    try {
      const list = await api('/support/conversations');
      const rows = Array.isArray(list) ? list : [];
      setConversations(rows);
      if (!selectedId && rows.length) setSelectedId(rows[0].id);
    } catch {
      // silent
    }
  };

  const loadMessages = async convId => {
    if (!convId) return;
    try {
      const msgs = await api(`/support/conversations/${convId}/messages`);
      setMessages(Array.isArray(msgs) ? msgs : []);
    } catch {
      // silent
    }
  };

  const loadFaqs = async () => {
    if (!isSeller) return;
    try {
      const rows = await api('/support/seller/faqs');
      setFaqs(Array.isArray(rows) ? rows : []);
    } catch {
      // silent
    }
  };

  useEffect(() => {
    loadConversations();
    loadFaqs();
  }, []);

  useEffect(() => {
    if (selectedId) loadMessages(selectedId);
  }, [selectedId]);

  // Real-time 3-second polling for live chats
  useEffect(() => {
    const timer = setInterval(() => {
      loadConversations();
      if (selectedId) loadMessages(selectedId);
    }, 3000);
    return () => clearInterval(timer);
  }, [selectedId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const sendReply = async e => {
    e.preventDefault();
    if (!reply.trim() || !selectedId || sending) return;
    setSending(true);
    try {
      const res = await api(`/support/conversations/${selectedId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ message: reply.trim() })
      });
      setMessages(res.messages || []);
      setReply('');
      loadConversations();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSending(false);
    }
  };

  const toggleBotMode = async pause => {
    if (!selectedId) return;
    try {
      await api(`/support/conversations/${selectedId}/bot-mode`, {
        method: 'POST',
        body: JSON.stringify({ paused: pause })
      });
      toast.success(pause ? 'AI Bot paused — you have taken over.' : 'AI Bot resumed for this customer.');
      loadConversations();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const addFaq = async e => {
    e.preventDefault();
    if (!faqForm.question.trim() || !faqForm.answer.trim()) return;
    setSavingFaq(true);
    try {
      await api('/support/seller/faqs', {
        method: 'POST',
        body: JSON.stringify(faqForm)
      });
      toast.success('Auto-reply FAQ added!');
      setFaqForm({ question: '', answer: '', keywords: '' });
      loadFaqs();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingFaq(false);
    }
  };

  const deleteFaq = async id => {
    try {
      await api(`/support/seller/faqs/${id}`, { method: 'DELETE' });
      toast.success('FAQ removed');
      loadFaqs();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const pendingCount = conversations.filter(c => c.status === 'handoff_pending').length;

  return (
    <div>
      {isSeller && (
        <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
          <button
            type="button"
            onClick={() => setSubTab('chats')}
            className={`btn ${subTab === 'chats' ? 'btn-primary' : 'btn-outline'}`}
            style={{ fontSize: 13 }}
          >
            <MessageCircle size={15} /> Live Customer Chats {pendingCount > 0 && `(${pendingCount} waiting)`}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('faqs')}
            className={`btn ${subTab === 'faqs' ? 'btn-primary' : 'btn-outline'}`}
            style={{ fontSize: 13 }}
          >
            <HelpCircle size={15} /> Auto-Reply FAQs ({faqs.length})
          </button>
        </div>
      )}

      {subTab === 'faqs' && isSeller ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
          <form className="form-card stack-form" onSubmit={addFaq}>
            <div className="card-title">
              <Plus />
              <div>
                <h3>Add Auto-Reply FAQ</h3>
                <p>Customers get instant answers even when you are offline.</p>
              </div>
            </div>
            <label>
              Common Customer Question *
              <input
                value={faqForm.question}
                onChange={e => setFaqForm({ ...faqForm, question: e.target.value })}
                placeholder="e.g. Do you offer official brand warranty?"
                required
              />
            </label>
            <label>
              Instant Auto-Reply Answer *
              <textarea
                rows="3"
                value={faqForm.answer}
                onChange={e => setFaqForm({ ...faqForm, answer: e.target.value })}
                placeholder="e.g. Yes, all laptops and GPUs include a 2-year official warranty."
                required
              />
            </label>
            <label>
              Trigger Keywords (comma separated, optional)
              <input
                value={faqForm.keywords}
                onChange={e => setFaqForm({ ...faqForm, keywords: e.target.value })}
                placeholder="e.g. warranty, guarantee, ওয়ারেন্টি, গ্যারান্টি"
              />
            </label>
            <button className="btn btn-primary" disabled={savingFaq}>
              {savingFaq ? 'Saving…' : 'Save Auto-Reply FAQ'}
            </button>
          </form>

          <div className="dashboard-panel">
            <h3>Your Custom Shop FAQs ({faqs.length})</h3>
            <p style={{ fontSize: 13, color: '#64748b', marginTop: 0 }}>
              These appear as 1-click quick-reply buttons inside your shop’s chat box alongside default shipping/return FAQs.
            </p>
            {faqs.length ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {faqs.map(f => (
                  <div key={f.id} style={{ padding: 12, borderRadius: 12, border: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                    <div>
                      <b style={{ display: 'block', fontSize: 14, color: '#0f172a' }}>{f.question}</b>
                      <p style={{ margin: '4px 0', fontSize: 13, color: '#475569' }}>{f.answer}</p>
                      {f.keywords && <small style={{ color: '#2563eb' }}>Keywords: {f.keywords}</small>}
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteFaq(f.id)}
                      style={{ border: 'none', background: '#fee2e2', color: '#dc2626', width: 32, height: 32, borderRadius: 8, cursor: 'pointer', flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                      title="Delete FAQ"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ color: '#64748b', fontSize: 13.5 }}>No custom FAQs yet. Add your first one on the left!</p>
            )}
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(250px, 310px) 1fr', gap: 16, minHeight: 500 }}>
          {/* Conversation List */}
          <aside style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '12px 14px', borderBottom: '1px solid #f1f5f9', fontWeight: 700, fontSize: 14, display: 'flex', justifyContent: 'space-between' }}>
              <span>Customer Inbox ({conversations.length})</span>
              <span style={{ fontSize: 11.5, color: '#16a34a' }}>● Live</span>
            </div>
            <div style={{ overflowY: 'auto', flex: 1 }}>
              {conversations.length === 0 ? (
                <div style={{ padding: 24, textAlign: 'center', color: '#64748b', fontSize: 13 }}>No customer messages yet.</div>
              ) : (
                conversations.map(c => {
                  const active = Number(c.id) === Number(selectedId);
                  const waiting = c.status === 'handoff_pending';
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedId(c.id)}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        padding: '12px 14px',
                        border: 'none',
                        borderBottom: '1px solid #f1f5f9',
                        background: active ? '#eff6ff' : waiting ? '#fffbeb' : '#fff',
                        cursor: 'pointer'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <strong style={{ fontSize: 13.5, color: '#0f172a' }}>{c.customer_name || 'Customer'}</strong>
                        {waiting ? (
                          <span style={{ fontSize: 10.5, fontWeight: 700, padding: '2px 7px', borderRadius: 999, background: '#ef4444', color: '#fff' }}>Needs Reply</span>
                        ) : c.bot_paused ? (
                          <span style={{ fontSize: 10.5, fontWeight: 700, padding: '2px 7px', borderRadius: 999, background: '#dcfce7', color: '#15803d' }}>Seller Live</span>
                        ) : (
                          <span style={{ fontSize: 10.5, fontWeight: 600, padding: '2px 7px', borderRadius: 999, background: '#f1f5f9', color: '#475569' }}>AI Active</span>
                        )}
                      </div>
                      {c.product_title && (
                        <div style={{ fontSize: 11.5, color: '#1d4ed8', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          Re: {c.product_title}
                        </div>
                      )}
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {c.last_message || c.subject || 'New conversation'}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Active Chat Thread */}
          <section style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            {selectedConv ? (
              <>
                <div style={{ padding: '12px 16px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, background: '#f8fafc' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{selectedConv.customer_name || 'Customer'}</div>
                    <div style={{ fontSize: 12, color: '#64748b', display: 'flex', alignItems: 'center', gap: 8 }}>
                      {selectedConv.product_title && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#1d4ed8' }}><Package size={12} /> {selectedConv.product_title}</span>}
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Clock size={12} /> {new Date(selectedConv.updated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    {selectedConv.bot_paused ? (
                      <button
                        type="button"
                        onClick={() => toggleBotMode(false)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 12px', borderRadius: 8, border: '1px solid #bfdbfe', background: '#eff6ff', color: '#1d4ed8', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
                      >
                        <Bot size={14} /> Hand back to AI
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggleBotMode(true)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 12px', borderRadius: 8, border: '1px solid #86efac', background: '#ecfdf5', color: '#15803d', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
                      >
                        <UserCheck size={14} /> Take Over (Pause AI)
                      </button>
                    )}
                  </div>
                </div>

                <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 420 }}>
                  {messages.map(m => {
                    const isCustomer = m.sender_type === 'customer';
                    const isBot = m.sender_type === 'bot';
                    return (
                      <div key={m.id} style={{ display: 'flex', flexDirection: 'column', alignItems: isCustomer ? 'flex-start' : 'flex-end' }}>
                        <span style={{ fontSize: 10.5, fontWeight: 700, color: '#64748b', marginBottom: 2 }}>
                          {isCustomer ? (selectedConv.customer_name || 'Customer') : isBot ? 'Shop AI Bot' : 'You (Seller)'}
                        </span>
                        <div
                          style={{
                            maxWidth: '78%',
                            padding: '9px 13px',
                            borderRadius: 12,
                            fontSize: 13.5,
                            lineHeight: 1.5,
                            background: isCustomer ? '#f1f5f9' : isBot ? '#eff6ff' : '#2563eb',
                            color: isCustomer ? '#0f172a' : isBot ? '#1e3a8a' : '#fff',
                            border: isBot ? '1px solid #bfdbfe' : 'none'
                          }}
                        >
                          {m.message}
                        </div>
                      </div>
                    );
                  })}
                  <div ref={bottomRef} />
                </div>

                <form onSubmit={sendReply} style={{ display: 'flex', gap: 8, padding: 12, borderTop: '1px solid #e2e8f0', background: '#f8fafc' }}>
                  <input
                    value={reply}
                    onChange={e => setReply(e.target.value)}
                    placeholder="Type your reply to the customer (AI auto-pauses when you reply)…"
                    style={{ flex: 1, padding: '10px 14px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 13.5, background: '#fff' }}
                  />
                  <button type="submit" disabled={sending || !reply.trim()} className="btn btn-primary">
                    <Send size={15} /> Send
                  </button>
                </form>
              </>
            ) : (
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: 14 }}>
                Select a customer conversation on the left to reply in real time.
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}