import { avatarColors } from '../../lib/colors';

const initials = (name = '') =>
  name
    .replace(/^Dr\.?\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

/** Initials avatar with a stable colour per name (no external images). */
export default function Avatar({ name, size = 32, rounded = 'rounded-lg' }) {
  const { bg, fg } = avatarColors(name);
  return (
    <span
      className={`inline-grid shrink-0 place-items-center font-semibold ${rounded}`}
      style={{ width: size, height: size, background: bg, color: fg, fontSize: Math.max(10, size * 0.36) }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}
