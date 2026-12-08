import { useEffect, useState } from "react";
import { BadgeCheck, BriefcaseBusiness, IndianRupee, RefreshCw, ShieldAlert } from "lucide-react";
import { adminFetch } from "../api/adminClient";

interface AdminInvestorRow {
  id: string;
  slug: string;
  investor_name: string;
  investor_type: string;
  firm_or_fund?: string | null;
  city: string;
  country: string;
  ticket_min_inr: number;
  ticket_max_inr: number;
  preferred_sectors: string[];
  thesis_summary: string;
  linkedin_or_fund_url?: string | null;
  contact_email?: string | null;
  verification_status: string;
  is_active: boolean;
  created_at: string;
}

interface AdminPitchOrderRow {
  id: string;
  handle: string;
  startup_name: string;
  amount_paise: number;
  currency: string;
  payment_channel: string;
  payment_reference: string;
  payment_status: string;
  created_at: string;
}

export function AdminInvestorsPitchesPanel({ serverUrl }: { serverUrl: string }) {
  const [investors, setInvestors] = useState<AdminInvestorRow[]>([]);
  const [orders, setOrders] = useState<AdminPitchOrderRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [invRes, ordRes] = await Promise.all([
        adminFetch<{ investors: AdminInvestorRow[] }>(serverUrl, "/api/v1/admin/investors"),
        adminFetch<{ orders: AdminPitchOrderRow[] }>(serverUrl, "/api/v1/admin/pitches/orders"),
      ]);
      setInvestors(invRes.investors || []);
      setOrders(ordRes.orders || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load investors & ₹200 pitch orders.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [serverUrl]);

  const setInvestorStatus = async (inv: AdminInvestorRow, verification_status: "verified" | "needs_update") => {
    setNotice(null);
    setError(null);
    try {
      await adminFetch(serverUrl, `/api/v1/admin/investors/${encodeURIComponent(inv.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ verification_status, is_active: verification_status === "verified" }),
      });
      setNotice(`Investor ${inv.investor_name} updated to ${verification_status}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update investor verification.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <BriefcaseBusiness className="h-4 w-4 text-amber-500" /> Angel Investors, VCs &amp; ₹200 Startup Pitch Orders
          </h2>
          <p className="text-xs text-slate-500">
            Verify enrolled angel investors/syndicates (zero brokerage) and track ₹200 Startup Pitch checkouts.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      {notice && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">{notice}</div>}
      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">{error}</div>}

      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-xs">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
          Enrolled Investors ({investors.length})
        </h3>
        <div className="space-y-2.5">
          {investors.map((inv) => (
            <div key={inv.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 p-3 text-xs">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-900">{inv.investor_name}</span>
                  {inv.firm_or_fund && <span className="text-slate-600">· {inv.firm_or_fund}</span>}
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                    {inv.investor_type}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      inv.verification_status === "verified"
                        ? "bg-emerald-100 text-emerald-800"
                        : inv.verification_status === "needs_update"
                          ? "bg-red-100 text-red-700"
                          : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {inv.verification_status}
                  </span>
                </div>
                <div className="text-slate-600">
                  {inv.city}, {inv.country} · Ticket ₹{inv.ticket_min_inr.toLocaleString("en-IN")} – ₹{inv.ticket_max_inr.toLocaleString("en-IN")}
                  {inv.preferred_sectors?.length ? ` · ${inv.preferred_sectors.join(", ")}` : ""}
                </div>
                <p className="text-slate-500">{inv.thesis_summary}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setInvestorStatus(inv, "verified")}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                >
                  <BadgeCheck className="h-3.5 w-3.5" /> Verify Investor
                </button>
                <button
                  type="button"
                  onClick={() => setInvestorStatus(inv, "needs_update")}
                  className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                >
                  <ShieldAlert className="h-3.5 w-3.5" /> Needs Update
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-xs">
        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
          <IndianRupee className="h-3.5 w-3.5 text-amber-600" /> ₹200 Startup Pitch Orders ({orders.length})
        </h3>
        {orders.length === 0 ? (
          <p className="text-xs text-slate-500">No ₹200 startup pitch orders recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Startup</th>
                  <th className="py-2 pr-3">Handle</th>
                  <th className="py-2 pr-3">Fee</th>
                  <th className="py-2 pr-3">Channel</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Reference</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((ord) => (
                  <tr key={ord.id} className="border-b border-slate-100">
                    <td className="py-2 pr-3 font-semibold text-slate-900">{ord.startup_name}</td>
                    <td className="py-2 pr-3 font-mono text-slate-600">@{ord.handle}</td>
                    <td className="py-2 pr-3 font-semibold text-emerald-700">₹{(ord.amount_paise / 100).toFixed(0)}</td>
                    <td className="py-2 pr-3 uppercase text-slate-600">{ord.payment_channel}</td>
                    <td className="py-2 pr-3">{ord.payment_status}</td>
                    <td className="py-2 font-mono text-[11px] text-slate-500">{ord.payment_reference}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
