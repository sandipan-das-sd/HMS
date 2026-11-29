/** Chart + badge palette tuned to the HMS 360 design. */
export const CHART_COLORS = ['#1f5fd6', '#2bb3c0', '#7c3aed', '#f97316', '#eab308', '#0b3b8f', '#ec4899', '#10b981'];

const DEPT_TONES = {
  Cardiology: 'blue',
  Urology: 'green',
  Dermatology: 'teal',
  Radiology: 'indigo',
  'ENT Surgery': 'orange',
  Neurology: 'purple',
  Orthopedics: 'amber',
  Pediatrics: 'pink',
};
export const deptTone = (name) => DEPT_TONES[name] ?? 'slate';

export const STATUS_TONES = {
  PENDING: 'amber',
  SCHEDULED: 'blue',
  IN_PROGRESS: 'purple',
  COMPLETED: 'green',
  CANCELLED: 'red',
};
export const STATUS_LABELS = {
  PENDING: 'Pending',
  SCHEDULED: 'Scheduled',
  IN_PROGRESS: 'Inprogress',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

export const AVAILABILITY = {
  AVAILABLE: { label: 'Available', tone: 'green' },
  UNAVAILABLE: { label: 'Unavailable', tone: 'red' },
  ON_LEAVE: { label: 'On leave', tone: 'amber' },
};

const AVATAR_BG = ['#dbeafe', '#fce7f3', '#ede9fe', '#ffedd5', '#dcfce7', '#cffafe', '#fef9c3', '#e0e7ff'];
const AVATAR_FG = ['#1d4ed8', '#be185d', '#6d28d9', '#c2410c', '#15803d', '#0e7490', '#a16207', '#4338ca'];
export function avatarColors(seed = '') {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const i = h % AVATAR_BG.length;
  return { bg: AVATAR_BG[i], fg: AVATAR_FG[i] };
}
