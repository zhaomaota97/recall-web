# recall-web

Recall（留着）网页版：随手收藏 → AI 自动解析归档 → 搜索。React 18 + Vite 5 单页应用。

- 线上：<https://recall.focus.beer>
- 后端：<https://recall-api.focus.beer>
- 登录：Logto 统一账号（PKCE，与 focus.beer / 看财新 同一套）

## 功能

- 输入框记录一段文字（`Enter` 或「存一条」提交）
- 检测到剪贴板内容时提示是否收录
- 卡片瀑布流：类型 / 标题 / 摘要 / 关键词
- 搜索：标题、摘要、类型、关键词、原文
- 删除、退出登录

## 鉴权

```
@logto/browser（PKCE）→ access token（audience = https://recall.focus.beer/api）
      → recall-api 验 JWT（JWKS）→ sub 即用户
```

- Logto 应用：`recall-web`（SPA），redirect `https://recall.focus.beer/callback`
- API resource：`https://recall.focus.beer/api`，scope `read`
- 登录页由 Logto 托管（手机验证码 / 用户名密码），前端不再自建表单

## 本地开发

```bash
npm install
npm run dev     # http://localhost:5173（Logto 已注册该回调）
```

可选环境变量：`VITE_LOGTO_ENDPOINT`、`VITE_LOGTO_APP_ID`、`VITE_RECALL_API`、`VITE_RECALL_API_RESOURCE`。

## 部署

推 `main` → focus-infra 流水线（`type: static`）：`npm ci && npm run build` → 上传 `dist` → `recall.focus.beer`。
