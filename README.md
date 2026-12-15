<p align="center">
  <img src="https://raw.githubusercontent.com/zhaomaota97/focus-infra/main/docs/assets/banner-recall-web.png" alt="recall-web" width="100%" />
</p>

# recall-web

<p align="center">
  <b>随手丢一段内容，AI 整理成卡片，按关键词找回</b><br/>
  <sub>React 18 · Vite 5 · @logto/browser（PKCE）· 原生 CSS · nginx</sub>
</p>

<p align="center">
  <a href="https://github.com/zhaomaota97/recall-web/actions/workflows/deploy.yml"><img alt="ci" src="https://github.com/zhaomaota97/recall-web/actions/workflows/deploy.yml/badge.svg?branch=main" /></a>
  <a href="https://github.com/zhaomaota97/recall-web/commits/main"><img alt="last commit" src="https://img.shields.io/github/last-commit/zhaomaota97/recall-web?color=3da639" /></a>
  <img alt="stack" src="https://img.shields.io/badge/stack-React-1f3a5f" />
  <img alt="license" src="https://img.shields.io/badge/license-MIT-3da639" />
  <img alt="deploy" src="https://img.shields.io/badge/deploy-static%20%2B%20CDN-2496ed" />
  <a href="https://github.com/zhaomaota97/focus-infra/blob/main/docs/ECOSYSTEM.md"><img alt="ecosystem" src="https://img.shields.io/badge/eco-Focus%20Suite-6f42c1" /></a>
  <a href="https://github.com/zhaomaota97/recall-web/stargazers"><img alt="stars" src="https://img.shields.io/github/stars/zhaomaota97/recall-web?style=social" /></a>
</p>

> **本仓库是 [Focus 生态](https://github.com/zhaomaota97/focus-infra/blob/main/docs/ECOSYSTEM.md) 的一部分**：
> 统一账号（focus-auth）· 统一部署（focus-infra）· 统一分发（OSS + CDN）· 统一 AI 能力（focus-llm）。
>
> 📚 生态总览 → [ECOSYSTEM.md](https://github.com/zhaomaota97/focus-infra/blob/main/docs/ECOSYSTEM.md)

---

## 目录

- [产品形态](#产品形态)
- [特性](#特性)
- [生态位](#-生态位)
- [架构](#架构)
- [技术栈](#技术栈)
- [目录结构](#目录结构)
- [快速开始](#快速开始)
- [环境变量](#环境变量)
- [数据流与状态](#数据流与状态)
- [构建与 CDN](#构建与-cdn)
- [部署](#部署)
- [排障 FAQ](#排障-faq)
- [许可与声明](#许可与声明)

---

## 产品形态

整个应用只有三个状态、两个路径：

| 路径 | 渲染 | 说明 |
|---|---|---|
| 任意路径 | `checking → auth / app` | 先查登录态；未登录显示登入卡片 |
| `/callback`（或带 `?code=&state=`） | 处理回调后跳回 `/` | `logto.handleSignInCallback()` |
| `/` | 主界面 | 顶部栏 + 瀑布流 + 底部收纳条 |

没有引入 React Router：`App.jsx` 自己判断 `window.location.pathname === '/callback'`或 URL 上有没有 `code` / `state`，处理完用 `history.replaceState({}, '', '/')` 清掉查询串。这对一个单页应用足够了，也避免了为两个路径背一个路由库。

---

## 特性

- **非阻塞保存队列**提交时立刻清空输入框、插入一张「解析中…」占位卡，真正请求在后台跑；成功后占位卡被真实卡片替换并置顶，失败则标红、可点「重试」。慢在模型侧，不慢在交互上。
- **瀑布流按容器宽度自适应** `ResizeObserver` 监听内容区宽度，按「目标列宽 ~250px」算出 `1 ~ 5` 列；条目按 `i % cols` 轮流分配，天然形成参差高度，不需要测量每张卡的高度。
- **搜索防抖 350ms**输入即搜，多字段匹配（标题 / 摘要 / 类型 / 关键词 / 原文）；请求串行取消由「最后一次输入」语义保证，不额外做 abort。
- **剪贴板嗅探**窗口重新获得焦点、或标签页重新可见时尝试 `navigator.clipboard.readText()`；与 `localStorage.recall_clip_seen` 比对过才提示「检测到剪贴板内容」，避免每次聚焦都弹。无权限或未聚焦时静默失败 —— Web 端拿不到剪贴板是常态，不是错误。
- **详情弹层**点卡片打开，展示类型、完整时间、标题、摘要、全部关键词与原文；可删除。
- **键盘优先** `Ctrl/Cmd + Enter` 提交，搜索框常驻，Toast 3.5 秒自动消失。
- **亮 / 暗主题**纯 CSS 变量 + `@media (prefers-color-scheme: dark)`，跟随系统，没有主题切换器。
- **零 UI 框架**没有 Antd/MUI/Tailwind，144 行 `styles.css` 手写；主色是低饱和的赭红 `#8c4a4a`，字体栈优先 `PingFang SC` / `Microsoft YaHei`，标题用 `Palatino` 衬线做区分。

---

## 🖼 界面预览

> 真实截图（从线上环境抓取，非示意稿）。

<p align="center">
  <img src="https://raw.githubusercontent.com/zhaomaota97/focus-infra/main/docs/assets/shots/shot-recall-login.png" alt="登录入口（统一账号）" width="100%" />
</p>
<p align="center"><sub>登录入口（统一账号）</sub></p>

---

## 🧭 生态位

整套系统长这样（本仓库用 **粗体** 标出）：

```mermaid
flowchart LR
    C["浏览器<br/>React SPA"] --> T["Traefik<br/>focus-infra"]
    T --> S["<b>recall-web</b><br/>静态资源"]
    T --> A["focus-auth<br/>统一账号"]
    T --> R["recall-api<br/>业务后端"]
    T --> U["focus-updates<br/>OTA"]
    T --> L["focus-llm<br/>AI 网关"]
    R --> D["focus-db<br/>PostgreSQL"]
    S --> O["OSS + CDN<br/>static-recall"]
```

| 仓库 | 职责 | 与本仓库的关系 |
|---|---|---|
| [focus-auth](https://github.com/zhaomaota97/focus-auth) | 统一账号（Logto + 短信桥） | **依赖**：PKCE 登录、ID Token 取展示名、refresh token |
| [focus-db](https://github.com/zhaomaota97/focus-db) | 共享 PostgreSQL | 无直接依赖（不直连库，数据全走 recall-api） |
| [focus-infra](https://github.com/zhaomaota97/focus-infra) | Traefik 边缘 + 可复用部署流水线 | **被部署**：`type: static` 构建产物上传 + Traefik 路由 |
| [focus-updates](https://github.com/zhaomaota97/focus-updates) | 自建 OTA 更新服务 | 无直接依赖（纯 Web，不需热更新） |
| [focus-llm](https://github.com/zhaomaota97/focus-llm) | 统一 LLM 网关 + 积分计费 | 无直接调用：解析由 recall-api 代为请求，积分也记在用户头上 |
| [caixin-app](https://github.com/zhaomaota97/caixin-app) | 看财新 App 阅读器 | 无直接依赖（共用账号与 CDN 体系） |
| [caixin-web](https://github.com/zhaomaota97/caixin-web) | 看财新 Web 阅读器 + API | 无直接依赖（同一套登录与部署范式） |
| [recall-api](https://github.com/zhaomaota97/recall-api) | Recall 后端 | **依赖**：`/me`、`/clips` 的增删查 |
| [recall-web](https://github.com/zhaomaota97/recall-web) | Recall 网页端 | **本仓库** |
| [recall-app](https://github.com/zhaomaota97/recall-app) | Recall App | 兄弟客户端：同一份 API、同一套账号，数据互通 |
| [voucherledger](https://github.com/zhaomaota97/voucherledger) | 账账包（代账工作台） | 无直接依赖 |
| [focus-website](https://github.com/zhaomaota97/focus-website) | 官网 / 导航 / 下载页 | 无直接依赖（下载页只挂 APK，不链本仓库） |

> 完整架构图、四条主线（账号 / 部署 / 分发 / AI）见 [ECOSYSTEM.md](https://github.com/zhaomaota97/focus-infra/blob/main/docs/ECOSYSTEM.md)。

---

## 架构

### 登录时序（授权码 + PKCE，公共客户端）

```mermaid
sequenceDiagram
    participant U as 浏览器
    participant W as recall-web
    participant A as focus-auth (Logto)
    participant R as recall-api

    U->>W: 打开 /
    W->>W: logto.isAuthenticated()?
    alt 未登录
        W-->>U: 登入卡片（只有一个按钮）
        U->>W: 点击「登入」
        W->>A: signIn(redirectUri=/callback) — PKCE
        A-->>U: 托管登录页（验证码 / 用户名密码）
        U->>A: 完成登录
        A-->>W: /callback?code=...&state=...
        W->>A: handleSignInCallback（换 token，存 localStorage）
        W->>W: history.replaceState 清掉查询串
    end
    W->>A: getAccessToken(API_RESOURCE)
    A-->>W: access token（aud = recall api）
    W->>A: getIdTokenClaims()
    A-->>W: name / username / email
    W->>R: GET /clips（Bearer token）
    R-->>W: { clips: [...] }
```

要点：

- **公共客户端，没有 secret**。安全边界由 PKCE + 回调地址白名单保证；
- `resources: [API_RESOURCE]` 在构造 `LogtoClient` 时写死，这样每次 `getAccessToken` 都能拿到带正确 audience 的 token，后端才验得过；
- token 与 session 由 `@logto/browser` 存在 `localStorage`，页面刷新不掉登录；
- `signOut(REDIRECT)` 会同时清掉 Logto 侧会话，再回落到登入卡片。

### 应用状态机

```mermaid
stateDiagram-v2
    [*] --> checking: 挂载
    checking --> auth: 无有效会话
    checking --> app: token 预热成功
    auth --> app: 登录回调完成
    app --> auth: 退出登录
    app --> checking: 刷新页面
```

`checking` 阶段会**主动预热一次 access token**（`getAccessToken(API_RESOURCE)`）：预热失败即视为未登录。这一步换来了「进入主界面就不会立刻 401」，代价是首屏多等一次 token 读取（通常来自 localStorage，几毫秒）。

---

## 技术栈

| 层 | 选型 | 说明 |
|---|---|---|
| 框架 | React 18.3 | 函数组件 + Hooks，无状态管理库 |
| 构建 | Vite 5 | `base` 由 `CDN_BASE` 注入，产物带 hash |
| 登录 | `@logto/browser` 3 | PKCE 授权码流程，公共客户端 |
| 样式 | 原生 CSS | CSS 变量 + 一个媒体查询 + 暗色方案 |
| 容器 | nginx:alpine | 只做静态托管 + gzip + SPA 回退 |
| 分发 | OSS + CDN | `static-recall.*` 承载 `/assets/*`，`index.html` 回源 |

运行时依赖只有 3 个（react / react-dom / @logto/browser），没有 UI 库、没有请求库、没有格式化库。

---

## 目录结构

```
recall-web/
├── index.html                # 唯一 HTML 入口
├── src/
│   ├── main.jsx              # createRoot + StrictMode
│   ├── App.jsx               # 三个状态、主界面、瀑布流、详情弹层
│   ├── api.js                # fetch 封装：自动取 token、树形错误
│   ├── logto.js              # LogtoClient 单例 + REDIRECT + API_RESOURCE
│   └── styles.css            # 全部样式（含暗色与窄屏）
├── vite.config.js            # CDN_BASE → base
├── nginx.conf                # gzip / 缓存头 / /healthz / SPA 回退
├── Dockerfile                # node:20 构建 → nginx:alpine 托管
├── docker-compose.yml        # 服务器侧 compose（127.0.0.1:8087）
├── dist/                     # 构建产物（已忽略，随流水线生成）
├── .github/workflows/
│   └── deploy.yml            # type: static 的可复用部署
└── .gitignore
```

`dist/` 与 `node_modules/` 在 `.gitignore` 里；`dist` 只是本地 `npm run build` 的落点。

---

## 快速开始

前置：Node.js ≥ 20，一个已注册回调地址的 Logto SPA 应用。

```bash
npm install

# 最小配置（本地开发用，不要提交）
cat > .env.local <<'EOF'
VITE_LOGTO_ENDPOINT=https://auth.example.com/
VITE_LOGTO_APP_ID=<Logto SPA 应用 ID>
VITE_RECALL_API=http://localhost:3000
VITE_RECALL_API_RESOURCE=https://recall.example.com/api
EOF

npm run dev
# → http://localhost:5173
```

本地开发要注意三件事：

1. **回调地址要注册**：Logto 里把 `http://localhost:5173/callback` 加进 Redirect URIs，否则点「登入」会在 Logto 侧直接报 `redirect_uri_mismatch`；
2. **CORS 要对得上**：recall-api 的 `ALLOWED_ORIGINS` 需包含 `http://localhost:5173`；
3. **resource 要一致**：前端 `API_RESOURCE` 与后端 `LOGTO_API_RESOURCE` 必须同值，否则 token audience 校验失败，所有接口 401。

```bash
npm run build      # 产物在 dist/
npm run preview    # 本地预览构建结果
```

---

## 环境变量

**构建期注入**（Vite 只认 `VITE_` 前缀，运行时不可改，改完必须重新构建）：

| 名称 | 必填 | 说明 | 默认值 |
|---|---|---|---|
| `VITE_LOGTO_ENDPOINT` | 否 | Logto 根地址（注意结尾斜杠） | `https://auth.focus.beer/` |
| `VITE_LOGTO_APP_ID` | 是 | Logto SPA 应用 ID（公共客户端） | 代码内占位值，生产必须覆盖 |
| `VITE_RECALL_API` | 否 | 后端基地址 | `https://recall-api.focus.beer` |
| `VITE_RECALL_API_RESOURCE` | 否 | token audience | `https://recall.focus.beer/api` |
| `CDN_BASE` | 否 | 静态资源前缀；非空则 `vite base = ${CDN_BASE}/` | 空（同源） |
| `VITE_RECALL_API`（Docker 构建参数） | 否 | `--build-arg` 覆盖后端地址 | `https://recall-api.focus.beer` |

> `CDN_BASE` 只影响 `index.html` 里引用的 `/assets/*` 绝对路径；> `index.html` 本身仍由源站提供（短缓存），这样发布新版本时不会拿到旧入口。

---

## 数据流与状态

### 保存一条

```
输入框 ──(Ctrl/Cmd+Enter 或「存一条」)──► enqueue()
   │  生成 tempId = Date.now() + random
   ├─► pending 队列插入 {status:'saving'}
   └─► POST /clips（不 await）
          ├─ 成功 → 从队列移除 + clips 置顶 + Toast（可点进详情）
          └─ 失败 → 标记 {status:'error'}，卡片上出现「重试」
```

队列和真实列表在渲染时合并：队列项永远排在最前，其余按 `created_at desc`。这样「正在解析」的内容不会因为列表刷新而消失。

### 搜索

```
onChange → setKeyword → debounce 350ms → load(q) → GET /clips?q=...
```

`load()` 只有一个入口，首屏、搜索、清空搜索都复用它；请求失败时保留旧列表并弹 Toast，不会把界面清空成「加载失败」。

### 错误呈现

`api.js` 的统一封装把非 2xx 转成 `Error(data.error || 'HTTP ' + status)`，组件层只处理 message —— 后端的中文错误（如「登录已过期或无效」）能原样呈现在 Toast 里。

---

## 构建与 CDN

### 两条构建路径

**A. 流水线（生产走这条）**

`deploy.yml` 用 `type: static`，构建命令自己带上 CDN 前缀：

```yaml
with:
  app: recall-web
  type: static
  domain: recall.focus.beer
  build_command: CDN_BASE=https://static-recall.focus.beer npm ci --no-audit --no-fund && CDN_BASE=https://static-recall.focus.beer npm run build
  dist_dir: dist
  node_version: '22'
```

产物里的 `index.html` 引用 `https://static-recall.focus.beer/assets/index-<hash>.js`，源站只托管 `index.html`，带宽压力转移到 CDN。

**B. 镜像（自托管备选）**

```bash
docker build -t recall-web .
docker run --rm -p 8080:80 recall-web
```

`Dockerfile` 是两段式：`node:20-alpine` 里 `npm ci && npm run build`，再把 `dist` 拷进 `nginx:alpine`，`EXPOSE 80`。`docker-compose.yml` 把端口固定绑在 `127.0.0.1:8087`，让 Traefik 做唯一入口。

### 缓存策略

| 资源 | 位置 | 缓存 |
|---|---|---|
| `/assets/*.js`、`/assets/*.css` | CDN / nginx | 30 天，`public, immutable`（文件名带 hash） |
| `index.html` | 源站 | 短缓存，保证发版立即生效 |
| `/healthz` | nginx | `200 ok`，供探活 |

nginx 同时开了 gzip（`text/css`、`application/javascript`、`application/json`、`image/svg+xml`，最小 1024 字节），SPA 回退是 `try_files $uri $uri/ /index.html`。

---

## 部署

```mermaid
flowchart LR
    P["push / main"] --> G["GitHub Actions"]
    G --> B["npm ci + npm run build<br/>CDN_BASE=…"]
    B --> U["上传 dist 到源站"]
    U --> S["源站：index.html"]
    U --> O["OSS → CDN：/assets/*"]
    S --> T["Traefik：recall.focus.beer"]
    O --> T
```

| 项 | 值 |
|---|---|
| 触发 | `push` 到 `main`，或手动 `workflow_dispatch` |
| 流水线 | `focus-infra/.github/workflows/deploy-app.yml@v2` |
| 类型 | `static` |
| 域名 | `recall.focus.beer` |
| 产物 | `dist/` |
| Node | 22 |

静态站没有「回滚命令」：回滚 = 在 GitHub 上 revert 提交后重新跑流水线。CDN 上的旧 hash 文件不会被删除，所以「回滚到旧版本」在缓存层面是安全的。

---

## 排障 FAQ

<details>
<summary><b>点「登入」后 Logto 报 redirect_uri 不匹配</b></summary>

`REDIRECT` 是运行时算的：`${window.location.origin}/callback`。本地 `http://localhost:5173/callback`、生产 `https://recall.focus.beer/callback` 都要在Logto 应用里登记。用 IP 或非默认端口访问时，origin 会变，也必须重新登记。
</details>

<details>
<summary><b>登录成功了，但接口全 401</b></summary>

按顺序核对三处是否同值：

1. 前端 `VITE_RECALL_API_RESOURCE`
2. 后端 `LOGTO_API_RESOURCE`
3. Logto 里的 API Resource 标识

任何一处不一致，`jwtVerify` 的 audience 校验就会失败。另外确认 `VITE_LOGTO_APP_ID`指向的是 **SPA** 类型应用（不是 Native / M2M）。
</details>

<details>
<summary><b>剪贴板提示从不出现</b></summary>

`navigator.clipboard.readText()` 需要安全上下文（HTTPS 或 localhost）+ 用户授权，且部分浏览器要求页面处于聚焦状态。读不到时代码是**静默忽略**的，这是预期行为。另外，同一段内容存过之后会被 `localStorage.recall_clip_seen` 记住，不会重复提示。
</details>

<details>
<summary><b>保存后卡片没出现，只在队列里标红</b></summary>

请求失败了。常见原因：后端 500（数据库写入失败）、网关 402（积分不足，此时后端仍会存原文并返回 200，不会标红）、token 过期（401）。可以把鼠标放到失败卡片上点「重试」；重试复用原始文本。
</details>

<details>
<summary><b>刷新页面后 404</b></summary>

静态托管没有配 SPA 回退。用仓库自带 `nginx.conf`（`try_files ... /index.html`）即可；若走对象存储直出，需要单独配置「404 → index.html」规则。
</details>

<details>
<summary><b>构建产物里 assets 路径还是 /assets/…</b></summary>

`CDN_BASE` 是**构建期**变量，且要在同一条命令里传给 `npm run build`。流水线里两次都要带（`npm ci` 前带一次是为了让 vite 之外的脚本也能读到，属冗余保险）。改完必须重新构建，改运行时环境变量无效。
</details>

### 已知边界

- 没有虚拟列表：单次最多渲染 500 条卡片，再多需要分页或虚拟化；
- 没有离线能力：断网只能等请求失败后重试，没有 Service Worker 缓存；
- 没有冲突合并：多端同时编辑同一条（如删除）以后写入者为准；
- 删除是硬删除，没有回收站；
- 无自动化测试（`api.js` 与 `App.jsx` 都是纯函数式逻辑，补测试成本不高，属未做而非难做）。

---

## 许可与声明

- 代码以 MIT 许可发布，可自由参考与二次开发。
- 仓库内**不含**任何真实密钥或服务器地址；Logto 应用 ID、API 地址等敏感配置通过构建变量或GitHub Secrets 注入，`.env*` 已在 `.gitignore` 中。
- 示例域名、用户名、卡片内容均为占位或脱敏数据。
- 本项目为个人自托管实践，非商业产品。

---

## 🔗 生态导航

<table>
  <tr>
    <td align="center" width="25%"><b>账号</b><br/><a href="https://github.com/zhaomaota97/focus-auth">focus-auth</a></td>
    <td align="center" width="25%"><b>数据</b><br/><a href="https://github.com/zhaomaota97/focus-db">focus-db</a></td>
    <td align="center" width="25%"><b>部署</b><br/><a href="https://github.com/zhaomaota97/focus-infra">focus-infra</a></td>
    <td align="center" width="25%"><b>OTA</b><br/><a href="https://github.com/zhaomaota97/focus-updates">focus-updates</a></td>
  </tr>
  <tr>
    <td align="center"><b>AI 网关</b><br/><a href="https://github.com/zhaomaota97/focus-llm">focus-llm</a></td>
    <td align="center"><b>阅读器 App</b><br/><a href="https://github.com/zhaomaota97/caixin-app">caixin-app</a></td>
    <td align="center"><b>阅读器 Web</b><br/><a href="https://github.com/zhaomaota97/caixin-web">caixin-web</a></td>
    <td align="center"><b>官网</b><br/><a href="https://github.com/zhaomaota97/focus-website">focus-website</a></td>
  </tr>
  <tr>
    <td align="center"><b>Recall API</b><br/><a href="https://github.com/zhaomaota97/recall-api">recall-api</a></td>
    <td align="center"><b>Recall Web</b><br/><a href="https://github.com/zhaomaota97/recall-web">recall-web</a></td>
    <td align="center"><b>Recall App</b><br/><a href="https://github.com/zhaomaota97/recall-app">recall-app</a></td>
    <td align="center"><b>账账包</b><br/><a href="https://github.com/zhaomaota97/voucherledger">voucherledger</a></td>
  </tr>
</table>

<p align="center"><sub>Focus Suite · 自托管 · 统一账号 · 统一部署</sub></p>
