import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Footer from '../components/Footer.jsx';

const CATEGORY_LABELS = {
  crop: 'Crop', livestock: 'Livestock', soil: 'Soil', weather: 'Weather',
  pest_alert: 'Pest Alert', market: 'Market', general: 'General',
};

export default function PublicAdvisories() {
  const [items, setItems] = useState(null);
  const [institutes, setInstitutes] = useState([]);
  const [category, setCategory] = useState('');
  const [institute, setInstitute] = useState('');

  useEffect(() => { fetch('/api/public/institutes').then(r => r.json()).then(setInstitutes).catch(() => {}); }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (institute) params.set('institute', institute);
    fetch(`/api/public/advisories?${params.toString()}`).then(r => r.json()).then(setItems).catch(() => setItems([]));
  }, [category, institute]);

  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-ink/10 bg-forest-600 px-6 py-8 text-white">
        <div className="mx-auto max-w-4xl">
          <div className="flex items-center gap-3">
            <img src="/csir-logo.png" alt="CSIR logo" className="h-12 w-12 rounded-full bg-white p-0.5" />
            <div>
              <p className="font-display text-xl font-semibold">CSIR Farmer &amp; Industry Advisory Bulletins</p>
              <p className="text-sm text-forest-100/80">Council for Scientific and Industrial Research, Ghana</p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-3 text-sm">
            <Link to="/ask" className="rounded-lg bg-ochre-400 px-4 py-2 font-semibold text-ink hover:bg-ochre-100">Ask a question &rarr;</Link>
            <Link to="/check-status" className="rounded-lg border border-white/30 px-4 py-2 font-semibold text-white hover:bg-white/10">Check a reply &rarr;</Link>
            <Link to="/catalog" className="rounded-lg border border-white/30 px-4 py-2 font-semibold text-white hover:bg-white/10">Innovation catalog &rarr;</Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-8">
        <div className="mb-6 flex flex-wrap gap-3">
          <select value={category} onChange={e => setCategory(e.target.value)} className="focus-ring rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm outline-none">
            <option value="">All categories</option>
            {Object.entries(CATEGORY_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <select value={institute} onChange={e => setInstitute(e.target.value)} className="focus-ring rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm outline-none">
            <option value="">All institutes</option>
            {institutes.map(i => <option key={i.code} value={i.code}>{i.name}</option>)}
          </select>
        </div>

        {!items ? (
          <p className="text-sm text-slate-500">Loading&hellip;</p>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-ink/15 bg-white/50 px-6 py-10 text-center">
            <p className="font-display text-base font-semibold text-ink">No bulletins yet</p>
          </div>
        ) : (
          <div className="space-y-4">
            {items.map(item => (
              <div key={item.id} className="rounded-2xl border border-ink/10 bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-display text-base font-semibold text-ink">{item.title}</p>
                  <span className="shrink-0 rounded-full bg-ochre-100 px-2.5 py-1 text-xs font-semibold text-ochre-600">{CATEGORY_LABELS[item.category]}</span>
                </div>
                <p className="mt-2 whitespace-pre-line text-sm text-ink/80">{item.content}</p>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-ink/5 pt-3 text-xs text-slate-500">
                  <span>{item.institute_name}</span>
                  <span>{new Date(item.published_at.replace(' ', 'T') + 'Z').toLocaleDateString('en-GB')}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
      <Footer className="mx-6" />
    </div>
  );
}
