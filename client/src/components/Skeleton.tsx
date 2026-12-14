interface TableSkeletonProps {
  rows?: number;
  columns?: number;
}

export function TableSkeleton({ rows = 5, columns = 7 }: TableSkeletonProps) {
  return (
    <div className="skeleton-table" aria-hidden="true">
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div className="skeleton-row" key={`row-${rowIndex}`}>
          {Array.from({ length: columns }).map((__, columnIndex) => (
            <span
              key={`cell-${rowIndex}-${columnIndex}`}
              className={`skeleton-block${columnIndex === 0 ? ' skeleton-block-wide' : ''}`}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function CardSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="skeleton-cards" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <div className="skeleton-card" key={`card-${index}`}>
          <span className="skeleton-block skeleton-block-sm" />
          <span className="skeleton-block skeleton-block-lg" />
          <span className="skeleton-block" />
        </div>
      ))}
    </div>
  );
}
