import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import Footer from '../components/Footer.jsx';

export default function CheckStatus() {
  const [params] = useSearchParams();
  const [ref, setRef] = useState(params.get('ref') || '');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function check(e) {
    if (e) e.preventDefault();
    if (!ref) return;
    setLoading(true); setError(''); setResult(null);
    try {
      const res = await fetch(`/api/public/queries/${encodeURIComponent(ref)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Not found.');
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { if (params.get('ref')) check(); }, []); // eslint-disable-line

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-forest-600 px-4">
      <Footer variant="dark" className="absolute bottom-0 left-0 right-0" />
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center text-white">
          <img src="/csir-logo.png" alt="CSIR logo" className="mx-auto h-14 w-14 rounded-full bg-white p-1" />
          <p className="mt-3 font-display text-xl font-semibold">Check your reply</p>
        </div>
        <form onSubmit={check} className="rounded-2xl bg-white p-6 shadow-2xl">
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">Reference number</label>
          <input value={ref} onChange={e => setRef(e.target.value)} placeholder="e.g. Q-2026-00001" className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none" />
          <button disabled={loading} className="focus-ring mt-3 w-full rounded-lg bg-forest-600 py-2.5 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">
            {loading ? 'Checking…' : 'Check'}
          </button>

          {error && <p className="mt-3 rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}

          {result && (
            <div className="mt-4 border-t border-ink/10 pt-4">
              <p className="text-sm text-slate-500">Your question:</p>
              <p className="mt-1 text-sm text-ink">{result.question}</p>
              {result.status === 'answered' ? (
                <>
                  <p className="mt-3 text-sm font-semibold text-forest-600">Reply:</p>
                  <p className="mt-1 rounded-lg bg-forest-50 p-3 text-sm text-ink">{result.response_text}</p>
                </>
              ) : (
                <p className="mt-3 rounded-lg bg-ochre-100 px-3 py-2 text-sm text-ochre-600">Not answered yet — please check back later.</p>
              )}
            </div>
          )}
        </form>
        <Link to="/advisories" className="mt-4 block text-center text-xs font-semibold text-forest-100/80 hover:text-white">Back to bulletins</Link>
      </div>
    </div>
  );
}
