import LogtoClient from '@logto/browser';

// 统一账号：与 focus.beer / caixin 同一个 Logto 租户，PKCE 授权码流程。
// 拿到的是**带 API resource 的 access token**，后端用它验 JWT（不再自签 session）。
export const API_RESOURCE =
  import.meta.env.VITE_RECALL_API_RESOURCE || 'https://recall.focus.beer/api';

export const logto = new LogtoClient({
  endpoint: import.meta.env.VITE_LOGTO_ENDPOINT || 'https://auth.focus.beer/',
  appId: import.meta.env.VITE_LOGTO_APP_ID || 'yqpd4e2gecrhr6alqsluq',
  resources: [API_RESOURCE],
});

export const REDIRECT = `${window.location.origin}/callback`;
