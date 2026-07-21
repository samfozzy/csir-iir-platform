import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Card, EmptyState, PageHeader } from '../components/Card.jsx';

const STATUS_STYLE = {
  submitted: 'bg-ochre-100 text-ochre-600',
  in_review: 'bg-ochre-100 text-ochre-600',
  answered: 'bg-forest-100 text-forest-700',
};
const STATUS_LABEL = { submitted: 'New', in_review: 'In Review', answered: 'Answered' };
const FILTERS = [['all', 'All'], ['submitted', 'New'], ['in_review', 'In Review'], ['answered', 'Answered']];

export default function FarmerQueries() {
  const { user } = useAuth();
  const [queries, setQueries] = useState(null);
  const [filter, setFilter] = useState('all');
  const [responding, setRespondingId] = useState(null);
  const [responseText, setResponseText] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => api.get('/extension/queries').then(setQueries);
  useEffect(() => { load(); }, []);

  async function assignToSelf(q) {
    await api.patch(`/extension/queries/${q.id}/assign`, { assigned_to: user.id });
    await load();
  }

  async function submitResponse(q) {
    setBusy(true);
    try {
      await api.post(`/extension/queries/${q.id}/respond`, { response_text: responseText });
      setRespondingId(null); setResponseText('');
      await load();
    } finally { setBusy(false); }
  }

  const filtered = queries ? (filter === 'all' ? queries : queries.filter(q => q.status === filter)) : [];

  return (
    <div>
      <PageHeader eyebrow="Extension Services" title="Farmer & industry queries" />

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map(([key, label]) => (
          <button key={key} onClick={() => setFilter(key)} className={`focus-ring rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${filter === key ? 'bg-forest-600 text-white' : 'bg-white text-slate-500 border border-ink/10 hover:bg-forest-50'}`}>
            {label}
          </button>
        ))}
      </div>

      {!queries ? (
        <p className="text-sm text-slate-500">Loading&hellip;</p>
      ) : filtered.length === 0 ? (
        <EmptyState title="Nothing here" detail="Questions submitted through the public 'Ask a question' page will appear here." />
      ) : (
        <div className="space-y-3">
          {filtered.map(q => (
            <Card key={q.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="font-mono text-xs text-slate-500">{q.ref_no}</span>
                  <p className="text-sm font-medium text-ink">{q.farmer_name} &middot; {q.phone}{q.location ? ` · ${q.location}` : ''}</p>
                  <p className="text-xs text-slate-500 capitalize">{q.category}{q.assigned_to_name ? ` · assigned to ${q.assigned_to_name}` : ''}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLE[q.status]}`}>{STATUS_LABEL[q.status]}</span>
              </div>
              <p className="mt-2 text-sm text-ink/80">{q.question}</p>
              {q.photo_path && (
                <button onClick={() => api.download(`/extension/queries/${q.id}/photo`, q.photo_name || 'photo.jpg')} className="focus-ring mt-2 text-xs font-semibold text-forest-600 hover:underline">
                  &#128247; View attached photo
                </button>
              )}

              {q.status === 'answered' ? (
                <p className="mt-3 rounded-lg bg-forest-50 p-3 text-sm text-ink">{q.response_text}</p>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  {q.status === 'submitted' && (
                    <button onClick={() => assignToSelf(q)} className="focus-ring rounded-lg border border-ink/15 px-3 py-1.5 text-xs font-semibold text-ink hover:bg-forest-50">
                      Assign to me
                    </button>
                  )}
                  <button onClick={() => { setRespondingId(q.id); setResponseText(''); }} className="focus-ring rounded-lg bg-forest-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest-700">
                    Respond
                  </button>
                </div>
              )}

              {responding === q.id && (
                <div className="mt-3 border-t border-ink/5 pt-3">
                  <textarea autoFocus value={responseText} onChange={e => setResponseText(e.target.value)} rows={3} placeholder="Your advice to the farmer&hellip;" className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
                  <div className="mt-2 flex gap-2">
                    <button disabled={busy || !responseText} onClick={() => submitResponse(q)} className="focus-ring rounded-lg bg-forest-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest-700 disabled:opacity-50">Send reply</button>
                    <button onClick={() => setRespondingId(null)} className="focus-ring text-xs text-slate-500">Cancel</button>
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
