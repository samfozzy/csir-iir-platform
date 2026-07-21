import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import Footer from '../components/Footer.jsx';

export default function ForceResetPassword() {
  const { clearMustReset, logout } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (next.length < 8) return setError('New password must be at least 8 characters.');
    if (next !== confirm) return setError('Passwords do not match.');
    setSaving(true);
    try {
      await api.patch('/auth/me/password', { current_password: current, new_password: next });
      clearMustReset();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-forest-600 px-4">
      <Footer variant="dark" className="absolute bottom-0 left-0 right-0" />
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center text-white">
          <img src="/csir-logo.png" alt="CSIR logo" className="mx-auto h-16 w-16 rounded-full bg-white p-1 shadow-lg" />
          <p className="mt-3 font-display text-xl font-semibold">Set a new password</p>
          <p className="mt-1 text-sm text-forest-100/80">You're using a temporary password. Choose a permanent one to continue.</p>
        </div>
        <form onSubmit={handleSubmit} className="rounded-2xl bg-white p-7 shadow-2xl">
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">Current (temporary) password</label>
          <input type="password" required value={current} onChange={e => setCurrent(e.target.value)} className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none" />

          <label className="mt-4 block text-xs font-semibold uppercase tracking-wide text-slate-500">New password</label>
          <input type="password" required value={next} onChange={e => setNext(e.target.value)} className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none" />

          <label className="mt-4 block text-xs font-semibold uppercase tracking-wide text-slate-500">Confirm new password</label>
          <input type="password" required value={confirm} onChange={e => setConfirm(e.target.value)} className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none" />

          {error && <p className="mt-3 rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}

          <button type="submit" disabled={saving} className="focus-ring mt-6 w-full rounded-lg bg-forest-600 py-2.5 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">
            {saving ? 'Saving…' : 'Set password and continue'}
          </button>
          <button type="button" onClick={logout} className="focus-ring mt-3 w-full text-xs font-semibold text-slate-500 hover:text-ink">Sign out instead</button>
        </form>
      </div>
    </div>
  );
}
