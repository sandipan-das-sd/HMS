import { Construction } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function PlaceholderPage() {
  return (
    <div className="card grid min-h-[60vh] place-items-center p-10 text-center">
      <div>
        <Construction className="mx-auto mb-3 size-8 text-slate-300" />
        <h1 className="text-sm font-semibold text-ink">Coming soon</h1>
        <p className="mt-1 text-xs text-muted">This module isn’t part of the dashboard assignment.</p>
        <Link to="/" className="btn-primary mt-4 text-xs">Back to dashboard</Link>
      </div>
    </div>
  );
}
