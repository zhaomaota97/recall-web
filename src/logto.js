import LogtoClient from '@logto/browser';

// 仅用于"静默探测是否已有 Logto 会话"。prompt:'none' → 有会话则静默跳回带 code，
// 无会话则带 error 跳回（不弹任何登录界面），据此决定是直接进还是显示本站表单。
export const logto = new LogtoClient({
  endpoint: import.meta.env.VITE_LOGTO_ENDPOINT || 'https://auth.focus.beer/',
  appId: import.meta.env.VITE_LOGTO_APP_ID || '9nkoekrc1bxrirpyh86ci',
  prompt: 'none',
});

export const REDIRECT = `${window.location.origin}/callback`;
