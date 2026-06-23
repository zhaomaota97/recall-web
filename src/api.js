// recall-web 的后端客户端：复用 recall-api（与手机端同一后端、同一 Logto 账号 → 数据天然同步）。
// 可用 VITE_RECALL_API 覆盖；默认指向生产 recall-api。
const BASE = import.meta.env.VITE_RECALL_API || 'https://recall-api.focus.beer';
const TOKEN_KEY = 'recall_token';
const USER_KEY = 'recall_username';

let _token = null;
let _username = null;

export function loadSession() {
  try {
    _token = localStorage.getItem(TOKEN_KEY);
    _username = localStorage.getItem(USER_KEY);
  } catch { /* ignore */ }
  return _token ? { username: _username || '' } : null;
}
export function isLoggedIn() { return !!_token; }
export function currentUser() { return _token ? { username: _username || '' } : null; }

function setSession(token, username) {
  _token = token; _username = username;
  try { localStorage.setItem(TOKEN_KEY, token); localStorage.setItem(USER_KEY, username || ''); } catch { /* ignore */ }
}
export function logout() {
  _token = null; _username = null;
  try { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(USER_KEY); } catch { /* ignore */ }
}

async function req(path, opts = {}, auth = true) {
  const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
  if (auth && _token) headers.Authorization = `Bearer ${_token}`;
  const res = await fetch(BASE + path, { ...opts, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export async function register(username, password) {
  const d = await req('/auth/register', { method: 'POST', body: JSON.stringify({ username, password }) }, false);
  setSession(d.token, d.username);
  return { username: d.username };
}
export async function login(username, password) {
  const d = await req('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }, false);
  setSession(d.token, d.username);
  return { username: d.username };
}
// 静默 SSO：拿 Logto ID token 换 recall 自己的 session token（之后与表单登录完全一致）。
export async function ssoLogin(idToken) {
  const d = await req('/auth/sso', { method: 'POST', body: JSON.stringify({ idToken }) }, false);
  setSession(d.token, d.username);
  return { username: d.username };
}
export async function listClips(q = '') {
  const d = await req('/clips' + (q ? `?q=${encodeURIComponent(q)}` : ''));
  return d.clips || [];
}
export async function saveClip(text) {
  const d = await req('/clips', { method: 'POST', body: JSON.stringify({ text }) });
  return d.clip;
}
export async function deleteClip(id) {
  await req(`/clips/${id}`, { method: 'DELETE' });
}
