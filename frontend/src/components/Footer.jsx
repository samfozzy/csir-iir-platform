export default function Footer({ variant = 'light', className = '' }) {
  const cls = variant === 'dark'
    ? 'border-white/10 text-forest-100/60'
    : 'border-ink/10 text-slate-500';
  return (
    <footer className={`border-t ${cls} py-4 text-center text-xs ${className}`}>
      Developed by: Dr. Samiuel C. Atuahene, Mr. Ekow Quayson
    </footer>
  );
}
