import { useMemo } from 'react';
import { Flame, Clock, BookCheck, Gauge, ArrowUpRight } from 'lucide-react';
import type { BookRecord, ReadingProgressRecord, ReadingSessionRecord } from '../../types';
import {
  estimateRemainingLabel,
  formatDayKey,
  formatDuration,
  formatRelativeDate,
} from '../../lib/formatters';

interface InsightsViewProps {
  books: BookRecord[];
  progressMap: Record<string, ReadingProgressRecord>;
  sessions: ReadingSessionRecord[];
  userWpm: number;
  userPph: number;
  onOpenBook: (book: BookRecord) => void;
}

export function InsightsView({
  books,
  progressMap,
  sessions,
  userWpm,
  userPph,
  onOpenBook,
}: InsightsViewProps) {
  const stats = useMemo(() => {
    const totalSec = sessions.reduce((sum, s) => sum + s.durationSec, 0);
    const totalPages = sessions.reduce((sum, s) => sum + (s.pagesAdvanced ?? 0), 0);
    const completed = books.filter(
      (b) => b.completedAt || (progressMap[b.id]?.percentage ?? 0) >= 98.5,
    ).length;

    // Daily streak calculation (consecutive days ending today or yesterday)
    const activeDays = new Set(sessions.map((s) => formatDayKey(s.startedAt)));
    let streak = 0;
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const cursor = new Date(today);
    if (!activeDays.has(formatDayKey(cursor.getTime()))) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (activeDays.has(formatDayKey(cursor.getTime()))) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }

    // 14-day activity bars — bucket once in O(n) instead of filtering 14 times
    const minsByDay = new Map<string, number>();
    for (const s of sessions) {
      const k = formatDayKey(s.startedAt);
      minsByDay.set(k, (minsByDay.get(k) ?? 0) + s.durationSec / 60);
    }
    const days: Array<{ key: string; label: string; minutes: number }> = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = formatDayKey(d.getTime());
      days.push({
        key,
        label: d.toLocaleDateString(undefined, { weekday: 'narrow' }),
        minutes: Math.round((minsByDay.get(key) ?? 0) * 10) / 10,
      });
    }
    const maxMins = Math.max(10, ...days.map((d) => d.minutes));

    return { totalSec, totalPages, completed, streak, days, maxMins };
  }, [books, progressMap, sessions]);

  const bookMap = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);

  return (
    <main className="mx-auto max-w-6xl px-5 pb-16 pt-8 sm:px-8">
      <div className="mb-8">
        <p
          className="text-[11px] font-semibold uppercase tracking-[0.14em]"
          style={{ color: 'var(--app-accent)' }}
        >
          Local Reading Rhythm
        </p>
        <h1 className="font-display mt-1.5 text-3xl font-medium tracking-[-0.025em] sm:text-4xl">
          Insights & Pace
        </h1>
        <p className="mt-2 max-w-xl text-sm" style={{ color: 'var(--app-muted)' }}>
          Computed privately from your own reading sessions inside this browser. Nothing is
          shared or benchmarked against external profiles.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[
          {
            label: 'Reading Streak',
            value: `${stats.streak} day${stats.streak === 1 ? '' : 's'}`,
            sub: stats.streak > 0 ? 'Active streak' : 'Start today',
            Icon: Flame,
          },
          {
            label: 'Time Read',
            value: stats.totalSec > 0 ? formatDuration(stats.totalSec) : '0m',
            sub: `${sessions.length} recorded session${sessions.length === 1 ? '' : 's'}`,
            Icon: Clock,
          },
          {
            label: 'Your Pace',
            value: `${userWpm} wpm`,
            sub: `~${userPph} PDF pages / hr`,
            Icon: Gauge,
          },
          {
            label: 'Finished',
            value: `${stats.completed}`,
            sub: `of ${books.length} on shelf`,
            Icon: BookCheck,
          },
        ].map(({ label, value, sub, Icon }) => (
          <div
            key={label}
            className="rounded-2xl p-5"
            style={{
              backgroundColor: 'var(--app-surface)',
              border: '1px solid var(--app-border)',
            }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium" style={{ color: 'var(--app-muted)' }}>
                {label}
              </span>
              <Icon className="h-4 w-4" style={{ color: 'var(--app-accent)' }} />
            </div>
            <p className="tabular-nums font-display mt-3 text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
              {value}
            </p>
            <p className="mt-1 text-[11px]" style={{ color: 'var(--app-muted)' }}>
              {sub}
            </p>
          </div>
        ))}
      </div>

      {/* 14-Day Activity Chart */}
      <section
        className="mt-6 rounded-3xl p-6"
        style={{
          backgroundColor: 'var(--app-surface)',
          border: '1px solid var(--app-border)',
        }}
      >
        <div className="mb-5 flex items-baseline justify-between">
          <div>
            <h2 className="font-display text-xl font-medium">Last 14 Days</h2>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--app-muted)' }}>
              Minutes spent in focused reading
            </p>
          </div>
          <span className="tabular-nums text-xs font-medium" style={{ color: 'var(--app-muted)' }}>
            Peak: {Math.round(stats.maxMins)}m
          </span>
        </div>

        <div className="flex h-40 items-end justify-between gap-2">
          {stats.days.map((d) => {
            const pct = d.minutes > 0 ? Math.max(8, (d.minutes / stats.maxMins) * 100) : 3;
            return (
              <div key={d.key} className="flex flex-1 flex-col items-center gap-2">
                <div className="flex h-32 w-full items-end justify-center">
                  <div
                    title={`${d.key}: ${d.minutes} min`}
                    className="h-full w-full max-w-[28px] origin-bottom rounded-t-lg transition-transform duration-300"
                    style={{
                      transform: `scaleY(${Math.max(0.03, Math.min(1, pct / 100))})`,
                      backgroundColor:
                        d.minutes > 0 ? 'var(--app-accent)' : 'rgba(127,127,127,0.14)',
                    }}
                  />
                </div>
                <span
                  className="text-[10.5px] font-medium"
                  style={{ color: 'var(--app-muted)' }}
                >
                  {d.label}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Time Remaining Per Book */}
      <section className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div
          className="rounded-3xl p-6"
          style={{
            backgroundColor: 'var(--app-surface)',
            border: '1px solid var(--app-border)',
          }}
        >
          <h2 className="font-display mb-4 text-xl font-medium">Estimated Time Remaining</h2>
          <div className="divide-y" style={{ borderColor: 'var(--app-border)' }}>
            {books.map((book) => {
              const pct = progressMap[book.id]?.percentage ?? 0;
              const eta = estimateRemainingLabel(
                pct,
                book.wordCount,
                book.pageCount,
                userWpm,
                userPph,
              );
              return (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => onOpenBook(book)}
                  className="press-scale hover-subtle flex w-full items-center justify-between gap-4 rounded-xl px-2 py-3 text-left"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{book.title}</p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <div
                        className="h-1.5 w-28 overflow-hidden rounded-full"
                        style={{ backgroundColor: 'rgba(127,127,127,0.16)' }}
                      >
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: 'var(--app-accent)',
                          }}
                        />
                      </div>
                      <span
                        className="tabular-nums text-[11px]"
                        style={{ color: 'var(--app-muted)' }}
                      >
                        {Math.round(pct)}%
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-xs font-medium">
                    <span className="tabular-nums" style={{ color: 'var(--app-muted)' }}>
                      {eta}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 opacity-50" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Recent Sessions Log */}
        <div
          className="rounded-3xl p-6"
          style={{
            backgroundColor: 'var(--app-surface)',
            border: '1px solid var(--app-border)',
          }}
        >
          <h2 className="font-display mb-4 text-xl font-medium">Recent Sessions</h2>
          {sessions.length === 0 ? (
            <div className="py-10 text-center text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
              Open any book and read for a minute — Folio will automatically log your reading
              sessions and learn your personal pace.
            </div>
          ) : (
            <div className="space-y-2.5">
              {sessions.slice(0, 8).map((s) => {
                const bk = bookMap.get(s.bookId);
                return (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5"
                    style={{ backgroundColor: 'rgba(127,127,127,0.06)' }}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">
                        {bk?.title ?? 'Removed edition'}
                      </p>
                      <p className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                        {formatRelativeDate(s.endedAt)} · Ended at {Math.round(s.endPercentage)}%
                      </p>
                    </div>
                    <span
                      className="tabular-nums shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold"
                      style={{
                        backgroundColor: 'var(--app-accent-soft)',
                        color: 'var(--app-accent)',
                      }}
                    >
                      {formatDuration(s.durationSec)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
