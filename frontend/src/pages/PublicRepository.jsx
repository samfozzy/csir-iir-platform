import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Footer from '../components/Footer.jsx';

const TYPE_LABELS = {
  report: 'Report', publication: 'Publication', thesis: 'Thesis',
  dataset: 'Dataset', policy_brief: 'Policy Brief', other: 'Other',
};

export default function PublicRepository() {
  const [items, setItems] = useState(null);
  const [institutes, setInstitutes] = useState([]);
  const [query, setQuery] = useState('');
  const [itemType, setItemType] = useState('');
  const [institute, setInstitute] = useState('');

  useEffect(() => { fetch('/api/public/institutes').then(r => r.json()).then(setInstitutes).catch(() => {}); }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    if (query) params.set('query', query);
    if (itemType) params.set('item_type', itemType);
    if (institute) params.set('institute', institute);
    const t = setTimeout(() => {
      fetch(`/api/public/repository?${params.toString()}`).then(r => r.json()).then(setItems).catch(() => setItems([]));
    }, 250);
    return () => clearTimeout(t);
  }, [query, itemType, institute]);

  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-ink/10 bg-forest-600 px-6 py-8 text-white">
        <div className="mx-auto max-w-4xl">
          <div className="flex items-center gap-3">
            <img src="/csir-logo.png" alt="CSIR logo" className="h-12 w-12 rounded-full bg-white p-0.5" />
            <div>
              <p className="font-display text-xl font-semibold">CSIR Knowledge Repository</p>
              <p className="text-sm text-forest-100/80">Council for Scientific and Industrial Research, Ghana</p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-3 text-sm">
            <Link to="/catalog" className="rounded-lg border border-white/30 px-4 py-2 font-semibold text-white hover:bg-white/10">Innovation catalog &rarr;</Link>
            <Link to="/advisories" className="rounded-lg border border-white/30 px-4 py-2 font-semibold text-white hover:bg-white/10">Advisory bulletins &rarr;</Link>
            <Link to="/monitoring" className="rounded-lg border border-white/30 px-4 py-2 font-semibold text-white hover:bg-white/10">Environmental data &rarr;</Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-8">
        <div className="mb-6 flex flex-wrap gap-3">
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search title, author, keyword&hellip;" className="focus-ring flex-1 rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm outline-none" />
          <select value={itemType} onChange={e => setItemType(e.target.value)} className="focus-ring rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm outline-none">
            <option value="">All types</option>
            {Object.entries(TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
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
            <p className="font-display text-base font-semibold text-ink">Nothing matches</p>
          </div>
        ) : (
          <div className="space-y-4">
            {items.map(item => (
              <div key={item.id} className="rounded-2xl border border-ink/10 bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-display text-base font-semibold text-ink">{item.title}</p>
                  <span className="shrink-0 rounded-full bg-forest-100 px-2.5 py-1 text-xs font-semibold text-forest-700">{TYPE_LABELS[item.item_type]}</span>
                </div>
                {item.authors && <p className="mt-1 text-sm text-slate-500">{item.authors}{item.year ? ` (${item.year})` : ''}</p>}
                {item.abstract && <p className="mt-2 text-sm text-ink/80">{item.abstract}</p>}
                <div className="mt-3 flex items-center justify-between border-t border-ink/5 pt-3">
                  <span className="text-xs text-slate-500">{item.institute_name}</span>
                  <a href={`/api/public/repository/${item.id}/file`} className="text-xs font-semibold text-forest-600 hover:underline">Download &darr;</a>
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
