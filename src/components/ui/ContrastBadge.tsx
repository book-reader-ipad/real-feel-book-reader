import { getContrastRatio } from '../../lib/themes';

export function ContrastBadge({ bg, text }: { bg: string; text: string }) {
  const ratio = getContrastRatio(bg, text);
  const label = ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'AA Large' : 'Low';
  const tone =
    ratio >= 7
      ? { color: '#1F7A5A', bg: 'rgba(31, 122, 90, 0.13)' }
      : ratio >= 4.5
        ? { color: '#1D6B60', bg: 'rgba(29, 107, 96, 0.12)' }
        : ratio >= 3
          ? { color: '#B45309', bg: 'rgba(217, 119, 6, 0.14)' }
          : { color: '#B91C1C', bg: 'rgba(220, 38, 38, 0.14)' };

  return (
    <span
      className="tabular-nums inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-tight"
      style={{ color: tone.color, backgroundColor: tone.bg }}
    >
      <span>{ratio.toFixed(1)}:1</span>
      <span>·</span>
      <span>{label}</span>
    </span>
  );
}
