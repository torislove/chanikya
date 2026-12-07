interface LedgerCell {
  label: string;
  value: string | number;
  highlight?: boolean;
}

/**
 * Blurred archival metrics ledger strip inspired by Viśvarūpa:
 * crisp hairline-divided tabular counters presenting verifiable totals at a glance.
 */
export function MetricsLedger({ cells }: { cells: LedgerCell[] }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)]/75 backdrop-blur-md">
      {cells.map((cell) => (
        <div key={cell.label} className="px-3.5 py-2.5">
          <div className="text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--ink-muted)] truncate">
            {cell.label}
          </div>
          <div
            className={`mt-0.5 font-mono-tabular text-sm font-semibold ${
              cell.highlight ? "text-[var(--accent)]" : "text-[var(--ink-primary)]"
            }`}
          >
            {cell.value}
          </div>
        </div>
      ))}
    </div>
  );
}
