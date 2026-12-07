export function BrowseStatus({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div className="rounded-[var(--panel-radius)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-8 text-center text-sm text-[var(--ink-muted)]">
      <p role="status">{message}</p>
      {retry && (
        <button type="button" onClick={retry} className="mt-3 rounded-full border border-[var(--border-strong)] px-4 py-2 font-semibold text-[var(--ink-primary)]">
          Try again
        </button>
      )}
    </div>
  );
}
