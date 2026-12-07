import { useState } from "react";
import { CheckCircle2, Mail, Phone, ShieldCheck, X } from "lucide-react";
import { api } from "../../api/client";
import type { ChanikyaAccount } from "../../types";

interface AuthModalProps {
  onSuccess: (account: ChanikyaAccount) => void;
  onClose: () => void;
}

export function AuthModal({ onSuccess, onClose }: AuthModalProps) {
  const [channel, setChannel] = useState<"phone" | "email">("phone");
  const [displayName, setDisplayName] = useState("");
  const [roleType, setRoleType] = useState<"buyer" | "business" | "professional">("business");
  const [target, setTarget] = useState("");
  const [country, setCountry] = useState("IN");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [previewCode, setPreviewCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!target.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await api.sendOtp({ channel, target: target.trim(), country });
      setOtpSent(true);
      setPreviewCode(res.dev_preview_code || null);
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : "Could not send code.");
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpCode.trim().length !== 6) return;
    setBusy(true);
    setErr(null);
    try {
      const verified = await api.confirmOtp({
        channel,
        target: target.trim(),
        code: otpCode.trim(),
        country,
      });
      const login = await api.otpLogin({
        channel,
        target: target.trim(),
        country,
        verification_token: verified.verification_token,
        display_name: displayName.trim() || "Chanikya Member",
        role_type: roleType,
      });
      window.dispatchEvent(new Event("chanikya:auth-changed"));
      onSuccess(login.account);
      onClose();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : "Verification failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-3xl border border-gold/50 bg-surface p-6 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-gold">
              <ShieldCheck className="w-4 h-4" /> 1-Tap Business &amp; Pro Sign-In
            </div>
            <h2 className="font-heading text-lg font-bold text-ink mt-0.5">
              Sign in to Chanikya &amp; Chanikya Sabha
            </h2>
            <p className="text-xs text-ink-dim">
              Syncs your websites, Circles, interests &amp; video calls across devices via instant OTP.
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-surface-2 text-ink-dim cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => { setChannel("phone"); setOtpSent(false); setErr(null); }}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
              channel === "phone" ? "border-gold bg-gold/15 text-gold" : "border-border bg-surface-2 text-ink-dim"
            }`}
          >
            <Phone className="w-3.5 h-3.5" /> Mobile OTP
          </button>
          <button
            type="button"
            onClick={() => { setChannel("email"); setOtpSent(false); setErr(null); }}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
              channel === "email" ? "border-gold bg-gold/15 text-gold" : "border-border bg-surface-2 text-ink-dim"
            }`}
          >
            <Mail className="w-3.5 h-3.5" /> Email OTP
          </button>
        </div>

        {!otpSent ? (
          <form onSubmit={handleSend} className="space-y-3">
            <input
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your Name or Business Name *"
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-xs text-ink"
            />
            <select
              value={roleType}
              onChange={(e) => setRoleType(e.target.value as "buyer" | "business" | "professional")}
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-xs text-ink"
            >
              <option value="business">Business Owner / Shop / Manufacturer</option>
              <option value="professional">Independent Professional / Freelancer</option>
              <option value="buyer">Buyer / Procurement / Explorer</option>
            </select>
            <div className="flex gap-2">
              {channel === "phone" && (
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="px-2.5 py-2.5 rounded-xl bg-surface-2 border border-border text-xs text-ink"
                >
                  <option value="IN">IN</option>
                  <option value="US">US</option>
                  <option value="GB">UK</option>
                  <option value="AU">AU</option>
                  <option value="AE">AE</option>
                </select>
              )}
              <input
                required
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                placeholder={channel === "phone" ? "+91 98480 45566" : "care@yourcompany.com"}
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-xs text-ink"
              />
            </div>
            {err && <div className="text-xs text-red-500">{err}</div>}
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-full bg-gold text-black text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {busy ? "Sending Code…" : "Send 6-Digit OTP"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyLogin} className="space-y-3">
            <div className="text-xs text-ink-dim">
              Enter the 6-digit code sent to <strong className="text-ink">{target}</strong>
            </div>
            {previewCode && (
              <div className="p-2.5 rounded-xl bg-gold/10 border border-gold/40 text-xs font-mono-tabular text-gold">
                Dev Preview OTP: <strong>{previewCode}</strong>
              </div>
            )}
            <input
              required
              maxLength={6}
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ""))}
              placeholder="6-digit OTP"
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm font-mono-tabular tracking-widest text-ink"
            />
            {err && <div className="text-xs text-red-500">{err}</div>}
            <button
              type="submit"
              disabled={busy || otpCode.length !== 6}
              className="w-full py-2.5 rounded-full bg-gold text-black text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              {busy ? "Signing In…" : "Verify & Sign In"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
