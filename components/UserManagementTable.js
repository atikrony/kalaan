'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { deleteUser, updateUser } from '@/app/actions';
import { act } from '@/lib/act';
import Icon from './Icon';
import Modal from './Modal';

export default function UserManagementTable({ users }) {
  const router = useRouter();
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [del, setDel] = useState(null); // list of users waiting for delete confirmation
  const [picked, setPicked] = useState(() => new Set());

  const isProtected = (user) => user.protected || user.username === 'sysad';
  const deletable = users.filter((user) => !isProtected(user));
  const pickedUsers = deletable.filter((user) => picked.has(user.username));
  const allPicked = deletable.length > 0 && pickedUsers.length === deletable.length;

  function toggle(username) {
    setPicked((s) => { const n = new Set(s); n.has(username) ? n.delete(username) : n.add(username); return n; });
  }

  async function save(username, patch) {
    setBusy(username);
    setErr('');
    try {
      await act(updateUser(username, patch));
      router.refresh();
      return true;
    } catch (e) {
      setErr(e.message || 'Could not update user.');
      return false;
    } finally {
      setBusy('');
    }
  }

  async function confirmDelete() {
    setBusy('delete');
    setErr('');
    try {
      await act(deleteUser(del.map((user) => user.username)));
      setPicked((s) => { const n = new Set(s); del.forEach((user) => n.delete(user.username)); return n; });
      setDel(null);
      router.refresh();
    } catch (e) {
      setErr(e.message || 'Could not delete user.');
    } finally {
      setBusy('');
    }
  }

  const envCount = del ? del.filter((user) => user.envBacked).length : 0;

  return (
    <section className="card">
      {deletable.length > 0 && (
        <div className="toolbar" style={{ borderBottom: 0 }}>
          <span className="mute">{pickedUsers.length ? `${pickedUsers.length} selected` : 'Tick users to delete several at once'}</span>
          <span className="sp" />
          <button type="button" className="btn danger sm" disabled={!pickedUsers.length || !!busy}
            onClick={() => { setErr(''); setDel(pickedUsers); }}><Icon n="trash" size="sm" />Delete selected</button>
        </div>
      )}
      {err && !del && <div className="err" role="alert" style={{ margin: 16 }}>{err}</div>}
      <div className="tbl-wrap"><table>
        <thead><tr>
          <th style={{ width: 32 }}>{deletable.length > 0 && <input type="checkbox" aria-label="Select all users" checked={allPicked}
            onChange={() => setPicked(allPicked ? new Set() : new Set(deletable.map((user) => user.username)))} />}</th>
          <th>User</th><th>Role</th><th>Status</th><th>Reset password</th><th className="r">Access</th>
        </tr></thead>
        <tbody>{users.map((user) => {
          const protectedUser = isProtected(user);
          const active = user.active !== false;
          const isBusy = busy === user.username || busy === 'delete';
          return (
            <tr key={user.username}>
              <td>{!protectedUser && <input type="checkbox" aria-label={`Select ${user.username}`}
                checked={picked.has(user.username)} onChange={() => toggle(user.username)} disabled={isBusy} />}</td>
              <td><a href={`/logs?user=${encodeURIComponent(user.username)}`} className="strong">{user.name || user.username}</a>
                <div className="mute" style={{ fontSize: 12 }}>@{user.username} · {user.source}</div></td>
              <td>{protectedUser
                ? <span className={`badge ${user.role === 'admin' ? 'b-violet' : 'b-blue'}`}>{user.role}</span>
                : <select aria-label={`Role for ${user.username}`} value={user.role} disabled={isBusy}
                    onChange={(e) => save(user.username, { role: e.target.value })}>
                    <option value="moderator">Moderator</option><option value="admin">Admin</option>
                  </select>}</td>
              <td><span className={`badge ${active ? 'b-green' : 'b-red'}`}>{active ? 'Active' : 'Disabled'}</span></td>
              <td>{protectedUser
                ? <span className="mute">Managed separately</span>
                : <form className="row" style={{ gap: 6, flexWrap: 'nowrap' }} onSubmit={async (e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    const password = String(new FormData(form).get('password') || '');
                    if (await save(user.username, { password })) form.reset();
                  }}>
                    <input name="password" type="password" placeholder="New password" minLength={4} required
                      disabled={isBusy} style={{ width: 160, minHeight: 34 }} />
                    <button className="btn ghost sm" disabled={isBusy}>Set</button>
                  </form>}</td>
              <td className="r nowrap">
                {!protectedUser && <>
                  <button type="button" className={`btn sm ${active ? 'danger' : 'okb'}`} disabled={isBusy}
                    onClick={() => save(user.username, { active: !active })}>{active ? 'Disable' : 'Enable'}</button>{' '}
                  <button type="button" className="btn danger sm" disabled={isBusy}
                    onClick={() => { setErr(''); setDel([user]); }}><Icon n="trash" size="sm" />Delete</button>
                </>}
              </td>
            </tr>
          );
        })}</tbody>
      </table>{!users.length && <div className="empty">No team members yet.</div>}</div>

      {del && <Modal size="sm" title={del.length > 1 ? `Delete ${del.length} users?` : 'Delete user?'} onClose={() => !busy && setDel(null)}
        foot={<>{err && <span className="err">{err}</span>}<span className="sp" />
          <button type="button" className="btn ghost" onClick={() => setDel(null)} disabled={!!busy}>Cancel</button>
          <button type="button" className="btn danger" onClick={confirmDelete} disabled={!!busy}>
            <Icon n="trash" size="sm" />{busy ? 'Deleting…' : del.length > 1 ? `Delete ${del.length} users` : 'Delete user'}
          </button></>}>
        <div className="err" style={{ marginBottom: 12 }}><b>Permanent:</b> the account is removed from the database and signed out immediately. This cannot be undone.</div>
        {del.length === 1
          ? <p style={{ margin: 0 }}>Delete <b>{del[0].name || del[0].username}</b> (@{del[0].username})?</p>
          : <ul style={{ margin: 0, paddingLeft: 18 }}>{del.map((user) => <li key={user.username}><b>{user.name || user.username}</b> (@{user.username})</li>)}</ul>}
        {envCount > 0 && <p className="mute" style={{ marginBottom: 0 }}>
          {del.length === 1 ? 'This account is' : envCount === 1 ? '1 of these accounts is' : `${envCount} of these accounts are`} also listed in Vercel's USERS environment variable.
          {envCount === 1 ? ' It is' : ' They are'} blocked and hidden here; remove {envCount === 1 ? 'it' : 'them'} from that variable as well to clean it up.</p>}
      </Modal>}
    </section>
  );
}
