export default function Money({ amount, currency = 'GHS', className = '' }) {
  const formatted = Number(amount || 0).toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return <span className={`font-mono ${className}`}>{currency} {formatted}</span>;
}
