import React, { useState, useEffect, useCallback, useRef } from 'react';
import * as api from './api';
import { logto, REDIRECT, API_RESOURCE } from './logto';

const fmtDate = (ts, full = false) => {
  try {
    const d = new Date(ts);
    return (full ? d.toLocaleString('zh-CN') : d.toLocaleDateString('zh-CN')).replace(/\//g, '.');
  } catch { return ''; }
};

// ───────────────────────── 登录（Logto 统一账号）─────────────────────────
function Auth({ onLogin }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      await logto.signIn({ redirectUri: REDIRECT });
    } catch (e) {
      setErr(e.message || '打开登录页失败');
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="auth-header">
          <h1 className="brand">Recall</h1>
          <p className="auth-sub">读过的会忘，留着的不会。</p>
        </div>
        <div className="err">{err}</div>
        <button className="btn-primary" disabled={busy} onClick={submit}>
          {busy ? '正在打开登录页…' : '登 入'}
        </button>
        <p className="auth-hint">与 focus.beer 其他应用共用同一套账号</p>
      </div>
    </div>
  );
}

// ───────────────────────── 详情弹层 ─────────────────────────
function Detail({ clip, onClose, onDelete }) {
  const p = clip.parsed || {};
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="detail" onClick={(e) => e.stopPropagation()}>
        <div className="detail-top">
          <span className="chip">{p.type || '未卜'}</span>
          <span className="detail-date">{fmtDate(clip.created_at, true)}</span>
        </div>
        <h2 className="detail-title">{p.title || '无题'}</h2>
        {!!p.summary && <p className="detail-summary">{p.summary}</p>}
        {!!(p.keywords && p.keywords.length) && (
          <div className="tags">{p.keywords.map((k, i) => <span key={i} className="tag">{k}</span>)}</div>
        )}
        <div className="raw">{clip.raw_text}</div>
        <div className="detail-actions">
          <button className="btn-text danger" onClick={() => onDelete(clip.id)}>删除</button>
          <button className="btn-text" onClick={onClose}>关闭</button>
        </div>
      </div>
    </div>
  );
}

// ───────────────────────── 主界面 ─────────────────────────
function Main({ user, onLogout }) {
  const [clips, setClips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState('');
  const [text, setText] = useState('');
  const [active, setActive] = useState(null);
  const [toast, setToast] = useState(null);     // { text, clip? }
  const [pending, setPending] = useState([]);   // [{ tempId, text, status:'saving'|'error', error }]
  const [clipPrompt, setClipPrompt] = useState(null); // { text } 检测到的剪贴板内容（询问是否收录）
  const searchTimer = useRef(null);
  const toastTimer = useRef(null);
  const feedRef = useRef(null);
  const [cols, setCols] = useState(3); // 瀑布流列数，按容器宽度自适应

  // 按容器宽度计算列数（目标列宽 ~250px）
  useEffect(() => {
    const el = feedRef.current;
    if (!el) return;
    const compute = () => setCols(Math.max(1, Math.min(5, Math.floor(el.clientWidth / 250))));
    compute();
    const ro = new ResizeObserver(compute);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const flash = (t) => {
    setToast(t);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  };

  const load = useCallback(async (q = '') => {
    setLoading(true);
    try { setClips(await api.listClips(q)); }
    catch (e) { flash({ text: e.message || '加载失败' }); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(''); }, [load]);

  const onSearch = (v) => {
    setKeyword(v);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => load(v.trim()), 350);
  };

  // 非阻塞保存：入队 → 后台解析 → 完成则出队+置顶+可点气泡跳详情；失败标红可重试（与 app 一致）
  const runSave = useCallback(async (tempId, raw) => {
    setPending((q) => q.map((it) => (it.tempId === tempId ? { ...it, status: 'saving', error: undefined } : it)));
    try {
      const clip = await api.saveClip(raw);
      setPending((q) => q.filter((it) => it.tempId !== tempId));
      if (clip) {
        setClips((cs) => [clip, ...cs]);
        flash({ text: '「' + (clip.parsed?.title || '新内容') + '」已收录', clip });
      }
    } catch (e) {
      setPending((q) => q.map((it) => (it.tempId === tempId ? { ...it, status: 'error', error: e.message } : it)));
    }
  }, []);

  const enqueue = (t) => {
    const tempId = String(Date.now()) + Math.random().toString(36).slice(2, 6);
    setPending((q) => [{ tempId, text: t, status: 'saving' }, ...q]);
    runSave(tempId, t); // 不等待
  };
  const save = () => {
    const t = text.trim();
    if (!t) return;
    setText('');
    enqueue(t);
  };

  const remove = async (id) => {
    try { await api.deleteClip(id); setClips((cs) => cs.filter((c) => c.id !== id)); setActive(null); }
    catch { flash({ text: '操作失败' }); }
  };

  // 自动嗅探剪贴板（与 app 一致的思路）：标签页获得焦点时尝试读取，有新内容且输入框为空则带入。
  // Web 剪贴板需权限/聚焦，读不到时静默忽略。
  useEffect(() => {
    const KEY = 'recall_clip_seen';
    const sniff = async () => {
      if (document.visibilityState !== 'visible' || !navigator.clipboard?.readText) return;
      try {
        const t = (await navigator.clipboard.readText())?.trim();
        if (!t) return;
        let seen = '';
        try { seen = localStorage.getItem(KEY) || ''; } catch { /* ignore */ }
        if (t === seen) return;
        try { localStorage.setItem(KEY, t); } catch { /* ignore */ }
        setClipPrompt({ text: t }); // 弹询问条，不塞输入框
      } catch { /* 无权限/未聚焦：静默 */ }
    };
    window.addEventListener('focus', sniff);
    document.addEventListener('visibilitychange', sniff);
    sniff();
    return () => { window.removeEventListener('focus', sniff); document.removeEventListener('visibilitychange', sniff); };
  }, []);

  return (
    <div className="app">
      <header className="topbar">
        <h1 className="brand sm">Recall</h1>
        <input className="search" placeholder="搜索标题、摘要、关键词…" value={keyword} onChange={(e) => onSearch(e.target.value)} />
        <div className="who">
          <span className="who-name">{user.username}</span>
          <button className="btn-text" onClick={onLogout}>退出登录</button>
        </div>
      </header>

      <main className="feed" ref={feedRef}>
        {clipPrompt && (
          <div className="clip-prompt">
            <div className="clip-prompt-body">
              <span className="clip-prompt-label">检测到剪贴板内容</span>
              <span className="clip-prompt-text">{clipPrompt.text.slice(0, 140)}</span>
            </div>
            <div className="clip-prompt-actions">
              <button className="btn-primary sm" onClick={() => { enqueue(clipPrompt.text); setClipPrompt(null); }}>存一条</button>
              <button className="btn-text" onClick={() => setClipPrompt(null)}>忽略</button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="empty">载入中…</div>
        ) : clips.length === 0 && pending.length === 0 ? (
          <div className="empty">{keyword ? '没有匹配的记录' : '还没有收录。在下方记下第一笔。'}</div>
        ) : (
          (() => {
            // 队列在前 + 收录卡片，轮询分配到各列：阅读顺序左→右、余数靠左、内容高度不一形成参差
            const items = [];
            pending.forEach((p) => items.push(
              <div key={'p-' + p.tempId} className={'card pending' + (p.status === 'error' ? ' err' : '')}>
                <div className="card-top">
                  <span className="chip">{p.status === 'error' ? '保存失败' : '解析中…'}</span>
                  {p.status === 'error' && <button className="btn-text" onClick={() => runSave(p.tempId, p.text)}>重试</button>}
                </div>
                <div className="card-summary">{p.text.slice(0, 90)}</div>
              </div>,
            ));
            clips.forEach((c) => {
              const p = c.parsed || {};
              items.push(
                <div key={c.id} className="card" onClick={() => setActive(c)}>
                  <div className="card-top">
                    <span className="chip">{p.type || '未卜'}</span>
                    <span className="card-date">{fmtDate(c.created_at)}</span>
                  </div>
                  <div className="card-title">{p.title || '无题'}</div>
                  {!!p.summary && <div className="card-summary">{p.summary}</div>}
                  {!!(p.keywords && p.keywords.length) && (
                    <div className="card-tags">{p.keywords.slice(0, 4).map((k, i) => <span key={i} className="card-tag">{k}</span>)}</div>
                  )}
                </div>,
              );
            });
            const columns = Array.from({ length: cols }, () => []);
            items.forEach((node, i) => columns[i % cols].push(node));
            return (
              <div className="grid">
                {columns.map((col, ci) => <div className="grid-col" key={ci}>{col}</div>)}
              </div>
            );
          })()
        )}
      </main>

      <div className="composer">
        {toast && (
          <div className={'toast' + (toast.clip ? ' clickable' : '')}
            onClick={() => { if (toast.clip) { setActive(toast.clip); setToast(null); } }}>
            {toast.text}
          </div>
        )}
        <div className="composer-bar">
          <textarea className="composer-input" placeholder="看过的会忘，留着的不会" value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') save(); }} />
          <div className="composer-actions">
            {pending.length > 0 && <span className="queue-badge">{pending.length} 条处理中</span>}
            <button className="btn-primary sm" disabled={!text.trim()} onClick={save}>存一条</button>
          </div>
        </div>
      </div>

      {active && <Detail clip={active} onClose={() => setActive(null)} onDelete={remove} />}
    </div>
  );
}

// ───────────────────────── 根（Logto PKCE：未登录显示登录页，登录后进主界面）─────────────────────────
export default function App() {
  const [phase, setPhase] = useState('checking'); // checking | auth | app
  const [user, setUser] = useState(null);

  useEffect(() => {
    (async () => {
      const params = new URLSearchParams(window.location.search);
      const onCallback = window.location.pathname === '/callback' || (params.has('code') && params.has('state'));

      try {
        if (onCallback) {
          await logto.handleSignInCallback(window.location.href);
          window.history.replaceState({}, '', '/');
        } else if (params.has('error')) {
          window.history.replaceState({}, '', '/');
        }

        if (logto.isAuthenticated()) {
          // 预热一次 access token（resource scoped），失败就当未登录
          await logto.getAccessToken(API_RESOURCE);
          const claims = await logto.getIdTokenClaims().catch(() => ({}));
          setUser({ username: claims?.name || claims?.username || claims?.email || '已登录' });
          setPhase('app');
          return;
        }
      } catch (e) {
        console.warn('登录态检查失败：', e?.message || e);
      }
      setPhase('auth');
    })();
  }, []);

  if (phase === 'checking') return <div className="splash">正在检查登录…</div>;
  if (phase === 'auth') return <Auth onLogin={(u) => { setUser(u); setPhase('app'); }} />;
  return (
    <Main
      user={user}
      onLogout={async () => {
        try { await logto.signOut(REDIRECT); } catch { /* 忽略 */ }
        setUser(null);
        setPhase('auth');
      }}
    />
  );
}
