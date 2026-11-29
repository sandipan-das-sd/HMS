import clsx from 'clsx';
import dayjs from 'dayjs';
import { CalendarDays, ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PRESETS, validateRange } from '../../hooks/useDateRange';

const FMT = 'YYYY-MM-DD';

/** "25 May 2025 - 31 May 2025" button with presets + custom from/to inputs. */
export default function DateRangePicker({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const ref = useRef(null);
  const error = validateRange(draft.from, draft.to);

  useEffect(() => setDraft(value), [value, open]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const apply = (r) => {
    onChange(r);
    setOpen(false);
  };
  const activePreset = PRESETS.find((p) => {
    const r = p.range();
    return r.from.format(FMT) === value.from && r.to.format(FMT) === value.to;
  });

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-lg border border-line bg-white px-3 py-1.5 text-[11px] font-medium text-slate-600 shadow-sm hover:border-slate-300"
      >
        <CalendarDays className="size-3.5 text-slate-400" />
        {dayjs(value.from).format('DD MMM YYYY')} - {dayjs(value.to).format('DD MMM YYYY')}
        <ChevronDown className={clsx('size-3 text-slate-400 transition', open && 'rotate-180')} />
      </button>

      {open && (
        <div role="dialog" aria-label="Select date range" className="card absolute right-0 z-30 mt-2 flex w-[340px] max-w-[calc(100vw-2rem)] overflow-hidden shadow-xl">
          <ul className="w-32 shrink-0 border-r border-line bg-slate-50/60 py-2">
            {PRESETS.map((p) => (
              <li key={p.key}>
                <button
                  type="button"
                  onClick={() => {
                    const r = p.range();
                    apply({ from: r.from.format(FMT), to: r.to.format(FMT) });
                  }}
                  className={clsx(
                    'w-full px-3 py-1.5 text-left text-xs hover:bg-white',
                    activePreset?.key === p.key ? 'font-semibold text-brand-800' : 'text-slate-600',
                  )}
                >
                  {p.label}
                </button>
              </li>
            ))}
          </ul>
          <form
            className="flex-1 space-y-3 p-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!error) apply(draft);
            }}
          >
            <p className="text-xs font-semibold text-ink">Custom range</p>
            <label className="block text-[11px] text-muted">
              From
              <input type="date" className="input mt-1 py-1.5 text-xs" value={draft.from} max={draft.to}
                onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))} />
            </label>
            <label className="block text-[11px] text-muted">
              To
              <input type="date" className="input mt-1 py-1.5 text-xs" value={draft.to} min={draft.from}
                onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))} />
            </label>
            {error && <p className="text-[11px] text-red-500">{error}</p>}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" className="btn-ghost px-2.5 py-1 text-xs" onClick={() => setOpen(false)}>Cancel</button>
              <button type="submit" className="btn-primary px-3 py-1 text-xs" disabled={!!error}>Apply</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
