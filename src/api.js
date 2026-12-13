// recall-web 后端客户端
// 鉴权：Logto access token（resource = https://recall.focus.beer/api），后端验 JWT。
import { logto, API_RESOURCE } from './logto';

const BASE = import.meta.env.VITE_RECALL_API || 'https://recall-api.focus.beer';

async function authHeaders() {
  const token = await logto.getAccessToken(API_RESOURCE);
  if (!token) throw new Error('未登录');
  return { Authorization: `Bearer ${token}` };
}

async function req(path, opts = {}) {
  const headers = { 'Content-Type': 'application/json', ...(await authHeaders()), ...(opts.headers || {}) };
  const res = await fetch(BASE + path, { ...opts, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export async function me() {
  return req('/me');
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
