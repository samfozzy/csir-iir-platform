export function Card({ children, className = '' }) {
  return <div className={`rounded-2xl border border-ink/10 bg-white p-5 ${className}`}>{children}</div>;
}

export function EmptyState({ title, detail }) {
  return (
    <div className="rounded-2xl border border-dashed border-ink/15 bg-white/50 px-6 py-10 text-center">
      <p className="font-display text-base font-semibold text-ink">{title}</p>
      {detail && <p className="mt-1 text-sm text-slate-500">{detail}</p>}
    </div>
  );
}

export function PageHeader({ eyebrow, title, action }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ochre-600">{eyebrow}</p>}
        <h1 className="font-display text-2xl font-semibold text-ink">{title}</h1>
      </div>
      {action}
    </div>
  );
}
