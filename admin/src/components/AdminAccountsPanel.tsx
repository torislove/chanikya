import { useEffect, useState } from "react";
import { Loader2, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { adminFetch } from "../api/adminClient";

interface AccountRow {
  id: string;
  display_name: string;
  role_type: "buyer" | "business" | "professional";
  channel: string;
  contact_target: string;
  email?: string | null;
  avatar_url?: string | null;
  is_active: boolean;
  last_seen_at?: string | null;
}

export function AdminAccountsPanel({ serverUrl }: { serverUrl: string }) {
  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
      const res = await adminFetch<{ accounts: AccountRow[] }>(serverUrl, `/api/v1/admin/accounts${qs}`);
      setAccounts(res.accounts || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [serverUrl]);

  const patchAccount = async (id: string, patch: { role_type?: string; is_active?: boolean }) => {
    await adminFetch(serverUrl, `/api/v1/admin/accounts/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
    await load();
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => { e.preventDefault(); void load(); }}
        className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-4 text-xs"
      >
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search registered accounts by name, Gmail/email, or phone…"
            className="w-full rounded-xl border border-slate-200 pl-8 pr-3 py-2"
          />
        </div>
        <button type="submit" className="rounded-xl bg-slate-900 px-4 py-2 font-bold text-white cursor-pointer">
          Search
        </button>
        <button type="button" onClick={load} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 font-semibold cursor-pointer">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} Refresh
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Member</th>
              <th className="px-4 py-3">Provider &amp; Contact</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Account Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {accounts.map((acc) => (
              <tr key={acc.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    {acc.avatar_url ? (
                      <img src={acc.avatar_url} alt="" className="h-8 w-8 rounded-full object-cover" />
                    ) : (
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-amber-800">
                        <ShieldCheck className="h-4 w-4" />
                      </div>
                    )}
                    <span className="font-bold text-slate-900">{acc.display_name}</span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase mr-1.5 ${
                    acc.channel === "google" ? "bg-blue-100 text-blue-800" : "bg-slate-100 text-slate-700"
                  }`}>
                    {acc.channel}
                  </span>
                  <span className="text-slate-700">{acc.email || acc.contact_target}</span>
                </td>
                <td className="px-4 py-3">
                  <select
                    value={acc.role_type}
                    onChange={(e) => patchAccount(acc.id, { role_type: e.target.value })}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold"
                  >
                    <option value="buyer">Buyer / Visitor</option>
                    <option value="business">Business Owner</option>
                    <option value="professional">Doctor / Pro</option>
                  </select>
                </td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => patchAccount(acc.id, { is_active: !acc.is_active })}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                      acc.is_active ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700"
                    }`}
                  >
                    {acc.is_active ? "Active" : "Suspended"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
