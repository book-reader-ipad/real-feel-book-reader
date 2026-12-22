import type { BookRecord } from '../../types';

interface BookCoverProps {
  book: BookRecord;
  size?: 'sm' | 'md' | 'hero';
  progress?: number;
  className?: string;
  showPagesEdge?: boolean;
}

export function BookCover({
  book,
  size = 'md',
  progress = 0,
  className = '',
  showPagesEdge = true,
}: BookCoverProps) {
  const accent = book.coverAccent ?? '#1B433B';
  const formatLabel = book.format.toUpperCase();

  const titleSizeClass =
    size === 'hero'
      ? 'text-xl leading-tight'
      : size === 'sm'
        ? 'text-[11px] leading-tight'
        : 'text-[15px] leading-snug';

  return (
    <div className={`${showPagesEdge ? 'book-object-pages' : ''} ${className}`}>
      <div
        className="book-object book-card-lift relative aspect-[2/3] w-full overflow-hidden"
        style={{ backgroundColor: accent }}
      >
        {book.coverDataUrl ? (
          <img
            src={book.coverDataUrl}
            alt={book.title}
            className="h-full w-full object-cover"
            loading="lazy"
            decoding="async"
            draggable={false}
          />
        ) : (
          <div className="cloth-cover flex h-full w-full flex-col justify-between p-[12%] text-[#F4EFE4]">
            {/* Blind-debossed inner hairline */}
            <div
              className="pointer-events-none absolute inset-[6%] rounded-[2px]"
              style={{ border: '1px solid rgba(244, 239, 228, 0.24)' }}
            />
            <div className="relative z-[2] flex items-center justify-between pt-1">
              <span className="text-[9px] font-semibold tracking-[0.18em] text-[#E5D6BA]/85">
                {formatLabel}
              </span>
            </div>

            <div className="relative z-[2] my-auto pr-1">
              <h3
                className={`font-display line-clamp-4 font-semibold tracking-[-0.015em] text-[#FAF7F0] ${titleSizeClass}`}
              >
                {book.title}
              </h3>
              <div
                className="mt-3 h-[1.5px] w-8 rounded-full"
                style={{ backgroundColor: '#D5A978' }}
              />
            </div>

            <div className="relative z-[2] pb-1">
              <p className="truncate text-[10px] font-medium uppercase tracking-[0.14em] text-[#E5D6BA]/85">
                {book.author}
              </p>
            </div>
          </div>
        )}

        {/* Quiet woven ribbon bookmark peeking at top-right when book is in progress */}
        {progress > 2 && progress < 99 && size !== 'sm' && (
          <div
            aria-hidden="true"
            className="absolute right-[11%] top-0 z-[5] h-7 w-2.5 shadow-sm"
            style={{
              background: 'linear-gradient(180deg, #C96F4B 0%, #A85334 100%)',
              clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 78%, 0 100%)',
            }}
          />
        )}

        {/* Format badge overlay on image covers — bottom-right keeps cover text untouched */}
        {book.coverDataUrl && size !== 'sm' && (
          <span className="absolute bottom-2.5 right-2.5 z-[5] rounded-md bg-black/50 px-1.5 py-0.5 text-[9px] font-semibold tracking-[0.1em] text-white/95 backdrop-blur-md">
            {formatLabel}
          </span>
        )}
      </div>
    </div>
  );
}
