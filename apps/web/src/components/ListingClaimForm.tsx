import { useState, type FormEvent } from "react";
import { api } from "../api/client";

export function ListingClaimForm({ onClaimed }: { onClaimed: (message: string) => void }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    setPending(true);
    setError("");
    try {
      const result = await api.claimListing(String(values.get("slug")).trim().toLowerCase(), String(values.get("code")).trim());
      form.reset();
      onClaimed(result.detail);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Listing access could not be recovered.");
    } finally {
      setPending(false);
    }
  };

  return (
    <details className="rounded-xl border border-[var(--border-subtle)] px-4 py-3 text-sm">
      <summary className="cursor-pointer font-semibold">Claim or recover a business listing</summary>
      <p className="mt-2 text-xs text-[var(--ink-muted)]">
        Use the one-time code issued by a Chanikya operator after they verify your ownership. Claiming transfers access for this listing to your current browser.
      </p>
      <form onSubmit={submit} className="mt-3 flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-xs">
          Website slug
          <input name="slug" required minLength={3} maxLength={49} placeholder="your-business"
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
        </label>
        <label className="grid gap-1 text-xs">
          Claim code
          <input name="code" type="password" required autoComplete="off" minLength={43} maxLength={43}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
        </label>
        <button type="submit" disabled={pending} className="rounded-full border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold">
          {pending ? "Claiming…" : "Claim listing"}
        </button>
      </form>
      {error && <p role="alert" className="mt-2 text-xs text-[var(--bad)]">{error}</p>}
    </details>
  );
}
