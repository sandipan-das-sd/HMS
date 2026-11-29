import { Loader2 } from 'lucide-react';

export default function FullPageLoader() {
  return (
    <div className="grid h-full place-items-center">
      <div className="flex items-center gap-2 text-sm text-muted">
        <Loader2 className="size-4 animate-spin text-brand-600" /> Loading HMS 360…
      </div>
    </div>
  );
}
