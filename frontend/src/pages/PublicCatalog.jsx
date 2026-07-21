import { useEffect, useState } from 'react';
import { api } from '../api.js';
import Footer from '../components/Footer.jsx';

const CATEGORY_LABELS = {
  patent: 'Patent', utility_model: 'Utility Model', trademark: 'Trademark',
  copyright: 'Copyright', trade_secret: 'Trade Secret', know_how: 'Know-How',
};

export default function PublicCatalog() {
  const [items, setItems] = useState(null);
  const [institutes, setInstitutes] = useState([]);
  const [category, setCategory] = useState('');
  const [institute, setInstitute] = useState('');

  useEffect(() => {
    fetch('/api/public/institutes').then(r => r.json()).then(setInstitutes).catch(() => {});
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (institute) params.set('institute', institute);
    fetch(`/api/public/innovations?${params.toString()}`).then(r => r.json()).then(setItems).catch(() => setItems([]));
  }, [category, institute]);

  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-ink/10 bg-forest-600 px-6 py-8 text-white">
        <div className="mx-auto max-w-4xl">
          <div className="flex items-center gap-3">
            <img src="/csir-logo.png" alt="CSIR logo" className="h-12 w-12 rounded-full bg-white p-0.5" />
            <div>
              <p className="font-display text-xl font-semibold">CSIR Innovation &amp; Technology Transfer Catalog</p>
              <p className="text-sm text-forest-100/80">Council for Scientific and Industrial Research, Ghana</p>
            </div>
          </div>
          <p className="mt-4 max-w-2xl text-sm text-forest-100/90">
            Patents, technologies, and know-how developed across CSIR's institutes that are available for licensing
            or partnership. Contact the relevant institute's Registry office to discuss commercial terms.
          </p>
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
            <p className="font-display text-base font-semibold text-ink">Nothing matches these filters</p>
            <p className="mt-1 text-sm text-slate-500">Try a different category or institute.</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {items.map(item => (
              <div key={item.ref_no} className="rounded-2xl border border-ink/10 bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <span className="font-mono text-xs text-slate-500">{item.ref_no}</span>
                  <span className="rounded-full bg-forest-100 px-2.5 py-1 text-xs font-semibold text-forest-700">{CATEGORY_LABELS[item.category]}</span>
                </div>
                <p className="mt-2 font-display text-base font-semibold text-ink">{item.title}</p>
                <p className="mt-1 text-sm text-slate-500">{item.description}</p>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-ink/5 pt-3 text-xs text-slate-500">
                  <span>{item.institute_name}</span>
                  {item.jurisdiction && <span>Jurisdiction: {item.jurisdiction}</span>}
                  <span className="capitalize">Status: {item.filing_status.replace('_', ' ')}</span>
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
