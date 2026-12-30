import { useEffect, useState } from 'react';
import { X, ShieldCheck, Lock, Smartphone, CreditCard, Building2, ArrowLeft, CheckCircle2, Loader2 } from 'lucide-react';

const MOBILE_PROVIDERS = [
  { id: 'bkash', name: 'bKash', color: '#E2136E', bg: '#fdf2f8', tag: 'Instant Pay' },
  { id: 'nagad', name: 'Nagad', color: '#F6921E', bg: '#fff7ed', tag: 'Instant Pay' },
  { id: 'rocket', name: 'Rocket', color: '#8C3494', bg: '#faf5ff', tag: 'DBBL Mobile' },
  { id: 'upay', name: 'Upay', color: '#00529B', bg: '#eff6ff', tag: 'UCB Fintech' }
];

const NET_BANKS = [
  { id: 'city', name: 'Citytouch (City Bank)', color: '#dc2626' },
  { id: 'islami', name: 'CellFin (Islami Bank)', color: '#15803d' },
  { id: 'dbbl', name: 'NexusPay (Dutch-Bangla)', color: '#1d4ed8' },
  { id: 'brac', name: 'Astha (BRAC Bank)', color: '#0369a1' }
];

function generateTxnId(prefix = 'SSLCZ') {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${rand}-${num}`;
}

export default function SSLCommerzModal({ open, amount = 0, customerName = '', customerPhone = '', onClose, onSuccess }) {
  const [tab, setTab] = useState('mobile'); // 'mobile' | 'card' | 'netbanking'
  const [provider, setProvider] = useState(null);
  const [step, setStep] = useState('select'); // 'select' | 'account' | 'otp' | 'pin' | 'processing' | 'done'

  // Mobile / NetBanking fields
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [pin, setPin] = useState('');

  // Card fields
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');

  const [error, setError] = useState('');
  const [txnId, setTxnId] = useState('');

  useEffect(() => {
    if (open) {
      setTab('mobile');
      setProvider(null);
      setStep('select');
      setPhone(customerPhone || '');
      setCardHolder(customerName || '');
      setOtp('');
      setPin('');
      setCardNumber('');
      setExpiry('');
      setCvv('');
      setError('');
      setTxnId('');
    }
  }, [open, customerName, customerPhone]);

  if (!open) return null;

  const formattedAmount = `৳${Number(amount || 0).toLocaleString('en-BD')}`;

  const finalizePayment = (channel, providerName, accountMasked) => {
    setStep('processing');
    setError('');
    const id = generateTxnId('SSLCZ');
    setTxnId(id);

    setTimeout(() => {
      setStep('done');
      setTimeout(() => {
        onSuccess?.({
          gateway: 'sslcommerz_demo',
          channel,
          provider: providerName,
          transactionId: id,
          accountMasked,
          amount: Number(amount || 0),
          paidAt: new Date().toISOString()
        });
      }, 900);
    }, 1100);
  };

  const handleMobileAccountNext = e => {
    e.preventDefault();
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length < 11) {
      setError('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)');
      return;
    }
    setError('');
    setStep('otp');
  };

  const handleOtpNext = e => {
    e.preventDefault();
    if (otp.trim() !== '123456') {
      setError('ডেমো OTP কোড হিসেবে 123456 ব্যবহার করুন।');
      return;
    }
    setError('');
    setStep('pin');
  };

  const handlePinConfirm = e => {
    e.preventDefault();
    if (pin.replace(/\D/g, '').length < 4) {
      setError('কমপক্ষে ৪ ডিজিটের পিন দিন (ডেমো: 1234 বা 12345)');
      return;
    }
    const cleaned = phone.replace(/\D/g, '');
    const masked = `${cleaned.slice(0, 3)}****${cleaned.slice(-4)}`;
    finalizePayment(tab === 'netbanking' ? 'Net Banking' : 'Mobile Banking', provider?.name || 'Mobile Wallet', masked);
  };

  const handleCardPay = e => {
    e.preventDefault();
    const digits = cardNumber.replace(/\D/g, '');
    if (digits.length < 16) {
      setError('১৬ ডিজিটের ডেমো কার্ড নম্বর দিন (যেমন: 4242 4242 4242 4242)');
      return;
    }
    if (!cardHolder.trim()) {
      setError('কার্ড হোল্ডারের নাম লিখুন।');
      return;
    }
    if (!/^\d{2}\/\d{2}$/.test(expiry.trim())) {
      setError('Expiry date MM/YY ফরম্যাটে দিন (যেমন: 12/28)');
      return;
    }
    if (cvv.replace(/\D/g, '').length < 3) {
      setError('৩ ডিজিটের CVV দিন (যেমন: 123)');
      return;
    }
    const brand = digits.startsWith('4') ? 'Visa' : digits.startsWith('5') ? 'Mastercard' : 'Amex';
    const masked = `**** **** **** ${digits.slice(-4)}`;
    finalizePayment('Card', brand, masked);
  };

  const formatCardInput = val => {
    const digits = val.replace(/\D/g, '').slice(0, 16);
    return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
  };

  const formatExpiryInput = val => {
    const digits = val.replace(/\D/g, '').slice(0, 4);
    if (digits.length >= 3) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
    return digits;
  };

  const accentColor = provider?.color || '#1d4ed8';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="SSLCommerz Demo Payment Gateway"
      onMouseDown={e => { if (e.target === e.currentTarget && step !== 'processing' && step !== 'done') onClose?.(); }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 999999,
        background: 'rgba(15, 23, 42, 0.72)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16
      }}
    >
      <div style={{
        width: '100%',
        maxWidth: 460,
        background: '#ffffff',
        borderRadius: 18,
        overflow: 'hidden',
        boxShadow: '0 25px 60px rgba(0, 0, 0, 0.4)',
        border: '1px solid #e2e8f0'
      }}>
        {/* SSLCommerz Header */}
        <div style={{
          background: step === 'select' || tab === 'card' ? 'linear-gradient(135deg, #0f294a, #1d4ed8)' : accentColor,
          color: '#fff',
          padding: '16px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          transition: 'background 0.25s ease'
        }}>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', opacity: 0.9 }}>
              <ShieldCheck size={14} /> SSLCOMMERZ · SANDBOX DEMO
            </div>
            <div style={{ fontSize: 17, fontWeight: 800, marginTop: 2 }}>
              {provider && step !== 'select' ? `${provider.name} Checkout` : 'Luminae Marketplace'}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 10.5, opacity: 0.85 }}>PAYABLE</div>
              <div style={{ fontSize: 18, fontWeight: 800 }}>{formattedAmount}</div>
            </div>
            {step !== 'processing' && step !== 'done' && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close payment gateway"
                style={{ background: 'rgba(255,255,255,0.18)', border: 'none', color: '#fff', borderRadius: 8, width: 30, height: 30, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div style={{ padding: '20px 22px' }}>
          {step === 'processing' && (
            <div style={{ textAlign: 'center', padding: '34px 12px' }}>
              <Loader2 size={40} className="spin" style={{ color: '#2563eb', marginBottom: 12 }} />
              <h3 style={{ margin: '0 0 6px', fontSize: 18 }}>Verifying Payment…</h3>
              <p style={{ margin: 0, fontSize: 13.5, color: '#64748b' }}>
                Please wait while we confirm your {formattedAmount} transaction.
              </p>
            </div>
          )}

          {step === 'done' && (
            <div style={{ textAlign: 'center', padding: '30px 12px' }}>
              <CheckCircle2 size={46} style={{ color: '#16a34a', marginBottom: 10 }} />
              <h3 style={{ margin: '0 0 6px', fontSize: 19, color: '#065f46' }}>Payment Successful!</h3>
              <p style={{ margin: '0 0 10px', fontSize: 13.5, color: '#475569' }}>
                Transaction ID: <strong style={{ color: '#0f172a' }}>{txnId}</strong>
              </p>
              <small style={{ color: '#16a34a', fontWeight: 600 }}>Completing your order…</small>
            </div>
          )}

          {step === 'select' && (
            <>
              {/* 3 Tabs */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, background: '#f1f5f9', padding: 4, borderRadius: 11, marginBottom: 18 }}>
                {[
                  { id: 'mobile', label: 'Mobile Banking', icon: Smartphone },
                  { id: 'card', label: 'Cards', icon: CreditCard },
                  { id: 'netbanking', label: 'Net Banking', icon: Building2 }
                ].map(item => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => { setTab(item.id); setError(''); }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 5,
                        padding: '8px 6px',
                        borderRadius: 8,
                        border: 'none',
                        background: active ? '#fff' : 'transparent',
                        color: active ? '#1d4ed8' : '#475569',
                        fontWeight: 700,
                        fontSize: 12,
                        cursor: 'pointer',
                        boxShadow: active ? '0 1px 4px rgba(15,23,42,0.08)' : 'none'
                      }}
                    >
                      <Icon size={14} /> {item.label}
                    </button>
                  );
                })}
              </div>

              {tab === 'mobile' && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
                  {MOBILE_PROVIDERS.map(item => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => { setProvider(item); setStep('account'); setError(''); }}
                      style={{
                        padding: '14px 12px',
                        borderRadius: 12,
                        border: `1.5px solid ${item.color}33`,
                        background: item.bg,
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'transform 0.15s ease'
                      }}
                    >
                      <div style={{ fontSize: 16, fontWeight: 800, color: item.color }}>{item.name}</div>
                      <div style={{ fontSize: 11.5, color: '#475569', marginTop: 2 }}>{item.tag}</div>
                    </button>
                  ))}
                </div>
              )}

              {tab === 'netbanking' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                  {NET_BANKS.map(bank => (
                    <button
                      key={bank.id}
                      type="button"
                      onClick={() => { setProvider(bank); setStep('account'); setError(''); }}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '12px 14px',
                        borderRadius: 11,
                        border: '1px solid #e2e8f0',
                        background: '#f8fafc',
                        cursor: 'pointer',
                        fontWeight: 700,
                        fontSize: 13.5,
                        color: '#0f172a'
                      }}
                    >
                      <span>{bank.name}</span>
                      <span style={{ fontSize: 12, color: bank.color }}>Select →</span>
                    </button>
                  ))}
                </div>
              )}

              {tab === 'card' && (
                <form onSubmit={handleCardPay} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 4 }}>Card Number (Visa / Mastercard / Amex)</label>
                    <input
                      value={cardNumber}
                      onChange={e => { setCardNumber(formatCardInput(e.target.value)); setError(''); }}
                      placeholder="4242 4242 4242 4242"
                      style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 14, letterSpacing: '0.06em', boxSizing: 'border-box' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 4 }}>Cardholder Name</label>
                    <input
                      value={cardHolder}
                      onChange={e => { setCardHolder(e.target.value); setError(''); }}
                      placeholder="e.g. Yeamin Sheikh"
                      style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 14, boxSizing: 'border-box' }}
                    />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 4 }}>Expiry (MM/YY)</label>
                      <input
                        value={expiry}
                        onChange={e => { setExpiry(formatExpiryInput(e.target.value)); setError(''); }}
                        placeholder="12/28"
                        style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 14, boxSizing: 'border-box' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 4 }}>CVV</label>
                      <input
                        type="password"
                        maxLength={4}
                        value={cvv}
                        onChange={e => { setCvv(e.target.value.replace(/\D/g, '').slice(0, 4)); setError(''); }}
                        placeholder="123"
                        style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 14, boxSizing: 'border-box' }}
                      />
                    </div>
                  </div>
                  {error && <div style={{ fontSize: 12.5, color: '#dc2626', background: '#fef2f2', padding: '8px 10px', borderRadius: 8 }}>{error}</div>}
                  <button
                    type="submit"
                    style={{ padding: '12px', borderRadius: 10, border: 'none', background: '#1d4ed8', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}
                  >
                    Pay {formattedAmount} Now
                  </button>
                </form>
              )}
            </>
          )}

          {/* Branded Mobile / NetBanking Flow: Account -> OTP -> PIN */}
          {step === 'account' && provider && (
            <form onSubmit={handleMobileAccountNext} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <button type="button" onClick={() => { setStep('select'); setProvider(null); setError(''); }} style={{ alignSelf: 'flex-start', background: 'none', border: 'none', color: '#475569', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, padding: 0 }}>
                <ArrowLeft size={14} /> Change payment method
              </button>
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#0f172a', marginBottom: 6 }}>
                  Your {provider.name} Account Number
                </label>
                <input
                  value={phone}
                  onChange={e => { setPhone(e.target.value.replace(/[^\d+]/g, '').slice(0, 14)); setError(''); }}
                  placeholder="01XXXXXXXXX"
                  autoFocus
                  style={{ width: '100%', padding: '11px 14px', borderRadius: 10, border: `1.5px solid ${accentColor}`, fontSize: 15, letterSpacing: '0.05em', boxSizing: 'border-box' }}
                />
              </div>
              {error && <div style={{ fontSize: 12.5, color: '#dc2626', background: '#fef2f2', padding: '8px 10px', borderRadius: 8 }}>{error}</div>}
              <button type="submit" style={{ padding: '12px', borderRadius: 10, border: 'none', background: accentColor, color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>
                Proceed to OTP →
              </button>
            </form>
          )}

          {step === 'otp' && provider && (
            <form onSubmit={handleOtpNext} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <button type="button" onClick={() => { setStep('account'); setError(''); }} style={{ alignSelf: 'flex-start', background: 'none', border: 'none', color: '#475569', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, padding: 0 }}>
                <ArrowLeft size={14} /> Back
              </button>
              <div style={{ fontSize: 13, color: '#475569' }}>
                Enter the 6-digit verification code sent to <b>{phone}</b>.
              </div>
              <input
                value={otp}
                onChange={e => { setOtp(e.target.value.replace(/\D/g, '').slice(0, 6)); setError(''); }}
                placeholder="123456"
                autoFocus
                style={{ width: '100%', padding: '12px', borderRadius: 10, border: `1.5px solid ${accentColor}`, fontSize: 20, fontWeight: 700, letterSpacing: '0.35em', textAlign: 'center', boxSizing: 'border-box' }}
              />
              <div style={{ fontSize: 12, background: '#fef3c7', color: '#92400e', padding: '7px 10px', borderRadius: 8, textAlign: 'center' }}>
                Demo Sandbox OTP Code: <strong>123456</strong>
              </div>
              {error && <div style={{ fontSize: 12.5, color: '#dc2626', background: '#fef2f2', padding: '8px 10px', borderRadius: 8 }}>{error}</div>}
              <button type="submit" style={{ padding: '12px', borderRadius: 10, border: 'none', background: accentColor, color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>
                Verify OTP →
              </button>
            </form>
          )}

          {step === 'pin' && provider && (
            <form onSubmit={handlePinConfirm} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <button type="button" onClick={() => { setStep('otp'); setError(''); }} style={{ alignSelf: 'flex-start', background: 'none', border: 'none', color: '#475569', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, padding: 0 }}>
                <ArrowLeft size={14} /> Back
              </button>
              <div style={{ fontSize: 13, color: '#475569' }}>
                Enter your <b>{provider.name} PIN</b> to authorize payment of <b>{formattedAmount}</b>.
              </div>
              <input
                type="password"
                maxLength={6}
                value={pin}
                onChange={e => { setPin(e.target.value.replace(/\D/g, '').slice(0, 6)); setError(''); }}
                placeholder="••••"
                autoFocus
                style={{ width: '100%', padding: '12px', borderRadius: 10, border: `1.5px solid ${accentColor}`, fontSize: 20, fontWeight: 700, letterSpacing: '0.35em', textAlign: 'center', boxSizing: 'border-box' }}
              />
              {error && <div style={{ fontSize: 12.5, color: '#dc2626', background: '#fef2f2', padding: '8px 10px', borderRadius: 8 }}>{error}</div>}
              <button type="submit" style={{ padding: '12px', borderRadius: 10, border: 'none', background: accentColor, color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>
                Confirm Payment ({formattedAmount})
              </button>
            </form>
          )}
        </div>

        {/* Footer */}
        <div style={{ padding: '10px 20px', background: '#f8fafc', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11.5, color: '#64748b' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Lock size={12} /> 256-bit Demo SSL Encryption</span>
          <span>No real money charged</span>
        </div>
      </div>
    </div>
  );
}