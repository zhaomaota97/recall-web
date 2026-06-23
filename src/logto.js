import LogtoClient from '@logto/browser';

// 用于探测/建立 Logto 会话。prompt 按单次调用传：初探用 'none'（静默），授权重试用普通流程。
export const logto = new LogtoClient({
  endpoint: import.meta.env.VITE_LOGTO_ENDPOINT || 'https://auth.focus.beer/',
  appId: import.meta.env.VITE_LOGTO_APP_ID || '9nkoekrc1bxrirpyh86ci',
});

export const REDIRECT = `${window.location.origin}/callback`;
