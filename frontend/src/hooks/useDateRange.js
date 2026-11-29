import dayjs from 'dayjs';
import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

const FMT = 'YYYY-MM-DD';
export const MAX_RANGE_DAYS = 366;

export const PRESETS = [
  { key: '7d', label: 'Last 7 days', range: () => ({ from: dayjs().subtract(6, 'day'), to: dayjs() }) },
  { key: '14d', label: 'Last 14 days', range: () => ({ from: dayjs().subtract(13, 'day'), to: dayjs() }) },
  { key: '30d', label: 'Last 30 days', range: () => ({ from: dayjs().subtract(29, 'day'), to: dayjs() }) },
  { key: '60d', label: 'Last 60 days', range: () => ({ from: dayjs().subtract(59, 'day'), to: dayjs() }) },
  { key: 'month', label: 'This month', range: () => ({ from: dayjs().startOf('month'), to: dayjs() }) },
  {
    key: 'lastMonth',
    label: 'Last month',
    range: () => ({ from: dayjs().subtract(1, 'month').startOf('month'), to: dayjs().subtract(1, 'month').endOf('month') }),
  },
];

const isValid = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && dayjs(s, FMT).format(FMT) === s;

/** Validates a candidate range; returns an error string or null. */
export function validateRange(from, to) {
  if (!isValid(from) || !isValid(to)) return 'Pick valid start and end dates.';
  if (dayjs(from).isAfter(dayjs(to))) return 'Start date must be on or before end date.';
  if (dayjs(to).diff(dayjs(from), 'day') + 1 > MAX_RANGE_DAYS) return `Range can be at most ${MAX_RANGE_DAYS} days.`;
  return null;
}

/**
 * Date range lives in the URL (?from=&to=) so it survives reloads and can be shared.
 * Default: last 7 days (matches the design's weekly view).
 */
export function useDateRange() {
  const [params, setParams] = useSearchParams();
  const fromParam = params.get('from');
  const toParam = params.get('to');

  const range = useMemo(() => {
    if (fromParam && toParam && !validateRange(fromParam, toParam)) return { from: fromParam, to: toParam };
    const def = PRESETS[0].range();
    return { from: def.from.format(FMT), to: def.to.format(FMT) };
  }, [fromParam, toParam]);

  const setRange = useCallback(
    ({ from, to }) => {
      const f = dayjs(from).format(FMT);
      const t = dayjs(to).format(FMT);
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set('from', f);
          next.set('to', t);
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  return { range, setRange };
}
