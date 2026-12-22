export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let val = bytes / 1024;
  let unitIdx = 0;
  while (val >= 1024 && unitIdx < units.length - 1) {
    val /= 1024;
    unitIdx++;
  }
  return `${val >= 10 ? val.toFixed(0) : val.toFixed(1)} ${units[unitIdx]}`;
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${Math.max(1, Math.round(seconds))}s`;
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem === 0 ? `${hrs}h` : `${hrs}h ${rem}m`;
}

export function formatRelativeDate(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function formatDayKey(timestamp: number): string {
  const d = new Date(timestamp);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function estimateRemainingLabel(
  percentage: number,
  wordCount?: number,
  pageCount?: number,
  userWpm = 230,
  userPph = 32,
): string {
  if (percentage >= 99.5) return 'Finished';
  const remainingFrac = Math.max(0.01, (100 - percentage) / 100);
  let mins: number | null = null;
  if (wordCount && wordCount > 0) {
    mins = (wordCount * remainingFrac) / Math.max(80, userWpm);
  } else if (pageCount && pageCount > 0) {
    mins = (pageCount * remainingFrac * 60) / Math.max(5, userPph);
  }
  if (mins === null) return `${Math.round(100 - percentage)}% left`;
  if (mins < 1) return '<1 min left';
  if (mins < 60) return `~${Math.round(mins)} min left`;
  const hrs = Math.floor(mins / 60);
  const rem = Math.round(mins % 60);
  return rem === 0 ? `~${hrs} hr left` : `~${hrs} hr ${rem} min left`;
}

export function stripFileExtension(name: string): string {
  return name.replace(/\.(pdf|epub|txt)$/i, '').replace(/[_-]+/g, ' ').trim();
}
