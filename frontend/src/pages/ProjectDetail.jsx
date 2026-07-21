import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Card, EmptyState, PageHeader } from '../components/Card.jsx';
import EntityRow from '../components/EntityRow.jsx';
import Money from '../components/Money.jsx';
import StatusPill from '../components/StatusPill.jsx';

const CATEGORY_LABELS = {
  personnel_allowances: 'Personnel & Allowances', equipment: 'Equipment', materials_supplies: 'Materials & Supplies',
  travel: 'Travel', consultancy: 'Consultancy', works: 'Works', utilities: 'Utilities', other: 'Other',
};
const ALL_CATEGORIES = Object.keys(CATEGORY_LABELS);

export default function ProjectDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [project, setProject] = useState(null);
  const [summary, setSummary] = useState(null);
  const [budget, setBudget] = useState(null);
  const [reqs, setReqs] = useState([]);
  const [pos, setPos] = useState([]);
  const [rets, setRets] = useState([]);
  const [closures, setClosures] = useState([]);
  const [editingCategory, setEditingCategory] = useState(null);
  const [plannedInput, setPlannedInput] = useState('');

  const canEditBudget = ['director', 'accountant', 'registry', 'admin'].includes(user.role);

  const loadAll = () => {
    api.get(`/projects/${id}`).then(setProject);
    api.get(`/projects/${id}/summary`).then(setSummary);
    api.get(`/projects/${id}/budget`).then(setBudget);
    api.get(`/requisitions?project_id=${id}`).then(setReqs);
    api.get(`/purchase-orders?project_id=${id}`).then(setPos);
    api.get(`/retirements?project_id=${id}`).then(setRets);
    api.get('/closures').then(all => setClosures(all.filter(c => String(c.project_id) === String(id))));
  };
  useEffect(() => { loadAll(); }, [id]);

  if (!project || !summary || !budget) return <p className="text-sm text-slate-500">Loading&hellip;</p>;

  const isOwner = user.role === 'project_lead' && project.project_lead_id === user.id;
  const closure = closures[0];

  async function saveBudgetLine(category) {
    await api.put(`/projects/${id}/budget`, { category, planned_amount: Number(plannedInput) || 0 });
    setEditingCategory(null);
    await loadAll();
  }

  return (
    <div>
      <PageHeader
        eyebrow={project.code}
        title={project.title}
        action={isOwner && project.status === 'active' && (
          <div className="flex flex-wrap gap-2">
            <Link to={`/requisitions/new?project=${id}`} className="focus-ring rounded-lg bg-forest-600 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700">
              + Fund request
            </Link>
            <Link to={`/purchase-orders/new?project=${id}`} className="focus-ring rounded-lg border border-ink/15 bg-white px-4 py-2 text-sm font-semibold text-ink hover:bg-forest-50">
              + Purchase order
            </Link>
            <Link to={`/closures/new?project=${id}`} className="focus-ring rounded-lg border border-ink/15 bg-white px-4 py-2 text-sm font-semibold text-ink hover:bg-forest-50">
              Request closure
            </Link>
          </div>
        )}
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Status"><StatusPill status={project.status} /></Stat>
        <Stat label="Total budget"><Money amount={summary.total_budget} className="text-lg font-semibold text-ink" /></Stat>
        <Stat label="Disbursed"><Money amount={summary.disbursed} className="text-lg font-semibold text-ochre-600" /></Stat>
        <Stat label="Procured"><Money amount={summary.procured} className="text-lg font-semibold text-ochre-600" /></Stat>
        <Stat label="Balance"><Money amount={summary.balance_remaining} className="text-lg font-semibold text-ink" /></Stat>
      </div>

      <div className="mb-5 grid gap-2 sm:grid-cols-2 text-sm text-slate-500">
        <p>Institute: <span className="text-ink">{project.institute?.name}</span></p>
        <p>Project Lead: <span className="text-ink">{project.project_lead_name}</span></p>
        <p>Director: <span className="text-ink">{project.director_name}</span></p>
        <p>Funder: <span className="text-ink">{project.funder || '—'}</span></p>
        {closure && <p>Closure: <Link to={`/closures/${closure.id}`} className="text-forest-600 underline">View status</Link></p>}
      </div>

      <Card className="mb-5">
        <p className="mb-3 font-display text-base font-semibold text-ink">Budget by category</p>
        <div className="divide-y divide-ink/5">
          {ALL_CATEGORIES.map(cat => {
            const line = budget.lines.find(l => l.category === cat);
            const planned = line?.planned_amount || 0;
            const actual = line?.actual_amount || 0;
            const isEditing = editingCategory === cat;
            if (!planned && !actual && !isEditing) return null;
            return (
              <div key={cat} className="flex items-center justify-between gap-3 py-2.5">
                <p className="text-sm font-medium text-ink">{CATEGORY_LABELS[cat]}</p>
                <div className="flex items-center gap-4">
                  {isEditing ? (
                    <>
                      <input autoFocus type="number" value={plannedInput} onChange={e => setPlannedInput(e.target.value)} className="focus-ring w-28 rounded-lg border border-ink/15 px-2 py-1 text-sm outline-none" />
                      <button onClick={() => saveBudgetLine(cat)} className="focus-ring text-xs font-semibold text-forest-600">Save</button>
                      <button onClick={() => setEditingCategory(null)} className="focus-ring text-xs text-slate-500">Cancel</button>
                    </>
                  ) : (
                    <>
                      <span className="text-xs text-slate-500">Planned <Money amount={planned} className="font-semibold text-ink" /></span>
                      <span className="text-xs text-slate-500">Actual <Money amount={actual} className="font-semibold text-ink" /></span>
                      <span className={`text-xs font-semibold ${(planned - actual) < 0 ? 'text-rust-600' : 'text-forest-600'}`}>
                        {(planned - actual) < 0 ? 'Over by ' : 'Remaining '}<Money amount={Math.abs(planned - actual)} />
                      </span>
                      {canEditBudget && (
                        <button onClick={() => { setEditingCategory(cat); setPlannedInput(String(planned)); }} className="focus-ring text-xs font-semibold text-slate-500 hover:text-forest-600">Edit</button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
          {canEditBudget && (
            <div className="pt-2.5">
              <select onChange={e => { if (e.target.value) { setEditingCategory(e.target.value); setPlannedInput('0'); } e.target.value = ''; }} className="focus-ring rounded-lg border border-dashed border-ink/20 px-3 py-1.5 text-xs text-slate-500 outline-none">
                <option value="">+ Add budget line for category&hellip;</option>
                {ALL_CATEGORIES.filter(c => !budget.lines.find(l => l.category === c)).map(c => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
              </select>
            </div>
          )}
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <p className="mb-2 font-display text-base font-semibold text-ink">Fund requests</p>
          {reqs.length === 0 ? <EmptyState title="None yet" /> : (
            <div className="divide-y divide-ink/5">
              {reqs.map(r => <EntityRow key={r.id} to={`/requisitions/${r.id}`} refNo={r.ref_no} title={r.purpose} amount={r.amount} status={r.status} />)}
            </div>
          )}
        </Card>
        <Card>
          <p className="mb-2 font-display text-base font-semibold text-ink">Purchase orders</p>
          {pos.length === 0 ? <EmptyState title="None yet" /> : (
            <div className="divide-y divide-ink/5">
              {pos.map(p => <EntityRow key={p.id} to={`/purchase-orders/${p.id}`} refNo={p.ref_no} title={p.description} subtitle={p.vendor?.name} amount={p.amount} status={p.status} />)}
            </div>
          )}
        </Card>
        <Card className="lg:col-span-2">
          <p className="mb-2 font-display text-base font-semibold text-ink">Retirements</p>
          {rets.length === 0 ? <EmptyState title="None yet" /> : (
            <div className="divide-y divide-ink/5">
              {rets.map(r => <EntityRow key={r.id} to={`/retirements/${r.id}`} refNo={r.ref_no} title={r.description} amount={r.amount_retired} status={r.status} />)}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function Stat({ label, children }) {
  return (
    <Card className="!p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <div className="mt-1">{children}</div>
    </Card>
  );
}
