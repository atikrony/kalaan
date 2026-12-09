'use client';
import { useActionState } from 'react';
import { addUser } from '@/app/actions';
import Icon from './Icon';

// Calls the server action, but never lets a failure (network, server crash, or a page left open
// across a redeploy) fall through to Next's generic "An error occurred" screen: show the real reason.
async function submit(prev, fd) {
  const values = { username: String(fd.get('username') || ''), name: String(fd.get('name') || ''), role: String(fd.get('role') || 'moderator'), t: Date.now() };
  try {
    const res = await addUser(prev, fd);
    return res || { err: 'No response from the server. Please try again.', values };
  } catch (e) {
    const msg = String(e?.message || '');
    const stale = /server action|deployment/i.test(msg);
    return {
      err: stale ? 'This page is out of date after an update. Reload the page and try again.'
        : !navigator.onLine ? 'You appear to be offline. Check the connection and try again.'
        : `Could not add the user: ${msg || 'the server did not respond'}. Reload the page and try again.`,
      values,
    };
  }
}

export default function UserCreateForm() {
  const [res, action, busy] = useActionState(submit, null);
  const v = res?.err ? res.values || {} : {};
  return (
    <form action={action} className="toolbar" style={{ borderBottom: 0 }} key={res ? JSON.stringify(res) : 'new'}>
      <input name="username" placeholder="Username" required autoCapitalize="none" defaultValue={v.username} />
      <input name="name" placeholder="Full name" defaultValue={v.name} />
      <input name="password" type="password" placeholder="Password" required minLength={4} autoComplete="new-password" />
      <select name="role" defaultValue={v.role || 'moderator'}><option value="moderator">Moderator</option><option value="admin">Admin</option></select>
      {res?.err && <div className="err" role="alert">{res.err}</div>}
      {res?.ok && <div className="ok" role="status">{res.ok}</div>}
      <button className="btn sm" disabled={busy}><Icon n="plus" size="sm" />{busy ? 'Adding…' : 'Add user'}</button>
    </form>
  );
}
