import React, { useState, useEffect, useCallback, useRef } from 'react';
import * as api from './api';
import { logto, REDIRECT } from './logto';

const fmtDate = (ts, full = false) => {
  try {
    const d = new Date(ts);
    return (full ? d.toLocaleString('zh-CN') : d.toLocaleDateString('zh-CN')).replace(/\//g, '.');
  } catch { return ''; }
};

// ───────────────────────── 登录 / 注册 ─────────────────────────
function Auth({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const u = username.trim();
    if (!u || !password) { setErr('请填写用户名与密码'); return; }
    if (mode === 'register' && password.length < 8) { setErr('密码需至少 8 位'); return; }
    setBusy(true); setErr('');
    try {
      const user = mode === 'login' ? await api.login(u, password) : await api.register(u, password);
      onLogin(user);
    } catch (e) {
      setErr(e.message || (mode === 'login' ? '用户名或密码有误' : '注册失败'));
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="auth-header">
          <h1 className="brand">Recall</h1>
          <p className="auth-sub">{mode === 'login' ? '读过的会忘，留着的不会。' : '初次见面，请多关照。'}</p>
        </div>
        <input className="line-input" placeholder="用户名" value={username} autoCapitalize="none"
          onChange={(e) => setUsername(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} />
        <input className="line-input" type="password" placeholder="密码" value={password}
          onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} />
        <div className="err">{err}</div>
        <button className="btn-primary" disabled={busy} onClick={submit}>
          {busy ? '…' : mode === 'login' ? '登 入' : '注 册'}
        </button>
        <button className="btn-toggle" disabled={busy}
          onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setErr(''); }}>
          {mode === 'login' ? '没有账号？去注册' : '已有账号？去登入'}
        </button>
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
  const [saving, setSaving] = useState(false);
  const [active, setActive] = useState(null);
  const [toast, setToast] = useState('');
  const searchTimer = useRef(null);

  const load = useCallback(async (q = '') => {
    setLoading(true);
    try { setClips(await api.listClips(q)); }
    catch (e) { setToast(e.message || '加载失败'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(''); }, [load]);

  const onSearch = (v) => {
    setKeyword(v);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => load(v.trim()), 350);
  };

  const save = async () => {
    const t = text.trim();
    if (!t || saving) return;
    setSaving(true);
    try {
      const clip = await api.saveClip(t);
      setText('');
      if (clip) { setClips((cs) => [clip, ...cs]); flash('「' + (clip.parsed?.title || '新内容') + '」'); }
    } catch (e) { flash(e.message || '记录不成功'); }
    finally { setSaving(false); }
  };

  const remove = async (id) => {
    try { await api.deleteClip(id); setClips((cs) => cs.filter((c) => c.id !== id)); setActive(null); }
    catch { flash('操作失败'); }
  };

  const flash = (m) => { setToast(m); setTimeout(() => setToast(''), 2200); };

  return (
    <div className="app">
      <header className="topbar">
        <h1 className="brand sm">Recall</h1>
        <input className="search" placeholder="搜索标题、摘要、关键词…" value={keyword} onChange={(e) => onSearch(e.target.value)} />
        <div className="who">
          <span className="who-name">{user.username}</span>
          <button className="btn-text" onClick={onLogout}>拂衣去</button>
        </div>
      </header>

      <div className="composer">
        <textarea className="composer-input" placeholder="记一笔…（粘贴一段文字，自动解析收录）" value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') save(); }} />
        <div className="composer-foot">
          <span className="hint">⌘/Ctrl + Enter 保存</span>
          <button className="btn-primary sm" disabled={saving || !text.trim()} onClick={save}>{saving ? '解析中…' : '保 存'}</button>
        </div>
      </div>

      <main className="list">
        {loading ? (
          <div className="empty">载入中…</div>
        ) : clips.length === 0 ? (
          <div className="empty">{keyword ? '没有匹配的记录' : '还没有收录。粘贴一段文字，记下第一笔。'}</div>
        ) : (
          clips.map((c) => {
            const p = c.parsed || {};
            return (
              <div key={c.id} className="card" onClick={() => setActive(c)}>
                <div className="card-top">
                  <span className="chip">{p.type || '未卜'}</span>
                  <span className="card-date">{fmtDate(c.created_at)}</span>
                </div>
                <div className="card-title">{p.title || '无题'}</div>
                <div className="card-summary">{p.summary || '…'}</div>
              </div>
            );
          })
        )}
      </main>

      {active && <Detail clip={active} onClose={() => setActive(null)} onDelete={remove} />}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

// ───────────────────────── 根（混合登录：已登 Logto 则静默免登，否则显示表单）─────────────────────────
export default function App() {
  const [phase, setPhase] = useState('checking'); // checking | auth | app
  const [user, setUser] = useState(null);

  useEffect(() => {
    (async () => {
      const params = new URLSearchParams(window.location.search);
      // 静默 SSO 跳转回来：带 code → 换 token 进入；带 error（无会话）→ 显示表单
      if (params.has('code') && params.has('state')) {
        try {
          await logto.handleSignInCallback(window.location.href);
          const idToken = await logto.getIdToken();
          const u = await api.ssoLogin(idToken);
          sessionStorage.removeItem('recall_consent_retry');
          window.history.replaceState({}, '', '/');
          setUser(u); setPhase('app'); return;
        } catch {
          window.history.replaceState({}, '', '/'); setPhase('auth'); return;
        }
      }
      if (params.has('error')) {
        const err = params.get('error');
        window.history.replaceState({}, '', '/');
        // 有会话但 recall-web 尚未授权(consent_required)：用普通流程再跳一次自动授权
        //（第一方应用无感 302，不弹界面），授权后即可拿到 code 免登；只重试一次防循环。
        if (err === 'consent_required' && !sessionStorage.getItem('recall_consent_retry')) {
          sessionStorage.setItem('recall_consent_retry', '1');
          try { await logto.signIn({ redirectUri: REDIRECT }); return; } catch { /* 落表单 */ }
        }
        setPhase('auth'); return; // login_required（无会话）或已重试 → 显示表单
      }
      // 已有 recall 登录态（表单或上次 SSO）
      const existing = api.loadSession();
      if (existing) { setUser(existing); setPhase('app'); return; }
      // 静默探测 Logto 会话（prompt=none，不弹界面）。用时间窗防抖：8s 内不重复触发
      // （避免来回跳转循环），超过则允许重试——这样"先在别处登录再回来"能再次探测到会话。
      const last = Number(sessionStorage.getItem('recall_silent_ts') || 0);
      if (Date.now() - last > 8000) {
        sessionStorage.setItem('recall_silent_ts', String(Date.now()));
        try { await logto.signIn({ redirectUri: REDIRECT, prompt: 'none' }); return; } catch { /* 落到表单 */ }
      }
      setPhase('auth');
    })();
  }, []);

  if (phase === 'checking') return <div className="splash">正在检查登录…</div>;
  if (phase === 'auth') return <Auth onLogin={(u) => { setUser(u); setPhase('app'); }} />;
  return <Main user={user} onLogout={() => { api.logout(); setUser(null); setPhase('auth'); }} />;
}
