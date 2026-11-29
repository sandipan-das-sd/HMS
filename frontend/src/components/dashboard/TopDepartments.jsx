import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useAuth } from '../../auth/AuthContext';
import { useTopDepartments } from '../../hooks/useDashboard';
import { CHART_COLORS } from '../../lib/colors';
import { formatCurrency, formatNumber } from '../../lib/format';
import Card from '../ui/Card';
import WidgetState, { Skeleton } from '../ui/WidgetState';

function DeptTooltip({ active, payload, currency }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 text-[11px] shadow-lg">
      <p className="font-semibold text-ink">{p.name}</p>
      <p className="text-slate-600">{p.appointments} appointments ({p.share}%)</p>
      <p className="text-slate-600">{formatCurrency(p.revenue, currency)} revenue</p>
    </div>
  );
}

export default function TopDepartments({ range }) {
  const query = useTopDepartments(range);
  const { user } = useAuth();
  const currency = user?.hospital?.currency ?? 'INR';

  return (
    <Card title="Top Departments" refreshing={query.isPlaceholderData} subtitle="By appointments">
      <WidgetState
        query={query}
        isEmpty={(d) => d.totalAppointments === 0}
        skeleton={<div className="flex gap-6"><Skeleton className="size-40 rounded-full" /><div className="flex-1 space-y-2">{[1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-3" />)}</div></div>}
      >
        {(d) => {
          const top = d.departments.filter((x) => x.appointments > 0).slice(0, 6);
          return (
            <div className="flex h-full flex-col gap-4">
              <div className="flex flex-col items-center gap-4 sm:flex-row">
                <div className="relative h-40 w-40 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={top} dataKey="appointments" nameKey="name" innerRadius="64%" outerRadius="100%" paddingAngle={2} stroke="none" isAnimationActive={false}>
                        {top.map((x, i) => <Cell key={x.id} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                      </Pie>
                      <Tooltip content={<DeptTooltip currency={currency} />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                    <div>
                      <p className="text-[10px] text-muted">Appointments</p>
                      <p className="text-xl font-bold text-ink">{formatNumber(d.totalAppointments)}</p>
                    </div>
                  </div>
                </div>
                <ul className="w-full flex-1 space-y-1.5">
                  {top.map((x, i) => (
                    <li key={x.id} className="flex items-center gap-2 text-[11px]">
                      <span className="size-2 shrink-0 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                      <span className="flex-1 truncate text-slate-600">{x.name}</span>
                      <span className="font-medium text-ink">{x.appointments}</span>
                      <span className="w-20 text-right text-muted">{formatCurrency(x.revenue, currency, { compact: true })}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-auto grid grid-cols-2 divide-x divide-line rounded-lg border border-line">
                <div className="px-3 py-2">
                  <p className="text-sm font-bold text-ink">{formatCurrency(d.totalRevenue, currency)}</p>
                  <p className="text-[10px] text-muted">Revenue Generated</p>
                </div>
                <div className="px-3 py-2">
                  <p className="text-sm font-bold text-ink">{formatNumber(d.previousPeriodAppointments)}</p>
                  <p className="text-[10px] text-muted">Appointments previous period</p>
                </div>
              </div>
            </div>
          );
        }}
      </WidgetState>
    </Card>
  );
}
