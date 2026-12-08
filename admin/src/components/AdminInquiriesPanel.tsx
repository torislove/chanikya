import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, Mail, RefreshCw } from "lucide-react";
import { adminFetch } from "../api/adminClient";

interface InquiryRow {
  id: string;
  ticket_code: string;
  sender_name: string;
  sender_email?: string | null;
  sender_phone?: string | null;
  subject_category: string;
  city?: string | null;
  country: string;
  related_slug?: string | null;
  message: string;
  status: "open" | "in_progress" | "resolved" | "archived";
  admin_notes?: string | null;
  resolved_by?: string | null;
  created_at: string;
}

export function AdminInquiriesPanel({ serverUrl }: { serverUrl: string }) {
  const [items, setItems] = useState<InquiryRow[]>([]);
  const [filter, setFilter] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const qs = filter ? `?status=${encodeURIComponent(filter)}` : "";
      const res = await adminFetch<{ inquiries: InquiryRow[] }>(serverUrl, `/api/v1/admin/inquiries${qs}`);
      setItems(res.inquiries || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [serverUrl, filter]);

  const updateStatus = async (row: InquiryRow, status: InquiryRow["status"]) => {
    await adminFetch(serverUrl, `/api/v1/admin/inquiries/${row.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status, admin_notes: notes[row.id] ?? row.admin_notes ?? null }),
    });
    await load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-4 text-xs">
        <div className="flex flex-wrap gap-1.5">
          {["", "open", "in_progress", "resolved", "archived"].map((st) => (
            <button
              key={st || "all"}
              type="button"
              onClick={() => setFilter(st)}
              className={`rounded-full px-3 py-1 font-semibold capitalize cursor-pointer ${
                filter === st ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600"
              }`}
            >
              {st ? st.replace("_", " ") : "All Tickets"}
            </button>
          ))}
        </div>
        <button type="button" onClick={load} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 font-semibold cursor-pointer">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} Refresh
        </button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          No support inquiries in this queue yet. Messages submitted at `/contact` appear here automatically.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((row) => (
            <div key={row.id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-amber-700">{row.ticket_code}</span>
                    <span className="font-bold text-slate-900">{row.sender_name}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase">{row.subject_category.replaceAll("_", " ")}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap gap-2">
                    {row.sender_email && <span className="inline-flex items-center gap-1"><Mail className="h-3 w-3" /> {row.sender_email}</span>}
                    {row.sender_phone && <span>{row.sender_phone}</span>}
                    {row.city && <span>{row.city}, {row.country}</span>}
                    {row.related_slug && <span>Site: /{row.related_slug}</span>}
                  </div>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                  row.status === "resolved" ? "bg-emerald-100 text-emerald-800" : row.status === "open" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-700"
                }`}>
                  {row.status.replace("_", " ")}
                </span>
              </div>

              <p className="rounded-xl bg-slate-50 p-3 text-slate-700 whitespace-pre-wrap">{row.message}</p>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={notes[row.id] ?? row.admin_notes ?? ""}
                  onChange={(e) => setNotes((prev) => ({ ...prev, [row.id]: e.target.value }))}
                  placeholder="Internal resolution notes…"
                  className="flex-1 min-w-[200px] rounded-xl border border-slate-200 px-3 py-1.5"
                />
                <button type="button" onClick={() => updateStatus(row, "in_progress")} className="rounded-xl border border-slate-200 px-3 py-1.5 font-semibold cursor-pointer">
                  Mark In Progress
                </button>
                <button type="button" onClick={() => updateStatus(row, "resolved")} className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 font-bold text-white cursor-pointer">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Resolve
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
