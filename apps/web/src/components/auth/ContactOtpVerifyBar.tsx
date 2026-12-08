import { useState } from "react";
import { CheckCircle2, Mail, Phone } from "lucide-react";
import { api } from "../../api/client";

export function ContactOtpVerifyBar({
  country,
  email,
  phone,
  onChangeEmail,
  onChangePhone,
  emailVerified,
  phoneVerified,
  onVerified,
}: {
  country: string;
  email: string;
  phone: string;
  onChangeEmail: (val: string) => void;
  onChangePhone: (val: string) => void;
  emailVerified: boolean;
  phoneVerified: boolean;
  onVerified: (channel: "email" | "phone") => void;
}) {
  const [channel, setChannel] = useState<"email" | "phone" | null>(null);
  const [otp, setOtp] = useState("");
  const [hint, setHint] = useState<string | null>(null);

  const requestCode = async (ch: "email" | "phone") => {
    const target = (ch === "email" ? email : phone).trim();
    if (!target) {
      setHint(`Enter a valid ${ch} first.`);
      return;
    }
    setHint(null);
    try {
      const res = await api.sendOtp({ channel: ch, target, country });
      setChannel(ch);
      setOtp("");
      setHint(res.dev_preview_code ? `Verification code sent (preview: ${res.dev_preview_code}).` : res.detail);
    } catch (ex) {
      setHint(ex instanceof Error ? ex.message : "Could not send verification code.");
    }
  };

  const confirmCode = async () => {
    if (!channel) return;
    const target = (channel === "email" ? email : phone).trim();
    try {
      await api.confirmOtp({ channel, target, country, code: otp.trim() });
      onVerified(channel);
      setChannel(null);
      setOtp("");
      setHint(`${channel === "email" ? "Email" : "Mobile"} verified!`);
    } catch (ex) {
      setHint(ex instanceof Error ? ex.message : "Invalid code.");
    }
  };

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 space-y-2 text-xs">
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="flex gap-1.5 items-center">
          <Mail className="h-3.5 w-3.5 text-[var(--brand-gold)] shrink-0" />
          <input
            type="email"
            value={email}
            onChange={(e) => onChangeEmail(e.target.value)}
            placeholder="Work Email (for status & OTP verify)"
            className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5"
          />
          {emailVerified ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold text-emerald-500">
              <CheckCircle2 className="h-3 w-3" /> Verified
            </span>
          ) : (
            <button
              type="button"
              onClick={() => void requestCode("email")}
              className="rounded-lg border border-[var(--border-gold)] px-2.5 py-1 text-[11px] font-semibold text-[var(--gold-ink)] cursor-pointer shrink-0"
            >
              Verify Email
            </button>
          )}
        </div>

        <div className="flex gap-1.5 items-center">
          <Phone className="h-3.5 w-3.5 text-[var(--brand-gold)] shrink-0" />
          <input
            type="tel"
            value={phone}
            onChange={(e) => onChangePhone(e.target.value)}
            placeholder="Mobile (+91...)"
            className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5"
          />
          {phoneVerified ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold text-emerald-500">
              <CheckCircle2 className="h-3 w-3" /> Verified
            </span>
          ) : (
            <button
              type="button"
              onClick={() => void requestCode("phone")}
              className="rounded-lg border border-[var(--border-gold)] px-2.5 py-1 text-[11px] font-semibold text-[var(--gold-ink)] cursor-pointer shrink-0"
            >
              Verify Mobile
            </button>
          )}
        </div>
      </div>

      {channel && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <input
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
            maxLength={6}
            placeholder={`Enter 6-digit ${channel} OTP`}
            className="w-44 rounded-lg border border-[var(--border-gold)] bg-[var(--bg-input)] px-2.5 py-1"
          />
          <button
            type="button"
            onClick={() => void confirmCode()}
            className="rounded-lg bg-emerald-600 px-3 py-1 font-bold text-white cursor-pointer"
          >
            Confirm OTP
          </button>
        </div>
      )}
      {hint && <div className="text-[11px] font-medium text-[var(--gold-ink)]">{hint}</div>}
    </div>
  );
}
