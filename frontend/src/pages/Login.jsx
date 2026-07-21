import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Footer from '../components/Footer.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-forest-600 px-4">
      <Footer variant="dark" className="absolute bottom-0 left-0 right-0" />
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center text-white">
          <img src="/csir-logo.png" alt="CSIR logo" className="mx-auto h-20 w-20 rounded-full bg-white p-1 shadow-lg" />
          <p className="mt-3 font-display text-2xl font-semibold">CSIR &ndash; IIR</p>
          <p className="mt-1 text-sm text-forest-100/80">Fund Requisition &amp; Retirement Platform</p>
        </div>
        <form onSubmit={handleSubmit} className="rounded-2xl bg-white p-7 shadow-2xl">
          <h1 className="font-display text-lg font-semibold text-ink">Sign in</h1>
          <p className="mt-1 text-sm text-slate-500">Use your institute email and staff password.</p>

          <label className="mt-5 block text-xs font-semibold uppercase tracking-wide text-slate-500">Email</label>
          <input
            type="email" required autoFocus value={email} onChange={e => setEmail(e.target.value)}
            className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none"
            placeholder="you@csir-iir.gov.gh"
          />

          <label className="mt-4 block text-xs font-semibold uppercase tracking-wide text-slate-500">Password</label>
          <input
            type="password" required value={password} onChange={e => setPassword(e.target.value)}
            className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none"
            placeholder="&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;"
          />

          {error && <p className="mt-3 rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}

          <button
            type="submit" disabled={loading}
            className="focus-ring mt-6 w-full rounded-lg bg-forest-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-forest-700 disabled:opacity-60"
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}
