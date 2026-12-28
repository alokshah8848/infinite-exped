import { useState } from 'react';
import { api } from '../api.js';

export default function Account({ user }) {
  const [msg, setMsg] = useState(null), [busy, setBusy] = useState(false), [show, setShow] = useState(false);
  async function save(e) {
    e.preventDefault(); const form = e.currentTarget, v = Object.fromEntries(new FormData(form)); setMsg(null);
    if (v.next !== v.again) return setMsg({ text: 'The two new passwords are not the same.' });
    setBusy(true);
    try { await api('/auth/password', { method: 'POST', body: { current: v.current, next: v.next } }); form.reset(); setMsg({ ok: true, text: 'Password changed. Any other device has been signed out.' }); }
    catch (x) { setMsg({ text: x.message }); }
    setBusy(false);
  }
  const type = show ? 'text' : 'password';
  return (<><div className="bar"><h1>Account</h1></div><p className="muted">You are signed in as {user.email}.</p>
    <form className="form narrow" onSubmit={save}><input type="text" name="username" autoComplete="username" value={user.email} readOnly hidden />
      <label>Current password<input name="current" type={type} required autoComplete="current-password" /></label>
      <label>New password<input name="next" type={type} required minLength={12} autoComplete="new-password" /><small>At least 12 characters. Three or four unrelated words work well.</small></label>
      <label>New password again<input name="again" type={type} required autoComplete="new-password" /></label>
      <label className="check"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />Show passwords</label>
      {msg && <p className={msg.ok ? 'ok' : 'error'} role={msg.ok ? 'status' : 'alert'}>{msg.text}</p>}<button className="btn" disabled={busy}>{busy ? 'Changing' : 'Change password'}</button></form></>);
}
