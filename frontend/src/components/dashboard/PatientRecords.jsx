import { usePatientRecords } from '../../hooks/useDashboard';
import { deptTone } from '../../lib/colors';
import { formatDate, titleCase } from '../../lib/format';
import Badge from '../ui/Badge';
import Card from '../ui/Card';
import WidgetState, { ListSkeleton } from '../ui/WidgetState';

export default function PatientRecords({ range }) {
  const query = usePatientRecords(range);
  return (
    <Card title="Patient Record" refreshing={query.isPlaceholderData} bodyClassName="px-0 pb-2">
      <WidgetState query={query} isEmpty={(d) => d.data.length === 0} skeleton={<div className="px-4"><ListSkeleton rows={5} /></div>}>
        {(d) => (
          <div className="scroll-thin overflow-x-auto px-4">
            <table className="w-full min-w-[460px] overflow-hidden rounded-lg">
              <thead className="bg-slate-50">
                <tr>
                  <th className="th rounded-l-lg">Patient Name</th>
                  <th className="th">Diagnosis</th>
                  <th className="th">Department</th>
                  <th className="th rounded-r-lg">Last Visit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {d.data.map((r) => (
                  <tr key={r.patient.id} className="hover:bg-slate-50/60">
                    <td className="td">
                      <p className="font-medium text-ink">{r.patient.name}</p>
                      <p className="text-[10px] text-muted">{r.patient.code} · {titleCase(r.patient.gender)}</p>
                    </td>
                    <td className="td">{r.diagnosis ?? '—'}</td>
                    <td className="td"><Badge tone={deptTone(r.department.name)}>{r.department.name}</Badge></td>
                    <td className="td">{formatDate(r.lastVisit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </WidgetState>
    </Card>
  );
}
