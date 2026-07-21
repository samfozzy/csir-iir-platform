import { Link } from 'react-router-dom';
import StatusPill from './StatusPill.jsx';
import Money from './Money.jsx';

export default function EntityRow({ to, refNo, title, subtitle, amount, status }) {
  return (
    <Link to={to} className="focus-ring flex items-center justify-between gap-4 rounded-xl px-3 py-3 transition-colors hover:bg-forest-50">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-slate-500">{refNo}</span>
        </div>
        <p className="truncate font-medium text-ink">{title}</p>
        {subtitle && <p className="truncate text-sm text-slate-500">{subtitle}</p>}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1.5">
        {amount != null && <Money amount={amount} className="text-sm font-semibold text-ink" />}
        <StatusPill status={status} />
      </div>
    </Link>
  );
}
