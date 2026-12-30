const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
const API_ORIGIN = API_URL.replace(/\/api\/?$/, '');

export async function api(path, options = {}) {
  const token = localStorage.getItem('shopsense_token') || sessionStorage.getItem('shopsense_token');
  const headers = { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) };
  const response = await fetch(`${API_URL}${path}`, { ...options, headers, credentials: 'include' });
  const data = response.status === 204 ? null : await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.message || `Request failed (${response.status})`);
  return data;
}

export const money = value => `৳${Number(value || 0).toLocaleString('en-BD', { maximumFractionDigits: 0 })}`;

export const imageUrl = value => {
  if (!value) return '/assets/products/summer-dress.webp';
  if (value.startsWith('/uploads/')) return `${API_ORIGIN}${value}`;
  return value;
};

export function notifyCartChanged() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('shopsense:cart-updated'));
}

export function readJson(value, fallback = []) {
  if (Array.isArray(value) || (value && typeof value === 'object')) return value;
  try { return value ? JSON.parse(value) : fallback; } catch { return fallback; }
}