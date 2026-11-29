import { CalendarCheck2, CreditCard, Stethoscope, Users } from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useAuth } from '../../auth/AuthContext';
import { formatCurrency, formatNumber, formatShortDate } from '../../lib/format';
import { ChangePill } from '../ui/Badge';
import { ErrorState, Skeleton } from '../ui/WidgetState';

const CARDS = [
  { key: 'patients', label: 'All Patients', icon: Users, color: '#2563eb', bg: 'bg-blue-600' },
  { key: 'appointments', label: 'Appointments', icon: CalendarCheck2, color: '#f97316', bg: 'bg-orange-500' },
  { key: 'doctors', label: 'Active Doctors', icon: Stethoscope, color: '#7c3aed', bg: 'bg-violet-600' },
  { key: 'transactions', label: 'Transactions', icon: CreditCard, color: '#ec4899', bg: 'bg-pink-500', money: true },
];

function Sparkline({ id, data, color, money, currency }) {
  return (
    <ResponsiveContainer width="100%" height={46}>
      <AreaChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.25} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <Tooltip
          cursor={false}
          contentStyle={{ fontSize: 11, borderRadius: 8, border: '1px solid #edf0f5', padding: '4px 8px' }}
          labelFormatter={(_, p) => (p?.[0] ? formatShortDate(p[0].payload.date) : '')}
          formatter={(v) => [money ? formatCurrency(v, currency) : formatNumber(v), '']}
          separator=""
        />
        <Area type="monotone" dataKey="value" stroke={color} strokeWidth={1.6} fill={`url(#spark-${id})`} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

function KpiCard({ card, metric, currency, refreshing, previousRange }) {
  const Icon = card.icon;
  return (
    <div className={`card flex flex-col gap-2 p-4 transition-opacity ${refreshing ? 'opacity-60' : ''}`}>
      <div className="flex items-start gap-3">
        <span className={`grid size-9 shrink-0 place-items-center rounded-full text-white ${card.bg}`}>
          <Icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] text-muted">{card.label}</p>
          <p className="truncate text-lg font-bold tracking-tight text-ink">
            {card.money ? formatCurrency(metric.value, currency) : formatNumber(metric.value)}
          </p>
        </div>
        <span title={`vs ${previousRange.from} → ${previousRange.to}`}>
          <ChangePill value={metric.changePct} />
        </span>
      </div>
      <Sparkline id={card.key} data={metric.series} color={card.color} money={card.money} currency={currency} />
    </div>
  );
}

export default function KpiCards({ query }) {
  const { user } = useAuth();
  const currency = user?.hospital?.currency ?? 'INR';

  if (query.isPending) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {CARDS.map((c) => (
          <div key={c.key} className="card space-y-3 p-4">
            <div className="flex items-center gap-3">
              <Skeleton className="size-9 rounded-full" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-2.5 w-1/2" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            </div>
            <Skeleton className="h-10 w-full" />
          </div>
        ))}
      </div>
    );
  }
  if (query.isError && !query.data) {
    return (
      <div className="card">
        <ErrorState error={query.error} onRetry={() => query.refetch()} compact />
      </div>
    );
  }

  const d = query.data;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {CARDS.map((c) => (
        <KpiCard key={c.key} card={c} metric={d[c.key]} currency={currency} refreshing={query.isPlaceholderData} previousRange={d.previousRange} />
      ))}
    </div>
  );
}
