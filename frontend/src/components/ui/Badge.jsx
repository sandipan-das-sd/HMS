import clsx from 'clsx';

const TONES = {
  blue: 'bg-blue-50 text-blue-600',
  green: 'bg-emerald-50 text-emerald-600',
  red: 'bg-red-50 text-red-500',
  amber: 'bg-amber-50 text-amber-600',
  purple: 'bg-violet-50 text-violet-600',
  teal: 'bg-teal-50 text-teal-600',
  indigo: 'bg-indigo-50 text-indigo-600',
  orange: 'bg-orange-50 text-orange-600',
  pink: 'bg-pink-50 text-pink-600',
  slate: 'bg-slate-100 text-slate-600',
};

export default function Badge({ tone = 'slate', className, children }) {
  return (
    <span className={clsx('inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium whitespace-nowrap', TONES[tone], className)}>
      {children}
    </span>
  );
}

/** Small "+12%" pill used on KPI cards and the gender widget. */
export function ChangePill({ value, label, className }) {
  const tone = value === null || value === undefined ? 'blue' : value > 0 ? 'green' : value < 0 ? 'red' : 'slate';
  const text = value === null || value === undefined ? 'New' : `${value > 0 ? '+' : ''}${value}%`;
  return (
    <Badge tone={tone} className={className}>
      {text}
      {label && <span className="ml-1 font-normal text-slate-400">{label}</span>}
    </Badge>
  );
}
