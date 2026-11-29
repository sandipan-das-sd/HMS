import axios from 'axios';

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1').replace(/\/$/, '');
const TOKEN_KEY = 'hms.token';

export const tokenStore = {
  get: () => {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set: (t) => {
    try {
      localStorage.setItem(TOKEN_KEY, t);
    } catch {
      /* storage unavailable */
    }
  },
  clear: () => {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* storage unavailable */
    }
  },
};

export const api = axios.create({ baseURL: API_URL, timeout: 20_000 });

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    // Expired / invalid session anywhere → log out (login failures are handled by the form).
    if (err.response?.status === 401 && !err.config?.url?.includes('/auth/login')) {
      tokenStore.clear();
      window.dispatchEvent(new Event('hms:unauthorized'));
    }
    return Promise.reject(err);
  },
);

/** Human-readable message from an axios error (the API returns a string or string[] message). */
export function errorMessage(err) {
  if (!err) return 'Something went wrong';
  if (err.code === 'ECONNABORTED') return 'The server took too long to respond.';
  if (!err.response) return 'Cannot reach the server. Check your connection.';
  const msg = err.response.data?.message;
  if (Array.isArray(msg)) return msg.join(', ');
  return msg || `Request failed (${err.response.status})`;
}
