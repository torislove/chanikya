import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Mail, Phone, Search, ShieldCheck, X } from "lucide-react";
import { api } from "../../api/client";
import type { ChanikyaAccount } from "../../types";

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (cfg: {
            client_id: string;
            callback: (res: { credential?: string }) => void;
          }) => void;
          renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
        };
      };
    };
  }
}

export function GoogleLogoSvg() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z" />
    </svg>
  );
}

interface AuthCardProps {
  onSuccess: (account: ChanikyaAccount) => void;
  onClose?: () => void;
  title?: string;
}

export function AuthCard({ onSuccess, onClose, title = "Sign in with Google, Email, or Mobile" }: AuthCardProps) {
  const [channel, setChannel] = useState<"phone" | "email">("phone");
  const [displayName, setDisplayName] = useState("");
  const [roleType, setRoleType] = useState<"buyer" | "business" | "professional" | "startup" | "investor">("buyer");
  const [target, setTarget] = useState("");
  const [country, setCountry] = useState("IN");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [previewCode, setPreviewCode] = useState<string | null>(null);
  const [googleClientId, setGoogleClientId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    api
      .authProviders()
      .then((res) => {
        if (res.google_enabled && res.google_client_id) {
          setGoogleClientId(res.google_client_id);
        }
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!googleClientId || !googleBtnRef.current) return;
    const renderBtn = () => {
      const gId = window.google?.accounts?.id;
      if (!gId || !googleBtnRef.current) return;
      googleBtnRef.current.innerHTML = "";
      gId.initialize({
        client_id: googleClientId,
        callback: async (resp) => {
          if (!resp.credential) return;
          setBusy(true);
          setErr(null);
          try {
            const login = await api.googleLogin({ credential: resp.credential, role_type: roleType });
            window.dispatchEvent(new Event("chanikya:auth-changed"));
            onSuccess(login.account);
            onClose?.();
          } catch (ex) {
            setErr(ex instanceof Error ? ex.message : "Google Sign-In failed.");
          } finally {
            setBusy(false);
          }
        },
      });
      gId.renderButton(googleBtnRef.current, {
        theme: "outline",
        size: "large",
        shape: "pill",
        width: 340,
        text: "continue_with",
      });
    };

    if (window.google?.accounts?.id) {
      renderBtn();
      return;
    }
    const existing = document.getElementById("google-gsi-client");
    if (existing) {
      existing.addEventListener("load", renderBtn);
      return;
    }
    const s = document.createElement("script");
    s.id = "google-gsi-client";
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.defer = true;
    s.onload = renderBtn;
    document.head.appendChild(s);
  }, [googleClientId, roleType, onSuccess, onClose]);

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
      onClose?.();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : "Verification failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full rounded-3xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-6 space-y-4 shadow-2xl">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-gold)]">
            <ShieldCheck className="w-4 h-4" /> Instant Account Sign-In
          </div>
          <h2 className="font-heading text-lg font-bold text-[var(--ink-primary)] mt-0.5">{title}</h2>
        </div>
        {onClose && (
          <button type="button" onClick={onClose} aria-label="Close Sign-In" className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--ink-muted)] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="rounded-2xl border border-[var(--ok)]/30 bg-[var(--ok-soft)] px-3.5 py-2.5 text-xs text-[var(--ink-primary)] flex items-start gap-2.5">
        <Search className="w-4 h-4 text-[var(--ok)] shrink-0 mt-0.5" />
        <div>
          <strong className="text-[var(--ok)]">No business form needed to search or browse!</strong>{" "}
          Sign in once to save contacts, join Circles &amp; Groups, pitch work, or manage free storefronts.
        </div>
      </div>

      <div className="space-y-2">
        {googleClientId ? (
          <div ref={googleBtnRef} className="flex justify-center min-h-[44px]" />
        ) : (
          <button
            type="button"
            onClick={() => {
              setChannel("email");
              setErr("Enter your Gmail below for 10-second verification (or configure GOOGLE_CLIENT_ID on the server for 1-tap OAuth popup).");
            }}
            className="w-full flex items-center justify-center gap-2.5 rounded-full border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 shadow-xs hover:bg-slate-50 transition cursor-pointer"
          >
            <GoogleLogoSvg />
            Continue with Google
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 text-[11px] text-[var(--ink-muted)]">
        <div className="h-px flex-1 bg-[var(--border-subtle)]" />
        <span>or verify with instant OTP</span>
        <div className="h-px flex-1 bg-[var(--border-subtle)]" />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => { setChannel("phone"); setOtpSent(false); setErr(null); }}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
            channel === "phone"
              ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--gold-ink)]"
              : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]"
          }`}
        >
          <Phone className="w-3.5 h-3.5" /> Mobile OTP
        </button>
        <button
          type="button"
          onClick={() => { setChannel("email"); setOtpSent(false); setErr(null); }}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
            channel === "email"
              ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--gold-ink)]"
              : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]"
          }`}
        >
          <Mail className="w-3.5 h-3.5" /> Gmail / Email OTP
        </button>
      </div>

      {!otpSent ? (
        <form onSubmit={handleSend} className="space-y-3">
          <input
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Your Name (e.g. Ananya, Rajesh) *"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs"
          />
          <div className="flex flex-wrap gap-1.5">
            {([
              ["buyer", "Buyer"],
              ["business", "Shop / Biz"],
              ["professional", "Solo Pro / Dr"],
              ["startup", "Startup (₹200)"],
              ["investor", "Angel / VC"],
            ] as const).map(([r, label]) => (
              <button
                key={r}
                type="button"
                onClick={() => setRoleType(r)}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                  roleType === r
                    ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--gold-ink)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-muted)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            {channel === "phone" && (
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="px-2.5 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs"
              >
                <option value="IN">+91 IN</option>
                <option value="US">+1 US</option>
                <option value="GB">+44 UK</option>
                <option value="AE">+971 AE</option>
                <option value="AU">+61 AU</option>
              </select>
            )}
            <input
              required
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder={channel === "phone" ? "Mobile number (10 digits)" : "your.name@gmail.com"}
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            {busy ? "Sending 6-Digit Code…" : "Send Instant OTP Code"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyLogin} className="space-y-3">
          {previewCode && (
            <div className="p-2.5 rounded-xl bg-[var(--ok-soft)] border border-[var(--ok)]/30 text-xs text-[var(--ok)]">
              Dev Verification Code: <span className="font-mono font-bold text-sm">{previewCode}</span>
            </div>
          )}
          <input
            required
            maxLength={6}
            value={otpCode}
            onChange={(e) => setOtpCode(e.target.value)}
            placeholder="Enter 6-digit OTP code"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm font-mono tracking-widest text-center"
          />
          <button
            type="submit"
            disabled={busy || otpCode.trim().length !== 6}
            className="w-full py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" />
            {busy ? "Signing in…" : "Verify & Sign In"}
          </button>
        </form>
      )}

      {err && <div className="p-2.5 rounded-xl bg-[var(--bad-soft)] border border-[var(--bad)]/30 text-xs text-[var(--bad)]">{err}</div>}
    </div>
  );
}
