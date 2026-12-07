import { useState } from "react";
import { Plus, Trash2, Users, Video, X } from "lucide-react";
import { api } from "../../api/client";
import type { ChanikyaCircle } from "../../types";

interface CirclesPanelProps {
  subscriberId: string;
  circles: ChanikyaCircle[];
  activeCircleId: string | null;
  onSelectCircle: (circleId: string | null) => void;
  onRefresh: () => void;
  onStartVideoCall: (title: string, slug?: string) => void;
  onNavigate: (route: string) => void;
}

export function CirclesPanel({
  subscriberId,
  circles,
  activeCircleId,
  onSelectCircle,
  onRefresh,
  onStartVideoCall,
  onNavigate,
}: CirclesPanelProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [kind, setKind] = useState("suppliers");
  const [busy, setBusy] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return;
    setBusy(true);
    try {
      await api.createCircle({ subscriber_id: subscriberId, name: name.trim(), circle_kind: kind });
      setName("");
      setShowCreate(false);
      onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveMember = async (circleId: string, slug: string) => {
    await api.removeCircleMember(circleId, slug, subscriberId);
    onRefresh();
  };

  return (
    <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--brand-gold)]">
            <Users className="w-3.5 h-3.5" /> Chanikya Circles (Mandala)
          </div>
          <p className="text-[11px] text-[var(--ink-muted)]">Organize trusted businesses &amp; professionals.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 px-2.5 py-1 rounded-full bg-[var(--accent-soft)] border border-[var(--border-gold)] text-[11px] font-bold text-[var(--brand-gold)] cursor-pointer"
        >
          <Plus className="w-3 h-3" /> New Circle
        </button>
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} className="p-2.5 rounded-xl border border-[var(--border-gold)] bg-[var(--bg-canvas)] space-y-2">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Circle name (e.g. Guntur Suppliers, VIP Clients)"
            className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs"
          />
          <div className="flex gap-1.5">
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value)}
              className="flex-1 px-2 py-1.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs"
            >
              <option value="suppliers">Suppliers &amp; Factories</option>
              <option value="buyers">Buyers &amp; Clients</option>
              <option value="peers">Local Trade Peers</option>
              <option value="advisors">Advisors &amp; Pros</option>
              <option value="custom">Custom Circle</option>
            </select>
            <button
              type="submit"
              disabled={busy}
              className="px-3 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-bold cursor-pointer"
            >
              Create
            </button>
          </div>
        </form>
      )}

      {circles.length === 0 ? (
        <p className="text-[11px] text-[var(--ink-muted)]">
          No Circles yet. Create one above or click <strong>+ Circle</strong> on any business or professional to add them.
        </p>
      ) : (
        <div className="space-y-2">
          {circles.map((c) => {
            const active = activeCircleId === c.id;
            return (
              <div
                key={c.id}
                className={`rounded-xl border p-2.5 space-y-2 transition ${
                  active ? "border-[var(--brand-gold)] bg-[var(--accent-soft)]" : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectCircle(active ? null : c.id)}
                    className="text-left text-xs font-bold text-[var(--ink-primary)] hover:text-[var(--brand-gold)] cursor-pointer truncate"
                  >
                    {c.name} <span className="text-[10px] font-normal text-[var(--ink-muted)]">({c.member_count})</span>
                  </button>
                </div>
                {c.members.length > 0 && (
                  <div className="space-y-1">
                    {c.members.map((m) => (
                      <div key={m.slug} className="flex items-center justify-between gap-1 text-[11px]">
                        <button
                          type="button"
                          onClick={() => onNavigate(`/b/${m.slug}`)}
                          className="truncate text-[var(--ink-secondary)] hover:underline cursor-pointer text-left"
                        >
                          {m.trade_name} · {m.city}
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            title="Start Video Call"
                            onClick={() => onStartVideoCall(`Call with ${m.trade_name}`, m.slug)}
                            className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--brand-gold)] cursor-pointer"
                          >
                            <Video className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            title="Remove from circle"
                            onClick={() => void handleRemoveMember(c.id, m.slug)}
                            className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--ink-muted)] hover:text-red-500 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

interface AddToCircleModalProps {
  subscriberId: string;
  targetSlug: string;
  targetName: string;
  circles: ChanikyaCircle[];
  onAdded: (msg: string) => void;
  onClose: () => void;
}

export function AddToCircleModal({
  subscriberId,
  targetSlug,
  targetName,
  circles,
  onAdded,
  onClose,
}: AddToCircleModalProps) {
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);

  const pickCircle = async (circleId: string) => {
    setBusy(true);
    try {
      const res = await api.addCircleMember(circleId, { subscriber_id: subscriberId, profile_slug: targetSlug });
      onAdded(res.detail);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const createAndAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newName.trim().length < 2) return;
    setBusy(true);
    try {
      const created = await api.createCircle({
        subscriber_id: subscriberId,
        name: newName.trim(),
        circle_kind: "custom",
      });
      const added = await api.addCircleMember(created.circle.id, {
        subscriber_id: subscriberId,
        profile_slug: targetSlug,
      });
      onAdded(added.detail);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-sm rounded-3xl border border-gold/50 bg-[var(--bg-panel)] p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-[var(--brand-gold)]">Add to Chanikya Circle</div>
            <h3 className="font-heading text-base font-bold text-[var(--ink-primary)]">{targetName}</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {circles.length > 0 && (
          <div className="space-y-1.5">
            {circles.map((c) => (
              <button
                key={c.id}
                type="button"
                disabled={busy}
                onClick={() => void pickCircle(c.id)}
                className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-semibold hover:border-[var(--border-gold)] cursor-pointer"
              >
                <span>{c.name}</span>
                <span className="text-[11px] text-[var(--brand-gold)]">+ Add</span>
              </button>
            ))}
          </div>
        )}

        <form onSubmit={createAndAdd} className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
          <div className="text-[11px] font-semibold text-[var(--ink-muted)]">Or create a new Circle:</div>
          <div className="flex gap-2">
            <input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Trusted Suppliers"
              className="flex-1 px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs"
            />
            <button
              type="submit"
              disabled={busy}
              className="px-3.5 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-bold cursor-pointer"
            >
              Add
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
