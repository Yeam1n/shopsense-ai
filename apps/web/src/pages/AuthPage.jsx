import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, AtSign, Check, CheckCircle2, Eye, EyeOff, Lock, Mail, PartyPopper, ShieldCheck, Store, UserRound, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const emailError = value => !value.trim() ? 'Email cannot be empty' : !emailPattern.test(value.trim()) ? 'Wrong email address' : '';

const passwordChecks = [
  { id: 'len', label: 'At least 8 characters', test: pw => pw.length >= 8 },
  { id: 'upper', label: 'One uppercase letter (A–Z)', test: pw => /[A-Z]/.test(pw) },
  { id: 'lower', label: 'One lowercase letter (a–z)', test: pw => /[a-z]/.test(pw) },
  { id: 'num', label: 'One number (0–9)', test: pw => /[0-9]/.test(pw) },
  { id: 'special', label: 'One special character (!@#$%^&*)', test: pw => /[^A-Za-z0-9]/.test(pw) }
];

const isPasswordStrong = pw => passwordChecks.every(rule => rule.test(pw));

const authStyles = `
  .lm-modern-auth-page {
    min-height: 100vh;
    background: #f8fafc;
    display: flex;
    flex-direction: column;
    font-family: inherit;
  }
  .lm-modern-auth-top {
    width: 100%;
    max-width: 1180px;
    margin: 0 auto;
    padding: 20px 24px 8px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    box-sizing: border-box;
  }
  .lm-modern-brand {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    text-decoration: none;
    color: #0f172a;
    font-weight: 800;
    font-size: 20px;
    letter-spacing: -0.02em;
  }
  .lm-modern-brand img {
    width: 34px;
    height: 34px;
    object-fit: contain;
    border-radius: 9px;
  }
  .lm-modern-back {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 8px 14px;
    border-radius: 999px;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    color: #334155;
    font-size: 13px;
    font-weight: 600;
    text-decoration: none;
    transition: all 0.2s ease;
  }
  .lm-modern-back:hover {
    border-color: #cbd5e1;
    color: #0f172a;
    box-shadow: 0 4px 12px rgba(15, 23, 42, 0.06);
  }
  .lm-modern-auth-center {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 18px 20px 40px;
  }
  .lm-modern-auth-shell {
    width: 100%;
    max-width: 1040px;
    background: #ffffff;
    border-radius: 22px;
    border: 1px solid #e2e8f0;
    box-shadow: 0 20px 50px -15px rgba(15, 23, 42, 0.1);
    overflow: hidden;
    display: grid;
    grid-template-columns: 1fr 1.18fr;
  }
  .lm-modern-showcase {
    background: linear-gradient(160deg, #111827 0%, #1e293b 55%, #0f172a 100%);
    color: #ffffff;
    padding: 44px 38px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    position: relative;
    overflow: hidden;
  }
  .lm-modern-showcase::after {
    content: "";
    position: absolute;
    width: 260px;
    height: 260px;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(148, 163, 184, 0.16), transparent 70%);
    right: -70px;
    bottom: -70px;
    pointer-events: none;
  }
  .lm-modern-pill {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 6px 12px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.16);
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #e2e8f0;
    width: fit-content;
  }
  .lm-modern-showcase h2 {
    margin: 22px 0 12px;
    font-size: 29px;
    line-height: 1.22;
    font-weight: 800;
    color: #ffffff;
    letter-spacing: -0.02em;
  }
  .lm-modern-showcase p {
    margin: 0;
    font-size: 14.5px;
    line-height: 1.65;
    color: #cbd5e1;
  }
  .lm-modern-perks {
    margin: 28px 0 0;
    padding: 0;
    list-style: none;
    display: grid;
    gap: 13px;
  }
  .lm-modern-perks li {
    display: flex;
    align-items: center;
    gap: 11px;
    font-size: 13.5px;
    color: #e2e8f0;
  }
  .lm-modern-perks li span {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.12);
    color: #ffffff;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .lm-modern-foot-note {
    margin-top: 32px;
    padding-top: 18px;
    border-top: 1px solid rgba(255, 255, 255, 0.12);
    font-size: 12.5px;
    color: #94a3b8;
  }
  .lm-modern-form-panel {
    padding: 36px 40px;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .lm-role-switcher {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 6px;
    background: #f1f5f9;
    padding: 5px;
    border-radius: 12px;
    margin-bottom: 22px;
  }
  .lm-role-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 9px 10px;
    border-radius: 9px;
    border: none;
    background: transparent;
    color: #475569;
    font-weight: 600;
    font-size: 13px;
    cursor: pointer;
    transition: all 0.2s ease;
  }
  .lm-role-btn.active {
    background: #0f172a;
    color: #ffffff;
    box-shadow: 0 4px 10px rgba(15, 23, 42, 0.16);
  }
  .lm-mode-tabs {
    display: flex;
    gap: 22px;
    border-bottom: 1px solid #e2e8f0;
    margin-bottom: 20px;
  }
  .lm-mode-tab {
    background: none;
    border: none;
    padding: 0 0 11px;
    font-size: 15px;
    font-weight: 700;
    color: #64748b;
    cursor: pointer;
    position: relative;
  }
  .lm-mode-tab.active {
    color: #0f172a;
  }
  .lm-mode-tab.active::after {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    bottom: -1px;
    height: 2.5px;
    border-radius: 999px;
    background: #0f172a;
  }
  .lm-modern-form-title {
    margin: 0 0 4px;
    font-size: 24px;
    font-weight: 800;
    color: #0f172a;
    letter-spacing: -0.02em;
  }
  .lm-modern-form-sub {
    margin: 0 0 20px;
    font-size: 13.5px;
    color: #64748b;
  }
  .lm-pw-rules {
    margin: 8px 0 14px;
    padding: 11px 13px;
    border-radius: 11px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px 12px;
  }
  .lm-pw-rule {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    font-size: 12px;
    color: #64748b;
    transition: color 0.18s ease;
  }
  .lm-pw-rule.met {
    color: #15803d;
    font-weight: 600;
  }
  .lm-pw-dot {
    width: 16px;
    height: 16px;
    border-radius: 50%;
    border: 1.5px solid #cbd5e1;
    background: #ffffff;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    transition: all 0.18s ease;
  }
  .lm-pw-rule.met .lm-pw-dot {
    background: #16a34a;
    border-color: #16a34a;
    color: #ffffff;
  }
  .lm-modern-submit {
    width: 100%;
    padding: 13px 18px;
    border-radius: 12px;
    border: none;
    background: #0f172a;
    color: #ffffff;
    font-size: 13.5px;
    font-weight: 700;
    letter-spacing: 0.04em;
    cursor: pointer;
    transition: all 0.2s ease;
    box-shadow: 0 10px 22px -10px rgba(15, 23, 42, 0.55);
  }
  .lm-modern-submit:hover:not(:disabled) {
    background: #1e293b;
    transform: translateY(-1px);
  }
  .lm-modern-submit:disabled {
    background: #cbd5e1;
    color: #64748b;
    box-shadow: none;
    cursor: not-allowed;
  }
  .lm-modern-single-card {
    width: 100%;
    max-width: 470px;
    background: #ffffff;
    border-radius: 22px;
    border: 1px solid #e2e8f0;
    padding: 36px 34px;
    box-shadow: 0 20px 50px -15px rgba(15, 23, 42, 0.1);
  }
  @media (max-width: 860px) {
    .lm-modern-auth-shell {
      grid-template-columns: 1fr;
      max-width: 500px;
    }
    .lm-modern-showcase {
      padding: 26px 24px;
    }
    .lm-modern-showcase h2 {
      font-size: 22px;
      margin-top: 14px;
    }
    .lm-modern-perks, .lm-modern-foot-note {
      display: none;
    }
    .lm-modern-form-panel {
      padding: 28px 24px;
    }
    .lm-pw-rules {
      grid-template-columns: 1fr;
    }
  }
`;

function GoogleMark() {
  return <svg className="lm-google-mark" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.9 6.1-15Z"/>
    <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4 1.9-6.9 1.9-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z"/>
    <path fill="#FBBC05" d="M12.6 27.5a12 12 0 0 1 0-7.1v-5.3H5.8a20 20 0 0 0 0 17.7l6.8-5.3Z"/>
    <path fill="#EA4335" d="M24 12c3 0 5.7 1 7.8 3.1l5.9-5.9C34.1 5.9 29.5 4 24 4A20 20 0 0 0 5.8 15.1l6.8 5.3C14.2 15.6 18.7 12 24 12Z"/>
  </svg>;
}

function PasswordStrengthChecklist({ password }) {
  return (
    <div className="lm-pw-rules" aria-live="polite">
      {passwordChecks.map(rule => {
        const met = rule.test(password);
        return (
          <div key={rule.id} className={`lm-pw-rule ${met ? 'met' : ''}`}>
            <span className="lm-pw-dot">{met && <Check size={11} strokeWidth={3} />}</span>
            <span>{rule.label}</span>
          </div>
        );
      })}
    </div>
  );
}

function AuthTopBar({ backTo = '/', backLabel = 'Back to store' }) {
  return (
    <div className="lm-modern-auth-top">
      <Link to="/" className="lm-modern-brand">
        <img src="/assets/brand/luminae-logo.webp" alt="Luminae" />
        <span>Luminae</span>
      </Link>
      <Link to={backTo} className="lm-modern-back">
        <ArrowLeft size={15} />
        <span>{backLabel}</span>
      </Link>
    </div>
  );
}

function AuthModal({ modal, onClose, onVerified, onUpdateModal }) {
  const [otp, setOtp] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [otpError, setOtpError] = useState('');

  useEffect(() => {
    setOtp('');
    setOtpError('');
  }, [modal?.email, modal?.kind]);

  if (!modal) return null;
  const isReset = modal.kind === 'reset';

  const handleVerifyOtp = async event => {
    event.preventDefault();
    const cleaned = otp.replace(/\D/g, '').slice(0, 6);
    if (cleaned.length !== 6) {
      setOtpError('Please enter the 6-digit code sent to your email.');
      return;
    }
    setVerifying(true);
    setOtpError('');
    try {
      const result = await api('/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ email: modal.email, code: cleaned })
      });
      toast.success(result.message || 'Email verified! You can sign in now.');
      onVerified?.(modal.email);
      onClose();
    } catch (error) {
      setOtpError(error.message || 'Invalid or expired verification code.');
    } finally {
      setVerifying(false);
    }
  };

  const handleResendOtp = async () => {
    setResending(true);
    setOtpError('');
    try {
      const result = await api('/auth/resend-otp', {
        method: 'POST',
        body: JSON.stringify({ email: modal.email })
      });
      toast.success(result.message || 'New verification code sent.');
      if (result.devOtp) onUpdateModal?.(prev => prev ? { ...prev, devOtp: result.devOtp } : prev);
    } catch (error) {
      toast.error(error.message || 'Could not resend code.');
    } finally {
      setResending(false);
    }
  };

  return <div className="lm-auth-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="lm-auth-modal" role="dialog" aria-modal="true" aria-labelledby="lm-auth-modal-title">
      <button className="lm-auth-modal-close" type="button" onClick={onClose} aria-label="Close"><X size={21}/></button>
      <div className={`lm-auth-modal-icon ${isReset ? 'has-at' : ''}`}>{isReset ? <><Mail size={48}/><AtSign size={19}/></> : <PartyPopper size={48}/>}</div>
      <h2 id="lm-auth-modal-title">{isReset ? 'Check Your Email' : 'Verify Your Email'}</h2>
      <p>
        {isReset
          ? 'We have just sent you your new confirmation email to'
          : 'We have sent a 6-digit verification code to'}
        <strong>{modal.email}</strong>
      </p>

      {isReset ? (
        <>
          {modal.url && <a className="lm-auth-demo-link" href={modal.url}>Open the local reset link</a>}
          {!modal.url && <span className="lm-auth-modal-hint">Please check your inbox and spam folder.</span>}
        </>
      ) : (
        <form onSubmit={handleVerifyOtp} style={{ width: '100%', marginTop: '14px', textAlign: 'left' }} noValidate>
          <label className={`lm-auth-field ${otpError ? 'has-error' : ''}`} htmlFor="otp-code-input">
            <span>6-Digit Code<sup>*</sup></span>
            <div className="lm-auth-input-wrap">
              <input
                id="otp-code-input"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={e => { setOtp(e.target.value.replace(/\D/g, '').slice(0, 6)); setOtpError(''); }}
                placeholder="Enter 6-digit code"
                style={{ letterSpacing: '0.25em', textAlign: 'center', fontWeight: 600, fontSize: '18px' }}
                autoFocus
              />
            </div>
            {otpError && <small className="lm-auth-error">{otpError}</small>}
          </label>

          <button className="lm-modern-submit" type="submit" disabled={verifying || otp.length !== 6} style={{ marginTop: '12px' }}>
            {verifying ? 'VERIFYING…' : 'VERIFY & CONFIRM'}
          </button>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px', fontSize: '13px' }}>
            <span className="lm-auth-modal-hint" style={{ margin: 0 }}>Didn’t receive the code?</span>
            <button
              type="button"
              onClick={handleResendOtp}
              disabled={resending}
              style={{ background: 'none', border: 'none', color: '#0f172a', textDecoration: 'underline', fontWeight: 600, cursor: 'pointer', padding: 0 }}
            >
              {resending ? 'Sending…' : 'Resend code'}
            </button>
          </div>

          {modal.devOtp && (
            <div style={{ marginTop: '12px', padding: '8px 12px', background: '#fef3c7', borderRadius: '6px', fontSize: '12px', color: '#92400e', textAlign: 'center' }}>
              SMTP not configured. Development OTP Code: <strong>{modal.devOtp}</strong>
            </div>
          )}
        </form>
      )}
    </section>
  </div>;
}

function EmailInput({ id, label = 'Email', value, onChange, onBlur, error, readOnly = false, placeholder = 'you@example.com' }) {
  return <label className={`lm-auth-field ${error ? 'has-error' : ''}`} htmlFor={id}>
    <span>{label}<sup>*</sup></span>
    <div className="lm-auth-input-wrap">
      <input id={id} name={id} type="email" autoComplete="email" value={value} onChange={onChange} onBlur={onBlur} placeholder={placeholder} readOnly={readOnly}/>
      <AtSign size={15} aria-hidden="true"/>
    </div>
    {error && <small className="lm-auth-error">{error}</small>}
  </label>;
}

function PasswordInput({ id, label = 'Password', value, onChange, onBlur, error, show, onToggle, placeholder = '••••••••', autoComplete = 'current-password' }) {
  return <div className={`lm-auth-field ${error ? 'has-error' : ''}`}>
    <label htmlFor={id}>{label}<sup>*</sup></label>
    <div className="lm-auth-input-wrap">
      <input id={id} name={id} type={show ? 'text' : 'password'} autoComplete={autoComplete} value={value} onChange={onChange} onBlur={onBlur} placeholder={placeholder}/>
      <button className="lm-auth-eye" type="button" onClick={onToggle} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={17}/> : <Eye size={17}/>}</button>
    </div>
    {error && <small className="lm-auth-error">{error}</small>}
  </div>;
}

function GoogleButton({ hostRef, rendered, clientId, label, onFallback }) {
  if (clientId) return <div className="lm-google-slot"><div className="lm-google-host" ref={hostRef}/>{!rendered && <button type="button" className="lm-google-fallback lm-google-loading" onClick={onFallback}><GoogleMark/><span>{label}</span></button>}</div>;
  return <button type="button" className="lm-google-fallback" onClick={onFallback}><GoogleMark/><span>{label}</span></button>;
}

const roleCopy = {
  customer: {
    pill: 'Luminae Member Access',
    title: 'Curated fashion, tech & everyday essentials in one place.',
    desc: 'Sign in to track your orders, save favourite pieces, compare verified stores, and enjoy seamless delivery across Bangladesh.',
    perks: [
      'Verified independent & official brand stores',
      'Nationwide delivery with live order tracking',
      'Authentic customer reviews & easy wishlist sync'
    ]
  },
  seller: {
    pill: 'Luminae Merchant Portal',
    title: 'Manage and grow your official store.',
    desc: 'Publish new collections, track inventory in real time, participate in flash campaigns, and fulfil customer orders from one dashboard.',
    perks: [
      'Dedicated Seller Studio with order & stock management',
      'Storefront branding with verified seller badge',
      'Direct participation in platform flash sales'
    ]
  }
};

export default function AuthPage() {
  const [params] = useSearchParams();
  const initialRole = params.get('role') === 'seller' ? 'seller' : 'customer';
  const initialMode = params.get('mode') === 'register' ? 'signup' : 'login';

  const [selectedRole, setSelectedRole] = useState(initialRole);
  const [mode, setMode] = useState(initialMode);
  const { login, logout, register, googleLogin } = useAuth();
  const navigate = useNavigate();

  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [signupForm, setSignupForm] = useState({ fullName: '', email: '', password: '' });
  const [loginTouched, setLoginTouched] = useState({});
  const [signupTouched, setSignupTouched] = useState({});
  const [remember, setRemember] = useState(true);
  const [terms, setTerms] = useState(false);
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [busy, setBusy] = useState('');
  const [loginServerError, setLoginServerError] = useState('');
  const [modal, setModal] = useState(null);

  const googleBtnRef = useRef(null);
  const googleHandlerRef = useRef(null);
  const [googleRendered, setGoogleRendered] = useState(false);
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

  const loginEmailError = loginTouched.email ? emailError(loginForm.email) : '';
  const loginPasswordError = loginTouched.password && !loginForm.password ? 'Password cannot be empty' : '';
  const signupNameError = signupTouched.fullName && !signupForm.fullName.trim() ? 'Name cannot be empty' : '';
  const signupEmailError = signupTouched.email ? emailError(signupForm.email) : '';
  const strongSignupPw = isPasswordStrong(signupForm.password);
  const signupPasswordError = signupTouched.password
    ? (!signupForm.password ? 'Password cannot be empty' : !strongSignupPw ? 'Please complete all password requirements below' : '')
    : '';
  const loginValid = !emailError(loginForm.email) && Boolean(loginForm.password);
  const signupValid = Boolean(signupForm.fullName.trim()) && !emailError(signupForm.email) && strongSignupPw && terms;

  const goToRole = async user => {
    if (user.role === 'seller') return navigate('/seller');
    const setupKey = `shopsense_setup_done_${user.id || user.email}`;
    if (localStorage.getItem(setupKey)) return navigate('/');
    try {
      const prefs = await api('/ai/preferences');
      const hasPrefs = Boolean(
        prefs?.purpose ||
        prefs?.budget_min ||
        prefs?.budget_max ||
        (Array.isArray(prefs?.interests_json) && prefs.interests_json.length) ||
        (Array.isArray(prefs?.preferred_categories_json) && prefs.preferred_categories_json.length)
      );
      if (hasPrefs) {
        localStorage.setItem(setupKey, '1');
        return navigate('/');
      }
    } catch {}
    navigate('/account');
  };

  googleHandlerRef.current = async credential => {
    setBusy('google');
    try {
      const user = await googleLogin(credential, remember);
      if (user?.role === 'admin') {
        await logout();
        toast.error('Administrator accounts cannot sign in from the public portal.');
        return;
      }
      toast.success('Signed in with Google');
      await goToRole(user);
    } catch (error) {
      toast.error(error.message || 'Google sign-in failed.');
    } finally {
      setBusy('');
    }
  };

  useEffect(() => {
    if (!googleClientId || selectedRole !== 'customer') return undefined;
    let cancelled = false;
    const renderGoogleButton = () => {
      const googleId = window.google?.accounts?.id;
      if (!googleId || cancelled || !googleBtnRef.current) return false;
      googleId.initialize({
        client_id: googleClientId,
        callback: response => {
          if (response?.credential) googleHandlerRef.current?.(response.credential);
          else toast.error('Google could not verify this account.');
        },
        auto_select: false,
        cancel_on_tap_outside: true
      });
      googleBtnRef.current.innerHTML = '';
      googleId.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        shape: 'rectangular',
        text: mode === 'signup' ? 'signup_with' : 'signin_with',
        width: 400
      });
      setGoogleRendered(true);
      return true;
    };
    if (renderGoogleButton()) return () => { cancelled = true; };
    const script = document.querySelector('script[data-google-identity]');
    script?.addEventListener('load', renderGoogleButton);
    return () => {
      cancelled = true;
      script?.removeEventListener('load', renderGoogleButton);
    };
  }, [googleClientId, selectedRole, mode]);

  const submitLogin = async event => {
    event.preventDefault();
    setLoginTouched({ email: true, password: true });
    setLoginServerError('');
    if (!loginValid) return;
    setBusy('login');
    try {
      const user = await login(loginForm.email.trim(), loginForm.password, remember);
      if (user?.role === 'admin') {
        await logout();
        const msg = 'Administrator accounts cannot sign in from the public portal.';
        setLoginServerError(msg);
        toast.error(msg);
        return;
      }
      toast.success(`Signed in as ${user.role}`);
      await goToRole(user);
    } catch (error) {
      setLoginServerError(error.message);
      toast.error(error.message);
      if (error.message?.toLowerCase().includes('verify your email')) {
        setModal({ kind: 'verify', email: loginForm.email.trim(), devOtp: '' });
      }
    } finally {
      setBusy('');
    }
  };

  const submitSignup = async event => {
    event.preventDefault();
    setSignupTouched({ fullName: true, email: true, password: true });
    if (!signupValid) return;
    setBusy('signup');
    try {
      const result = await register({ ...signupForm, fullName: signupForm.fullName.trim(), email: signupForm.email.trim(), role: selectedRole });
      setModal({ kind: 'verify', email: signupForm.email.trim(), devOtp: result.devOtp || '' });
      toast.success(result.message || `${selectedRole === 'seller' ? 'Seller' : 'Customer'} account created. Check your email for the 6-digit code.`);
    } catch (error) {
      toast.error(error.message);
      if (error.message?.toLowerCase().includes('email')) setSignupTouched(t => ({ ...t, email: true }));
    } finally {
      setBusy('');
    }
  };

  const googleNotConfigured = () => toast.error('Google sign-in is not configured yet. Add the Google Client ID to both apps/web/.env and apps/api/.env.');

  const roleTabs = [
    { id: 'customer', label: 'Customer', icon: UserRound },
    { id: 'seller', label: 'Seller', icon: Store }
  ];

  const copy = roleCopy[selectedRole];

  return (
    <main className="lm-modern-auth-page">
      <style>{authStyles}</style>
      <AuthTopBar />

      <div className="lm-modern-auth-center">
        <div className="lm-modern-auth-shell">
          <aside className="lm-modern-showcase">
            <div>
              <span className="lm-modern-pill">
                <ShieldCheck size={13} /> {copy.pill}
              </span>
              <h2>{copy.title}</h2>
              <p>{copy.desc}</p>
              <ul className="lm-modern-perks">
                {copy.perks.map(item => (
                  <li key={item}>
                    <span><Check size={12} strokeWidth={2.8} /></span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="lm-modern-foot-note">
              Verified accounts · Encrypted credentials · Protected checkout
            </div>
          </aside>

          <section className="lm-modern-form-panel">
            <div className="lm-role-switcher" role="tablist" aria-label="Account role">
              {roleTabs.map(tab => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selectedRole === tab.id}
                    className={`lm-role-btn ${selectedRole === tab.id ? 'active' : ''}`}
                    onClick={() => { setSelectedRole(tab.id); setLoginServerError(''); }}
                  >
                    <Icon size={15} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="lm-mode-tabs">
              <button
                type="button"
                className={`lm-mode-tab ${mode === 'login' ? 'active' : ''}`}
                onClick={() => { setMode('login'); setLoginServerError(''); }}
              >
                Sign in
              </button>
              <button
                type="button"
                className={`lm-mode-tab ${mode === 'signup' ? 'active' : ''}`}
                onClick={() => { setMode('signup'); setLoginServerError(''); }}
              >
                {selectedRole === 'seller' ? 'Create Seller Account' : 'Create Account'}
              </button>
            </div>

            {mode === 'login' ? (
              <div>
                <h1 className="lm-modern-form-title">
                  {selectedRole === 'seller' ? 'Seller Sign in' : 'Welcome back'}
                </h1>
                <p className="lm-modern-form-sub">
                  {selectedRole === 'seller'
                    ? 'Sign in to manage your storefront, products, and orders.'
                    : 'Enter your email and password to access your Luminae account.'}
                </p>

                <form onSubmit={submitLogin} noValidate>
                  <EmailInput id="login-email" value={loginForm.email} onChange={e => { setLoginForm(v => ({ ...v, email: e.target.value })); setLoginServerError(''); }} onBlur={() => setLoginTouched(v => ({ ...v, email: true }))} error={loginEmailError}/>
                  <PasswordInput id="login-password" value={loginForm.password} onChange={e => { setLoginForm(v => ({ ...v, password: e.target.value })); setLoginServerError(''); }} onBlur={() => setLoginTouched(v => ({ ...v, password: true }))} error={loginPasswordError} show={showLoginPassword} onToggle={() => setShowLoginPassword(v => !v)}/>
                  <div className="lm-auth-login-options">
                    <label className="lm-auth-remember"><input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)}/><span>Remember me</span></label>
                    <Link to="/forgot-password">Forgot password?</Link>
                  </div>
                  {loginServerError && <div className="lm-auth-server-error"><AlertCircle size={14}/>{loginServerError}</div>}
                  <button className="lm-modern-submit" type="submit" disabled={!loginValid || Boolean(busy)}>
                    {busy === 'login' ? 'SIGNING IN…' : `SIGN IN AS ${selectedRole.toUpperCase()}`}
                  </button>
                </form>

                {selectedRole === 'customer' && (
                  <>
                    <div className="lm-auth-or"><span>OR</span></div>
                    <GoogleButton hostRef={googleBtnRef} rendered={googleRendered} clientId={googleClientId} label="Continue with Google" onFallback={googleClientId ? () => toast.error('Google sign-in is still loading. Please try again.') : googleNotConfigured}/>
                  </>
                )}
              </div>
            ) : (
              <div>
                <h1 className="lm-modern-form-title">
                  {selectedRole === 'seller' ? 'Become a Seller' : 'Create your account'}
                </h1>
                <p className="lm-modern-form-sub">
                  {selectedRole === 'seller'
                    ? 'Verify your email, submit your store profile, and go live after approval.'
                    : 'Join Luminae to save your favourites, track deliveries, and checkout faster.'}
                </p>

                <form onSubmit={submitSignup} noValidate>
                  <label className={`lm-auth-field ${signupNameError ? 'has-error' : ''}`} htmlFor="signup-name">
                    <span>{selectedRole === 'seller' ? 'Owner Full Name' : 'Full Name'}<sup>*</sup></span>
                    <div className="lm-auth-input-wrap"><input id="signup-name" name="fullName" value={signupForm.fullName} onChange={e => setSignupForm(v => ({ ...v, fullName: e.target.value }))} onBlur={() => setSignupTouched(v => ({ ...v, fullName: true }))} placeholder="Enter your full name" autoComplete="name"/></div>
                    {signupNameError && <small className="lm-auth-error">{signupNameError}</small>}
                  </label>
                  <EmailInput id="signup-email" value={signupForm.email} onChange={e => setSignupForm(v => ({ ...v, email: e.target.value }))} onBlur={() => setSignupTouched(v => ({ ...v, email: true }))} error={signupEmailError}/>
                  <PasswordInput id="signup-password" value={signupForm.password} onChange={e => setSignupForm(v => ({ ...v, password: e.target.value }))} onBlur={() => setSignupTouched(v => ({ ...v, password: true }))} error={signupPasswordError} show={showSignupPassword} onToggle={() => setShowSignupPassword(v => !v)} placeholder="Create a strong password" autoComplete="new-password"/>
                  <PasswordStrengthChecklist password={signupForm.password} />
                  <label className="lm-auth-terms">
                    <input type="checkbox" checked={terms} onChange={e => setTerms(e.target.checked)}/>
                    <span>I agree to Luminae’s Terms of Service and Privacy Policy.</span>
                  </label>
                  <button className="lm-modern-submit" type="submit" disabled={!signupValid || Boolean(busy)}>
                    {busy === 'signup' ? 'CREATING ACCOUNT…' : selectedRole === 'seller' ? 'SIGN UP AS SELLER' : 'CREATE ACCOUNT'}
                  </button>
                </form>

                {selectedRole === 'customer' && (
                  <>
                    <div className="lm-auth-or"><span>OR</span></div>
                    <GoogleButton hostRef={googleBtnRef} rendered={googleRendered} clientId={googleClientId} label="Sign up with Google" onFallback={googleClientId ? () => toast.error('Google sign-in is still loading. Please try again.') : googleNotConfigured}/>
                  </>
                )}
              </div>
            )}
          </section>
        </div>
      </div>

      <AuthModal
        modal={modal}
        onClose={() => setModal(null)}
        onUpdateModal={setModal}
        onVerified={verifiedEmail => {
          setLoginForm(prev => ({ ...prev, email: verifiedEmail }));
          setSignupForm({ fullName: '', email: '', password: '' });
          setMode('login');
        }}
      />
    </main>
  );
}

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const [message, setMessage] = useState('Verifying your email…');
  const [done, setDone] = useState(false);
  useEffect(() => {
    const token = params.get('token');
    if (!token) { setMessage('Verification token is missing.'); return; }
    api(`/auth/verify-email?token=${encodeURIComponent(token)}`).then(result => { setMessage(result.message); setDone(true); }).catch(error => setMessage(error.message));
  }, [params]);
  return (
    <main className="lm-modern-auth-page">
      <style>{authStyles}</style>
      <AuthTopBar backTo="/auth" backLabel="Back to sign in" />
      <div className="lm-modern-auth-center">
        <div className="lm-modern-single-card" style={{ textAlign: 'center' }}>
          <div className="lm-auth-state-icon" style={{ margin: '0 auto 14px' }}><CheckCircle2 size={36}/></div>
          <h1 className="lm-modern-form-title">{done ? 'Email verified' : 'Email verification'}</h1>
          <p className="lm-modern-form-sub" style={{ marginTop: '8px' }}>{message}</p>
          <Link to="/auth" className="lm-modern-submit" style={{ display: 'inline-block', textDecoration: 'none', boxSizing: 'border-box' }}>Continue to sign in</Link>
        </div>
      </div>
    </main>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState(null);
  const emailFieldError = emailTouched ? emailError(email) : '';
  const strongPw = isPasswordStrong(password);
  const passwordFieldError = passwordTouched
    ? (!password ? 'Password cannot be empty' : !strongPw ? 'Please complete all password requirements below' : '')
    : '';
  const valid = !emailError(email) && strongPw;
  const submit = async event => {
    event.preventDefault(); setEmailTouched(true); setPasswordTouched(true);
    if (!valid) return;
    setBusy(true);
    try {
      const result = await api('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email: email.trim(), password }) });
      setModal({ kind: 'reset', email: email.trim(), url: result.devResetUrl || '' });
    } catch (requestError) { toast.error(requestError.message); }
    finally { setBusy(false); }
  };
  return (
    <main className="lm-modern-auth-page">
      <style>{authStyles}</style>
      <AuthTopBar backTo="/auth" backLabel="Back to sign in" />
      <div className="lm-modern-auth-center">
        <form className="lm-modern-single-card" onSubmit={submit} noValidate>
          <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: '#f1f5f9', color: '#0f172a', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: '14px' }}>
            <Lock size={22} />
          </div>
          <h1 className="lm-modern-form-title">Reset password</h1>
          <p className="lm-modern-form-sub">Enter your email and choose a strong new password to receive a confirmation link.</p>
          <EmailInput id="forgot-email" value={email} onChange={e => setEmail(e.target.value)} onBlur={() => setEmailTouched(true)} error={emailFieldError}/>
          <PasswordInput id="forgot-new-password" label="New Password" value={password} onChange={e => setPassword(e.target.value)} onBlur={() => setPasswordTouched(true)} error={passwordFieldError} show={show} onToggle={() => setShow(v => !v)} placeholder="Create a strong password" autoComplete="new-password"/>
          <PasswordStrengthChecklist password={password} />
          <button className="lm-modern-submit" type="submit" disabled={!valid || busy} style={{ marginTop: '8px' }}>{busy ? 'PLEASE WAIT…' : 'SEND RESET LINK'}</button>
          <p className="lm-auth-signup-prompt" style={{ marginTop: '18px' }}>Don’t have an account? <Link to="/auth?mode=register">Sign Up</Link></p>
        </form>
      </div>
      <AuthModal modal={modal} onClose={() => setModal(null)}/>
    </main>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [hasPendingPassword, setHasPendingPassword] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const strongPw = isPasswordStrong(password);
  useEffect(() => {
    if (!token) { setError('This password reset link is invalid or expired.'); setLoading(false); return; }
    api(`/auth/reset-password-info?token=${encodeURIComponent(token)}`).then(result => {
      setEmail(result.email);
      setHasPendingPassword(Boolean(result.hasPendingPassword));
    }).catch(requestError => setError(requestError.message)).finally(() => setLoading(false));
  }, [token]);
  const submit = async event => {
    event.preventDefault();
    if (!hasPendingPassword && !strongPw) { setError('Please meet all password requirements below.'); return; }
    setBusy(true); setError('');
    try {
      const result = hasPendingPassword
        ? await api('/auth/confirm-password-reset', { method: 'POST', body: JSON.stringify({ token }) })
        : await api('/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, password }) });
      setMessage(result.message || 'Password changed. You can sign in now.');
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  };
  return (
    <main className="lm-modern-auth-page">
      <style>{authStyles}</style>
      <AuthTopBar backTo="/auth" backLabel="Back to sign in" />
      <div className="lm-modern-auth-center">
        <form className="lm-modern-single-card" onSubmit={submit} noValidate>
          <h1 className="lm-modern-form-title">{hasPendingPassword ? 'Confirm password reset' : 'Set new password'}</h1>
          <p className="lm-modern-form-sub">{hasPendingPassword ? 'Confirm the password reset requested for this email address.' : 'Enter your new password below.'}</p>
          <EmailInput id="reset-email" value={email} readOnly onChange={() => {}} error="" placeholder={loading ? 'Checking reset link…' : 'Email address'}/>
          {hasPendingPassword ? (
            <label className="lm-auth-field" htmlFor="reset-pending-password">
              <span>New Password<sup>*</sup></span>
              <div className="lm-auth-input-wrap"><input id="reset-pending-password" type="password" value="••••••••" readOnly/></div>
              <small className="lm-auth-field-hint">Your new password is stored securely and will be applied after confirmation.</small>
            </label>
          ) : (
            <>
              <PasswordInput id="reset-new-password" label="New Password" value={password} onChange={e => setPassword(e.target.value)} onBlur={() => {}} error="" show={show} onToggle={() => setShow(v => !v)} placeholder="New Password" autoComplete="new-password"/>
              <PasswordStrengthChecklist password={password} />
            </>
          )}
          {error && <div className="lm-auth-server-error"><AlertCircle size={14}/>{error}</div>}
          {message ? (
            <div className="lm-auth-success"><CheckCircle2 size={15}/>{message} <Link to="/auth">Sign in</Link></div>
          ) : (
            <button className="lm-modern-submit" type="submit" disabled={loading || busy || !email || (!hasPendingPassword && !strongPw) || Boolean(error)} style={{ marginTop: '8px' }}>
              {busy ? 'PLEASE WAIT…' : hasPendingPassword ? 'CONFIRM PASSWORD RESET' : 'RESET PASSWORD'}
            </button>
          )}
          <p className="lm-auth-signup-prompt" style={{ marginTop: '18px' }}>Don’t have an account? <Link to="/auth?mode=register">Sign Up</Link></p>
        </form>
      </div>
    </main>
  );
}