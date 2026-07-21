import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Card, PageHeader } from '../components/Card.jsx';
import StatusPill from '../components/StatusPill.jsx';

const CATEGORY_LABELS = {
  patent: 'Patent', utility_model: 'Utility Model', trademark: 'Trademark',
  copyright: 'Copyright', trade_secret: 'Trade Secret', know_how: 'Know-How',
};

export default function InnovationDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [item, setItem] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [filingForm, setFilingForm] = useState({ filing_status: '', filing_number: '', filing_date: '', grant_date: '', jurisdiction: '', commercialization_status: '' });
  const [licenseForm, setLicenseForm] = useState({ licensee_name: '', licensee_contact: '', license_type: 'non_exclusive', royalty_terms: '' });
  const canManage = ['registry', 'admin'].includes(user.role);

  const load = () => api.get(`/innovations/${id}`).then(d => {
    setItem(d);
    setFilingForm({ filing_status: d.filing_status, filing_number: d.filing_number || '', filing_date: d.filing_date || '', grant_date: d.grant_date || '', jurisdiction: d.jurisdiction || '', commercialization_status: d.commercialization_status });
  });
  useEffect(() => { load(); }, [id]);

  if (!item) return <p className="text-sm text-slate-500">Loading&hellip;</p>;

  async function saveFiling() {
    setBusy(true); setError('');
    try { await api.patch(`/innovations/${id}`, filingForm); await load(); } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  async function addLicense() {
    setBusy(true); setError('');
    try {
      await api.post(`/innovations/${id}/licenses`, licenseForm);
      setLicenseForm({ licensee_name: '', licensee_contact: '', license_type: 'non_exclusive', royalty_terms: '' });
      await load();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow={item.ref_no} title={item.title} action={<StatusPill status={item.commercialization_status} />} />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Card className="!p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Category</p><p className="mt-1 text-sm font-medium text-ink">{CATEGORY_LABELS[item.category]}</p></Card>
        <Card className="!p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Filing status</p><StatusPill status={item.filing_status} /></Card>
        <Card className="!p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Inventors</p><p className="mt-1 text-sm font-medium text-ink">{item.inventors || '—'}</p></Card>
      </div>

      <Card className="mb-5"><p className="text-sm text-ink/80">{item.description}</p></Card>

      {item.project && <p className="mb-5 text-sm text-slate-500">Related project: <Link to={`/projects/${item.project.id}`} className="text-forest-600 underline">{item.project.code}</Link></p>}

      {error && <p className="mb-4 rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}

      {canManage && (
        <Card className="mb-5">
          <p className="mb-3 font-display text-base font-semibold text-ink">Filing &amp; commercialization</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Filing status</span>
              <select value={filingForm.filing_status} onChange={e => setFilingForm(f => ({ ...f, filing_status: e.target.value }))} className="focus-ring mt-1 w-full rounded-lg border border-ink/15 px-2 py-1.5 text-sm outline-none">
                {['not_filed', 'filed', 'granted', 'expired', 'abandoned'].map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Commercialization</span>
              <select value={filingForm.commercialization_status} onChange={e => setFilingForm(f => ({ ...f, commercialization_status: e.target.value }))} className="focus-ring mt-1 w-full rounded-lg border border-ink/15 px-2 py-1.5 text-sm outline-none">
                {['not_available', 'available', 'under_negotiation', 'licensed'].map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Filing number</span>
              <input value={filingForm.filing_number} onChange={e => setFilingForm(f => ({ ...f, filing_number: e.target.value }))} className="focus-ring mt-1 w-full rounded-lg border border-ink/15 px-2 py-1.5 text-sm outline-none" />
            </label>
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Jurisdiction</span>
              <input value={filingForm.jurisdiction} onChange={e => setFilingForm(f => ({ ...f, jurisdiction: e.target.value }))} placeholder="e.g. Ghana, ARIPO" className="focus-ring mt-1 w-full rounded-lg border border-ink/15 px-2 py-1.5 text-sm outline-none" />
            </label>
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Filing date</span>
              <input type="date" value={filingForm.filing_date} onChange={e => setFilingForm(f => ({ ...f, filing_date: e.target.value }))} className="focus-ring mt-1 w-full rounded-lg border border-ink/15 px-2 py-1.5 text-sm outline-none" />
            </label>
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Grant date</span>
              <input type="date" value={filingForm.grant_date} onChange={e => setFilingForm(f => ({ ...f, grant_date: e.target.value }))} className="focus-ring mt-1 w-full rounded-lg border border-ink/15 px-2 py-1.5 text-sm outline-none" />
            </label>
          </div>
          <button disabled={busy} onClick={saveFiling} className="focus-ring mt-3 rounded-lg bg-forest-600 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">Save</button>
        </Card>
      )}

      <Card>
        <p className="mb-3 font-display text-base font-semibold text-ink">Licenses</p>
        {item.licenses.length === 0 ? <p className="text-sm text-slate-500">No licenses issued yet.</p> : (
          <div className="mb-4 divide-y divide-ink/5">
            {item.licenses.map(l => (
              <div key={l.id} className="py-2 text-sm">
                <span className="font-medium text-ink">{l.licensee_name}</span>
                <span className="text-slate-500"> — {l.license_type.replace('_', ' ')}{l.royalty_terms ? `, ${l.royalty_terms}` : ''}</span>
              </div>
            ))}
          </div>
        )}
        {canManage && (
          <div className="grid gap-2 sm:grid-cols-2 border-t border-ink/5 pt-3">
            <input placeholder="Licensee name" value={licenseForm.licensee_name} onChange={e => setLicenseForm(f => ({ ...f, licensee_name: e.target.value }))} className="focus-ring rounded-lg border border-ink/15 px-2 py-1.5 text-sm outline-none" />
            <input placeholder="Contact" value={licenseForm.licensee_contact} onChange={e => setLicenseForm(f => ({ ...f, licensee_contact: e.target.value }))} className="focus-ring rounded-lg border border-ink/15 px-2 py-1.5 text-sm outline-none" />
            <select value={licenseForm.license_type} onChange={e => setLicenseForm(f => ({ ...f, license_type: e.target.value }))} className="focus-ring rounded-lg border border-ink/15 px-2 py-1.5 text-sm outline-none">
              <option value="non_exclusive">Non-exclusive</option>
              <option value="exclusive">Exclusive</option>
              <option value="option">Option</option>
            </select>
            <input placeholder="Royalty terms" value={licenseForm.royalty_terms} onChange={e => setLicenseForm(f => ({ ...f, royalty_terms: e.target.value }))} className="focus-ring rounded-lg border border-ink/15 px-2 py-1.5 text-sm outline-none" />
            <button disabled={busy || !licenseForm.licensee_name} onClick={addLicense} className="focus-ring sm:col-span-2 rounded-lg border border-ink/15 py-1.5 text-xs font-semibold text-ink hover:bg-forest-50 disabled:opacity-50">
              + Record license
            </button>
          </div>
        )}
      </Card>
    </div>
  );
}
