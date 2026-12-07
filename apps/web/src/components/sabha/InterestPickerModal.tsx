import { useState } from "react";
import {
  Briefcase,
  Building2,
  Calculator,
  Check,
  Code2,
  Factory,
  Gem,
  Hammer,
  Package,
  Scale,
  Scissors,
  ShoppingBag,
  Sparkles,
  Stethoscope,
  Sun,
  Truck,
  Utensils,
  Wheat,
  X,
} from "lucide-react";
import { api } from "../../api/client";

export const INTEREST_OPTIONS = [
  { id: "Dentists", label: "Healthcare & Dentists", icon: Stethoscope },
  { id: "CNC Machining", label: "Manufacturing & CNC", icon: Factory },
  { id: "Spices & Agri Exports", label: "Spices & Agri Exports", icon: Wheat },
  { id: "Packaging", label: "Packaging & Boxes", icon: Package },
  { id: "Chartered Accountants", label: "Finance, Tax & CA", icon: Calculator },
  { id: "Logistics & Freight", label: "Logistics & Freight", icon: Truck },
  { id: "Solar", label: "Solar & Green Energy", icon: Sun },
  { id: "Restaurants", label: "Food & Restaurants", icon: Utensils },
  { id: "Retail & Kirana", label: "Shops & Retail", icon: ShoppingBag },
  { id: "Lawyers", label: "Legal & Advisory", icon: Scale },
  { id: "Software & IT", label: "Tech & Freelancers", icon: Code2 },
  { id: "Contractors", label: "Builders & Contractors", icon: Hammer },
  { id: "Textiles", label: "Textiles & Apparel", icon: Scissors },
  { id: "Jewellery", label: "Jewellery & Crafts", icon: Gem },
  { id: "Real Estate", label: "Commercial Spaces", icon: Building2 },
  { id: "Business Consulting", label: "B2B Consulting", icon: Briefcase },
] as const;

interface InterestPickerModalProps {
  initialInterests: string[];
  subscriberId: string;
  onSaved: (interests: string[]) => void;
  onClose: () => void;
}

export function InterestPickerModal({
  initialInterests,
  subscriberId,
  onSaved,
  onClose,
}: InterestPickerModalProps) {
  const [selected, setSelected] = useState<string[]>(initialInterests);
  const [saving, setSaving] = useState(false);

  const toggle = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await api.saveInterests(selected, subscriberId);
      onSaved(res.interests);
      onClose();
    } catch {
      onSaved(selected);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-2xl rounded-3xl border border-gold/50 bg-surface p-5 sm:p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-gold">
              <Sparkles className="w-3.5 h-3.5" /> Personalize Your Chanikya Sabha
            </div>
            <h2 className="font-heading text-lg sm:text-xl font-bold text-ink mt-0.5">
              What industries &amp; professionals are you interested in?
            </h2>
            <p className="text-xs text-ink-dim">
              Tap categories below to customize your For You feed, Business Stories &amp; supplier discovery.
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-surface-2 text-ink-dim cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {INTEREST_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = selected.some((s) => s.toLowerCase() === opt.id.toLowerCase());
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => toggle(opt.id)}
                className={`relative p-3 rounded-2xl border text-left transition cursor-pointer flex flex-col gap-2 ${
                  active
                    ? "border-gold bg-gold/15 text-ink shadow-sm"
                    : "border-border bg-surface-2 text-ink-dim hover:border-gold/40 hover:text-ink"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={`w-8 h-8 rounded-xl flex items-center justify-center ${active ? "bg-gold text-black" : "bg-surface text-gold"}`}>
                    <Icon className="w-4 h-4" />
                  </span>
                  {active && <Check className="w-4 h-4 text-gold" />}
                </div>
                <span className="text-xs font-semibold leading-tight text-ink">{opt.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
          <span className="text-xs text-ink-dim">{selected.length} interests selected</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full border border-border text-xs font-semibold text-ink-dim cursor-pointer"
            >
              Skip
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="px-5 py-2 rounded-full bg-gold text-black text-xs font-bold hover:opacity-90 cursor-pointer disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save Interests & Personalize Feed"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
