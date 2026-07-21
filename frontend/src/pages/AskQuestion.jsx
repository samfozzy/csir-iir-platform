import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Footer from '../components/Footer.jsx';

const CATEGORIES = [
  ['crop', 'Crop'], ['livestock', 'Livestock'], ['soil', 'Soil'],
  ['pest', 'Pest / Disease'], ['weather', 'Weather'], ['market', 'Market'], ['other', 'Other'],
];

export default function AskQuestion() {
  const navigate = useNavigate();
  const [institutes, setInstitutes] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null);
  const [form, setForm] = useState({ institute_code: '', farmer_name: '', phone: '', location: '', category: 'crop', question: '' });
  const [photo, setPhoto] = useState(null);

  useEffect(() => { fetch('/api/public/institutes').then(r => r.json()).then(setInstitutes).catch(() => {}); }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (photo) fd.append('photo', photo);
      const res = await fetch('/api/public/queries', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Something went wrong.');
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (result) {
    return (
      <div className="relative flex min-h-screen items-center justify-center bg-forest-600 px-4">
        <Footer variant="dark" className="absolute bottom-0 left-0 right-0" />
        <div className="w-full max-w-sm rounded-2xl bg-white p-7 text-center shadow-2xl">
          <img src="/csir-logo.png" alt="CSIR logo" className="mx-auto h-16 w-16 rounded-full bg-white p-1" />
          <p className="mt-4 font-display text-lg font-semibold text-ink">Question received</p>
          <p className="mt-2 text-sm text-slate-500">{result.message}</p>
          <p className="mt-4 rounded-lg bg-forest-50 px-4 py-3 font-mono text-lg font-bold text-forest-600">{result.ref_no}</p>
          <button onClick={() => navigate(`/check-status?ref=${result.ref_no}`)} className="focus-ring mt-4 w-full rounded-lg bg-forest-600 py-2.5 text-sm font-semibold text-white hover:bg-forest-700">
            Check status now
          </button>
          <Link to="/advisories" className="mt-3 block text-xs font-semibold text-slate-500 hover:text-ink">Back to bulletins</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-forest-600 px-4 py-10">
      <Footer variant="dark" className="absolute bottom-0 left-0 right-0" />
      <div className="w-full max-w-md">
        <div className="mb-6 text-center text-white">
          <img src="/csir-logo.png" alt="CSIR logo" className="mx-auto h-14 w-14 rounded-full bg-white p-1" />
          <p className="mt-3 font-display text-xl font-semibold">Ask CSIR a question</p>
          <p className="mt-1 text-sm text-forest-100/80">A crop, livestock, or soil problem? Send it with a photo if you have one.</p>
        </div>
        <form onSubmit={handleSubmit} className="rounded-2xl bg-white p-6 shadow-2xl">
          <div className="space-y-3">
            <select required value={form.institute_code} onChange={e => setForm(f => ({ ...f, institute_code: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none">
              <option value="">Which institute?</option>
              {institutes.map(i => <option key={i.code} value={i.code}>{i.name}</option>)}
            </select>
            <input required placeholder="Your name" value={form.farmer_name} onChange={e => setForm(f => ({ ...f, farmer_name: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            <input required placeholder="Phone number" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            <input placeholder="Location / district" value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none">
              {CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <textarea required rows={4} placeholder="Describe the problem" value={form.question} onChange={e => setForm(f => ({ ...f, question: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Photo (optional)</span>
              <input type="file" accept="image/*" onChange={e => setPhoto(e.target.files[0])} className="focus-ring mt-1.5 w-full rounded-lg border border-dashed border-ink/20 bg-forest-50/50 px-3 py-2 text-sm outline-none" />
            </label>
          </div>

          {error && <p className="mt-3 rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}

          <button type="submit" disabled={saving} className="focus-ring mt-4 w-full rounded-lg bg-forest-600 py-2.5 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">
            {saving ? 'Sending…' : 'Send question'}
          </button>
        </form>
      </div>
    </div>
  );
}
