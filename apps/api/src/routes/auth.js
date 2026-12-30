import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { getDb } from '../db.js';
import { authRequired } from '../middleware/auth.js';
import { sendMail } from '../services/mail.js';

const router = Router();
const hashToken = value => crypto.createHash('sha256').update(value).digest('hex');
const generateOtp = () => String(Math.floor(100000 + Math.random() * 900000));

const signToken = (user, remember = false) =>
  jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.full_name },
    process.env.JWT_SECRET || 'local-development-secret-change-me',
    { expiresIn: remember ? '30d' : (process.env.JWT_EXPIRES_IN || '12h') }
  );

const issueSession = (res, user, remember = false) => {
  const token = signToken(user, remember);
  res.cookie('shopsense_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: (remember ? 30 : 0.5) * 24 * 60 * 60 * 1000
  });
  return token;
};

router.post('/register', async (req, res, next) => {
  try {
    const { fullName, email, phone, password, role = 'customer' } = req.body;
    if (!fullName?.trim() || !email?.trim() || !password) return res.status(400).json({ message: 'Name, email and password are required.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: 'Enter a valid email address.' });
    if (String(password).length < 8) return res.status(400).json({ message: 'Password must contain at least 8 characters.' });
    if (!['customer', 'seller'].includes(role)) return res.status(400).json({ message: 'Choose customer or seller account.' });

    const normalizedEmail = email.toLowerCase().trim();
    const db = getDb();
    const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [normalizedEmail]);
    if (existing.length) return res.status(409).json({ message: 'An account with this email already exists.' });

    const passwordHash = await bcrypt.hash(password, 12);
    const [created] = await db.query(
      "INSERT INTO users (full_name,email,phone,password_hash,role,email_verified,status) VALUES (?,?,?,?,?,0,'active')",
      [fullName.trim(), normalizedEmail, phone || null, passwordHash, role]
    );

    const otp = generateOtp();
    await db.query(
      'INSERT INTO email_verification_tokens (user_id,token_hash,expires_at) VALUES (?,?,DATE_ADD(NOW(), INTERVAL 15 MINUTE))',
      [created.insertId, hashToken(otp)]
    );

    const mailed = await sendMail({
      to: normalizedEmail,
      subject: 'Your ShopSense AI Verification Code',
      text: `Your 6-digit verification code is: ${otp}\n\nThis code will expire in 15 minutes.`
    });

    res.status(201).json({
      message: 'Account created. Enter the 6-digit code sent to your email.',
      email: normalizedEmail,
      verificationSent: mailed,
      ...(process.env.NODE_ENV !== 'production' && !mailed ? { devOtp: otp } : {})
    });
  } catch (error) { next(error); }
});

router.post('/verify-otp', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const code = String(req.body.code || '').trim();
    if (!email || !/^\d{6}$/.test(code)) {
      return res.status(400).json({ message: 'Please enter a valid 6-digit verification code.' });
    }

    const db = getDb();
    const [users] = await db.query('SELECT id, email_verified FROM users WHERE email = ? LIMIT 1', [email]);
    if (!users.length) return res.status(404).json({ message: 'Account not found.' });
    if (users[0].email_verified) return res.json({ message: 'Email is already verified. You can sign in now.' });

    const [rows] = await db.query(
      'SELECT id FROM email_verification_tokens WHERE user_id = ? AND token_hash = ? AND expires_at > NOW() LIMIT 1',
      [users[0].id, hashToken(code)]
    );
    if (!rows.length) return res.status(400).json({ message: 'Invalid or expired verification code.' });

    await db.query('UPDATE users SET email_verified = 1 WHERE id = ?', [users[0].id]);
    await db.query('DELETE FROM email_verification_tokens WHERE user_id = ?', [users[0].id]);
    res.json({ message: 'Email verified successfully! You can now sign in.' });
  } catch (error) { next(error); }
});

router.post('/resend-otp', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    if (!email) return res.status(400).json({ message: 'Email is required.' });

    const db = getDb();
    const [users] = await db.query('SELECT id, email_verified FROM users WHERE email = ? LIMIT 1', [email]);
    if (!users.length) return res.status(404).json({ message: 'Account not found.' });
    if (users[0].email_verified) return res.status(400).json({ message: 'This email is already verified.' });

    const otp = generateOtp();
    await db.query('DELETE FROM email_verification_tokens WHERE user_id = ?', [users[0].id]);
    await db.query(
      'INSERT INTO email_verification_tokens (user_id,token_hash,expires_at) VALUES (?,?,DATE_ADD(NOW(), INTERVAL 15 MINUTE))',
      [users[0].id, hashToken(otp)]
    );

    const mailed = await sendMail({
      to: email,
      subject: 'Your New ShopSense AI Verification Code',
      text: `Your new 6-digit verification code is: ${otp}\n\nThis code will expire in 15 minutes.`
    });

    res.json({
      message: 'A new 6-digit verification code has been sent to your email.',
      verificationSent: mailed,
      ...(process.env.NODE_ENV !== 'production' && !mailed ? { devOtp: otp } : {})
    });
  } catch (error) { next(error); }
});

router.get('/verify-email', async (req, res, next) => {
  try {
    const token = String(req.query.token || '');
    if (!token) return res.status(400).json({ message: 'Verification token is required.' });
    const db = getDb();
    const [rows] = await db.query('SELECT id,user_id FROM email_verification_tokens WHERE token_hash=? AND expires_at>NOW()', [hashToken(token)]);
    if (!rows.length) return res.status(400).json({ message: 'This verification link is invalid or expired.' });
    await db.query('UPDATE users SET email_verified=1 WHERE id=?', [rows[0].user_id]);
    await db.query('DELETE FROM email_verification_tokens WHERE user_id=?', [rows[0].user_id]);
    res.json({ message: 'Email verified. You can now sign in.' });
  } catch (error) { next(error); }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password, remember = false } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required.' });
    const db = getDb();
    const [rows] = await db.query('SELECT id,full_name,email,password_hash,role,email_verified,status FROM users WHERE email=? LIMIT 1', [String(email).toLowerCase().trim()]);
    const user = rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) return res.status(401).json({ message: 'Email or password is incorrect.' });
    if (user.status !== 'active') return res.status(403).json({ message: 'This account is currently suspended.' });
    if (!user.email_verified) return res.status(403).json({ message: 'Please verify your email before signing in.', code: 'EMAIL_NOT_VERIFIED' });
    const token = issueSession(res, user, Boolean(remember));
    res.json({ token, user: { id: user.id, fullName: user.full_name, email: user.email, role: user.role } });
  } catch (error) { next(error); }
});

router.post('/google', async (req, res, next) => {
  try {
    const credential = String(req.body.credential || '');
    const clientId = String(process.env.GOOGLE_CLIENT_ID || '').trim();
    if (!clientId) return res.status(503).json({ message: 'Google sign-in is not configured. Add GOOGLE_CLIENT_ID to apps/api/.env and VITE_GOOGLE_CLIENT_ID to apps/web/.env.' });
    if (!credential) return res.status(400).json({ message: 'Google credential is required.' });

    const verification = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
    if (!verification.ok) return res.status(401).json({ message: 'Google could not verify this sign-in. Please try again.' });
    const profile = await verification.json();
    const verifiedEmail = profile.email_verified === 'true' || profile.email_verified === true;
    const validIssuer = !profile.iss || ['accounts.google.com', 'https://accounts.google.com'].includes(profile.iss);
    if (profile.aud !== clientId || !validIssuer || !verifiedEmail || !profile.email) {
      return res.status(401).json({ message: 'The Google account could not be verified for this application.' });
    }

    const email = String(profile.email).toLowerCase().trim();
    const db = getDb();
    const [rows] = await db.query('SELECT id,full_name,email,role,email_verified,status FROM users WHERE email=? LIMIT 1', [email]);
    let user = rows[0];
    if (user && user.status !== 'active') return res.status(403).json({ message: 'This account is currently suspended.' });
    if (!user) {
      const generatedPassword = crypto.randomBytes(48).toString('hex');
      const passwordHash = await bcrypt.hash(generatedPassword, 12);
      const fullName = String(profile.name || profile.given_name || email.split('@')[0]).slice(0, 160);
      try {
        const [created] = await db.query("INSERT INTO users (full_name,email,password_hash,role,email_verified,status) VALUES (?,?,?,'customer',1,'active')", [fullName, email, passwordHash]);
        user = { id: created.insertId, full_name: fullName, email, role: 'customer', email_verified: 1, status: 'active' };
      } catch (insertError) {
        if (insertError.code !== 'ER_DUP_ENTRY') throw insertError;
        const [racedRows] = await db.query('SELECT id,full_name,email,role,email_verified,status FROM users WHERE email=? LIMIT 1', [email]);
        user = racedRows[0];
        if (!user || user.status !== 'active') return res.status(403).json({ message: 'This account is currently unavailable.' });
      }
    }
    if (!user.email_verified) await db.query('UPDATE users SET email_verified=1 WHERE id=?', [user.id]);
    const token = issueSession(res, user, Boolean(req.body.remember));
    res.json({ token, user: { id: user.id, fullName: user.full_name, email: user.email, role: user.role } });
  } catch (error) { next(error); }
});

router.post('/logout', (_req, res) => { res.clearCookie('shopsense_token'); res.json({ message: 'Signed out.' }); });
router.get('/me', authRequired, async (req, res, next) => {
  try {
    const [rows] = await getDb().query('SELECT id,full_name,email,phone,role,email_verified,status,created_at FROM users WHERE id=?', [req.user.id]);
    if (!rows.length) return res.status(404).json({ message: 'Account not found.' });
    res.json({ user: rows[0] });
  } catch (error) { next(error); }
});

router.put('/me', authRequired, async (req, res, next) => {
  try {
    const { fullName, phone } = req.body;
    if (!fullName?.trim()) return res.status(400).json({ message: 'Your name is required.' });
    await getDb().query('UPDATE users SET full_name=?,phone=? WHERE id=?', [fullName.trim(), phone || null, req.user.id]);
    res.json({ message: 'Profile updated.' });
  } catch (error) { next(error); }
});

router.post('/forgot-password', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const newPassword = String(req.body.password || '');
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: 'Enter a valid email address.' });
    if (newPassword && newPassword.length < 8) return res.status(400).json({ message: 'Password must contain at least 8 characters.' });
    const [rows] = await getDb().query('SELECT id FROM users WHERE email=?', [email]);
    if (!rows.length) return res.json({ message: 'If the account exists, a reset link will be sent.' });
    const rawToken = crypto.randomBytes(32).toString('hex');
    const pendingPasswordHash = newPassword ? await bcrypt.hash(newPassword, 12) : null;
    await getDb().query('DELETE FROM password_reset_tokens WHERE user_id=?', [rows[0].id]);
    await getDb().query('INSERT INTO password_reset_tokens (user_id,token_hash,new_password_hash,expires_at) VALUES (?,?,?,DATE_ADD(NOW(), INTERVAL 1 HOUR))', [rows[0].id, hashToken(rawToken), pendingPasswordHash]);
    const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password?token=${rawToken}`;
    const mailed = await sendMail({ to: email, subject: 'Confirm your ShopSense AI password reset', text: `Confirm your password reset: ${resetUrl}` });
    res.json({ message: 'If the account exists, a reset confirmation email will be sent.', ...(process.env.NODE_ENV !== 'production' && !mailed ? { devResetUrl: resetUrl } : {}) });
  } catch (error) { next(error); }
});

router.get('/reset-password-info', async (req, res, next) => {
  try {
    const token = String(req.query.token || '');
    if (!token) return res.status(400).json({ message: 'Password reset token is required.' });
    const [rows] = await getDb().query('SELECT u.email,t.new_password_hash FROM password_reset_tokens t JOIN users u ON u.id=t.user_id WHERE t.token_hash=? AND t.expires_at>NOW() LIMIT 1', [hashToken(token)]);
    if (!rows.length) return res.status(400).json({ message: 'This password reset link is invalid or expired.' });
    res.json({ email: rows[0].email, hasPendingPassword: Boolean(rows[0].new_password_hash) });
  } catch (error) { next(error); }
});

router.post('/confirm-password-reset', async (req, res, next) => {
  try {
    const token = String(req.body.token || '');
    if (!token) return res.status(400).json({ message: 'Password reset token is required.' });
    const db = getDb();
    const [rows] = await db.query('SELECT id,user_id,new_password_hash FROM password_reset_tokens WHERE token_hash=? AND expires_at>NOW() LIMIT 1', [hashToken(token)]);
    if (!rows.length || !rows[0].new_password_hash) return res.status(400).json({ message: 'This password reset confirmation is invalid or expired.' });
    await db.query('UPDATE users SET password_hash=? WHERE id=?', [rows[0].new_password_hash, rows[0].user_id]);
    await db.query('DELETE FROM password_reset_tokens WHERE user_id=?', [rows[0].user_id]);
    res.json({ message: 'Password changed. You can sign in now.' });
  } catch (error) { next(error); }
});

router.post('/reset-password', async (req, res, next) => {
  try {
    const { token, password } = req.body;
    if (!token || String(password || '').length < 8) return res.status(400).json({ message: 'A valid token and a password of at least 8 characters are required.' });
    const db = getDb();
    const [rows] = await db.query('SELECT id,user_id FROM password_reset_tokens WHERE token_hash=? AND expires_at>NOW()', [hashToken(token)]);
    if (!rows.length) return res.status(400).json({ message: 'This reset link is invalid or expired.' });
    const passwordHash = await bcrypt.hash(password, 12);
    await db.query('UPDATE users SET password_hash=? WHERE id=?', [passwordHash, rows[0].user_id]);
    await db.query('DELETE FROM password_reset_tokens WHERE user_id=?', [rows[0].user_id]);
    res.json({ message: 'Password changed. You can sign in now.' });
  } catch (error) { next(error); }
});

export default router;