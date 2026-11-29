import { Activity, Bone, Brain, Download, Droplet, FileHeart, Loader2, ScanLine, Waves } from 'lucide-react';
import { useState } from 'react';
import { downloadReport } from '../../api/endpoints';
import { usePatientReports } from '../../hooks/useDashboard';
import { formatDate } from '../../lib/format';
import Card from '../ui/Card';
import WidgetState, { EmptyState } from '../ui/WidgetState';

const TYPE_STYLE = {
  HEMOGLOBIN: { icon: Droplet, cls: 'bg-blue-50 text-blue-500' },
  BLOOD_TEST: { icon: Droplet, cls: 'bg-violet-50 text-violet-500' },
  X_RAY: { icon: Bone, cls: 'bg-emerald-50 text-emerald-500' },
  MRI_SCAN: { icon: Brain, cls: 'bg-red-50 text-red-400' },
  CT_SCAN: { icon: ScanLine, cls: 'bg-teal-50 text-teal-500' },
  ECG: { icon: Activity, cls: 'bg-pink-50 text-pink-500' },
  ULTRASOUND: { icon: Waves, cls: 'bg-amber-50 text-amber-500' },
};

export default function PatientReports({ range }) {
  const query = usePatientReports(range);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);

  const download = async (id) => {
    setBusy(id);
    setError(null);
    try {
      await downloadReport(id);
    } catch {
      setError('Download failed. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card title="Patient Reports" refreshing={query.isPlaceholderData} subtitle={query.data ? `${query.data.total} in period` : undefined}>
      {error && <p className="mb-2 rounded-md bg-red-50 px-2 py-1 text-[11px] text-red-600">{error}</p>}
      <WidgetState query={query} isEmpty={(d) => d.data.length === 0} empty={<EmptyState title="No reports in this period" />}>
        {(d) => (
          <ul className="space-y-2.5">
            {d.data.map((r) => {
              const { icon: Icon, cls } = TYPE_STYLE[r.type] ?? { icon: FileHeart, cls: 'bg-slate-100 text-slate-500' };
              return (
                <li key={r.id} className="flex items-center gap-3">
                  <span className={`grid size-8 shrink-0 place-items-center rounded-full ${cls}`}>
                    <Icon className="size-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-ink">{r.patient.name}</p>
                    <p className="text-[10px] text-muted">{r.title} · {formatDate(r.createdAt)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => download(r.id)}
                    disabled={busy === r.id}
                    title="Download report"
                    aria-label={`Download ${r.title} for ${r.patient.name}`}
                    className="grid size-7 place-items-center rounded-md border border-slate-200 text-slate-400 hover:border-brand-200 hover:text-brand-600"
                  >
                    {busy === r.id ? <Loader2 className="size-3 animate-spin" /> : <Download className="size-3" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </WidgetState>
    </Card>
  );
}
