import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, AtSign, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';

const adminLoginStyles = `
  .lm-adm-page {
    min-height: 100vh;
    background: radial-gradient(circle at top, #1e293b 0%, #0f172a 55%, #020617 100%);
    color: #f8fafc;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px 16px;
    font-family: inherit;
    box-sizing: border-box;
  }
  .lm-adm-card {
    width: 100%;
    max-width: 420px;
    background: rgba(15, 23, 42, 0.88);
    border: 1px solid rgba(148, 163, 184, 0.2);
    border-radius: 20px;
    padding: 36px 32px;
    box-shadow: 0 25px 60px -15px rgba(0, 0, 0, 0.65);
    backdrop-filter: blur(12px);
  }
  .lm-adm-badge {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 5px 12px;
    border-radius: 999px;
    background: rgba(37, 99, 235, 0.18);
    border: 1px solid rgba(96, 165, 250, 0.35);
    color: #93c5fd;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    margin-bottom: 18px;
  }
  .lm-adm-title {
    margin: 0 0 6px;
    font-size: 24px;
    font-weight: 800;
    letter-spacing: -0.02em;
    color: #ffffff;
  }
  .lm-adm-sub {
    margin: 0 0 24px;
    font-size: 13.5px;
    color: #94a3b8;
    line-height: 1.5;
  }
  .lm-adm-field {
    display: block;
    margin-bottom: 16px;
  }
  .lm-adm-field label {
    display: block;
    font-size: 12.5px;
    font-weight: 600;
    color: #cbd5e1;
    margin-bottom: 7px;
  }
  .lm-adm-input-wrap {
    position: relative;
    display: flex;
    align-items: center;
  }
  .lm-adm-input-wrap input {
    width: 100%;
    padding: 12px 42px 12px 14px;
    border-radius: 11px;
    border: 1px solid rgba(148, 163, 184, 0.25);
    background: rgba(2, 6, 23, 0.7);
    color: #f8fafc;
    font-size: 14px;
    outline: none;
    transition: border-color 0.2s ease, box-shadow 0.2s ease;
    box-sizing: border-box;
  }
  .lm-adm-input-wrap input:focus {
    border-color: #3b82f6;
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.2);
  }
  .lm-adm-input-icon {
    position: absolute;
    right: 13px;
    color: #64748b;
    display: inline-flex;
    background: none;
    border: none;
    padding: 0;
  }
  .lm-adm-input-icon.btn-eye {
    cursor: pointer;
    color: #94a3b8;
  }
  .lm-adm-input-icon.btn-eye:hover {
    color: #e2e8f0;
  }
  .lm-adm-remember {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    color: #94a3b8;
    margin-bottom: 18px;
    cursor: pointer;
  }
  .lm-adm-error {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 12px;
    border-radius: 10px;
    background: rgba(239, 68, 68, 0.14);
    border: 1px solid rgba(248, 113, 113, 0.4);
    color: #fca5a5;
    font-size: 13px;
    margin-bottom: 16px;
  }
  .lm-adm-submit {
    width: 100%;
    padding: 13px 18px;
    border-radius: 11px;
    border: none;
    background: linear-gradient(135deg, #2563eb, #1d4ed8);
    color: #ffffff;
    font-size: 14px;
    font-weight: 700;
    letter-spacing: 0.04em;
    cursor: pointer;
    transition: all 0.2s ease;
    box-shadow: 0 10px 24px -8px rgba(37, 99, 235, 0.55);
  }
  .lm-adm-submit:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 14px 28px -8px rgba(37, 99, 235, 0.7);
  }
  .lm-adm-submit:disabled {
    opacity: 0.5;
    cursor: not-allowed;
    box-shadow: none;
  }
  .lm-adm-foot {
    margin-top: 22px;
    padding-top: 16px;
    border-top: 1px solid rgba(148, 163, 184, 0.14);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    font-size: 12px;
    color: #64748b;
  }
`;

export default function AdminLoginPage() {
  const { user, login, logout } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user?.role === 'admin') {
      navigate('/admin', { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async event => {
    event.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Enter both administrator email and password.');
      return;
    }

    setBusy(true);
    try {
      const signedInUser = await login(email.trim(), password, remember);
      if (signedInUser?.role !== 'admin') {
        await logout();
        const msg = 'Access Denied: Authorized administrators only.';
        setError(msg);
        toast.error(msg);
        return;
      }
      toast.success('Welcome back, Administrator.');
      navigate('/admin', { replace: true });
    } catch (err) {
      const msg = err.message || 'Invalid administrator credentials.';
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="lm-adm-page">
      <style>{adminLoginStyles}</style>

      <section className="lm-adm-card">
        <span className="lm-adm-badge">
          <ShieldCheck size={14} /> Restricted Access
        </span>
        <h1 className="lm-adm-title">Luminae Admin Console</h1>
        <p className="lm-adm-sub">Internal staff authentication. Unauthorized access attempts are blocked.</p>

        <form onSubmit={handleSubmit} noValidate>
          <div className="lm-adm-field">
            <label htmlFor="admin-email">Administrator Email</label>
            <div className="lm-adm-input-wrap">
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={e => { setEmail(e.target.value); setError(''); }}
                placeholder="admin@shopsense.local"
                autoFocus
              />
              <span className="lm-adm-input-icon" aria-hidden="true"><AtSign size={16} /></span>
            </div>
          </div>

          <div className="lm-adm-field">
            <label htmlFor="admin-password">Password</label>
            <div className="lm-adm-input-wrap">
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={e => { setPassword(e.target.value); setError(''); }}
                placeholder="••••••••••••"
              />
              <button
                type="button"
                className="lm-adm-input-icon btn-eye"
                onClick={() => setShowPassword(v => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          <label className="lm-adm-remember">
            <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} />
            <span>Keep admin session active</span>
          </label>

          {error && (
            <div className="lm-adm-error" role="alert">
              <AlertCircle size={15} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          <button className="lm-adm-submit" type="submit" disabled={busy || !email.trim() || !password}>
            {busy ? 'VERIFYING…' : 'SIGN IN TO CONSOLE'}
          </button>
        </form>

        <div className="lm-adm-foot">
          <Lock size={13} />
          <span>Role-isolated administration portal</span>
        </div>
      </section>
    </main>
  );
}