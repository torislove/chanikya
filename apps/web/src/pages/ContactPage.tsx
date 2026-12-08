import { useState } from "react";
import { CheckCircle2, Clock, Mail, MapPin, MessageSquare, Send, ShieldCheck } from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";

export function ContactPage() {
  const { country, navigate } = useAppState();
  const [senderName, setSenderName] = useState("");
  const [senderEmail, setSenderEmail] = useState("");
  const [senderPhone, setSenderPhone] = useState("");
  const [subjectCategory, setSubjectCategory] = useState("verification_compliance");
  const [city, setCity] = useState("");
  const [inCountry, setInCountry] = useState(country === "ALL" ? "IN" : country);
  const [relatedSlug, setRelatedSlug] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticket, setTicket] = useState<{ ticket_code: string; detail: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api.submitContactInquiry({
        sender_name: senderName.trim(),
        sender_email: senderEmail.trim() || undefined,
        sender_phone: senderPhone.trim() || undefined,
        subject_category: subjectCategory,
        city: city.trim() || undefined,
        country: inCountry.trim().toUpperCase() || "IN",
        related_slug: relatedSlug.trim() || undefined,
        message: message.trim(),
      });
      setTicket({ ticket_code: res.ticket_code, detail: res.detail });
      setMessage("");
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : "Could not send message.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-6 sm:py-8">
      <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <aside className="space-y-4">
          <div className="rounded-3xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-6 space-y-4">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--gold-ink)]">
              <ShieldCheck className="h-3.5 w-3.5" /> Chanikya Support &amp; Trust Desk
            </div>
            <h1 className="font-heading text-2xl font-bold text-[var(--ink-primary)]">
              Contact Chanikya &amp; Editorial Desk
            </h1>
            <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
              Every inquiry routes directly to our Admin &amp; Legal Verification Workbench with a tracked ticket number. Never share PAN, Aadhaar, SSN, or bank account numbers here.
            </p>

            <div className="space-y-3 pt-2 text-xs">
              <div className="flex items-start gap-2.5">
                <Mail className="h-4 w-4 text-[var(--brand-gold)] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-[var(--ink-primary)]">Support &amp; Newsroom Mail</div>
                  <div className="space-y-0.5">
                    <a href="mailto:support@chanikya.co.in" className="block text-[var(--gold-ink)] hover:underline">
                      support@chanikya.co.in
                    </a>
                    <a href="mailto:news@chanikya.co.in" className="block text-[var(--ink-muted)] hover:underline">
                      news@chanikya.co.in
                    </a>
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Clock className="h-4 w-4 text-[var(--brand-gold)] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-[var(--ink-primary)]">Verification &amp; Sabha SLA</div>
                  <div className="text-[var(--ink-muted)]">2-hour membership, GSTIN &amp; Labour Licence review turnaround</div>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-[var(--brand-gold)] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-[var(--ink-primary)]">Coverage</div>
                  <div className="text-[var(--ink-muted)]">India, USA, UK, Australia, UAE + 11 Global Market Taxonomies</div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-4">
              <button
                type="button"
                onClick={() => navigate("/add")}
                className="rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--gold-ink)] cursor-pointer"
              >
                List Free Business
              </button>
              <a
                href="/varta/editorial-policy"
                target="_blank"
                rel="noreferrer"
                className="rounded-full border border-[var(--border-subtle)] px-3.5 py-1.5 text-xs font-semibold text-[var(--ink-secondary)] hover:border-[var(--border-gold)]"
              >
                Vārtā Editorial Policy
              </a>
            </div>
          </div>
        </aside>

        <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink-primary)]">
            <MessageSquare className="h-4 w-4 text-[var(--brand-gold)]" /> Send Direct Message / Support Request
          </div>

          {ticket ? (
            <div className="rounded-2xl border border-[var(--ok)]/40 bg-[var(--ok-soft)] p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--ok)]">
                <CheckCircle2 className="h-5 w-5" /> Received · Ticket {ticket.ticket_code}
              </div>
              <p className="text-xs text-[var(--ink-primary)]">{ticket.detail}</p>
              <button
                type="button"
                onClick={() => setTicket(null)}
                className="rounded-full bg-[var(--accent)] px-4 py-1.5 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
              >
                Send Another Inquiry
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  required
                  minLength={2}
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Your Name / Business Name *"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2.5 text-xs"
                />
                <select
                  value={subjectCategory}
                  onChange={(e) => setSubjectCategory(e.target.value)}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2.5 text-xs"
                >
                  <option value="verification_compliance">Verification / Labour Licence Help</option>
                  <option value="claim_business">Claim / Update My Business Page</option>
                  <option value="varta_press">Vārtā Newsroom / Press Inquiry</option>
                  <option value="general">General Question / Feedback</option>
                  <option value="bug_feature">Report Bug or Feature Request</option>
                  <option value="partnership">Partnership / Enterprise Directory</option>
                </select>
                <input
                  type="email"
                  value={senderEmail}
                  onChange={(e) => setSenderEmail(e.target.value)}
                  placeholder="Email address"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2.5 text-xs"
                />
                <input
                  value={senderPhone}
                  onChange={(e) => setSenderPhone(e.target.value)}
                  placeholder="Phone / WhatsApp (+91…)"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2.5 text-xs"
                />
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City / Town"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2.5 text-xs"
                />
                <input
                  maxLength={2}
                  value={inCountry}
                  onChange={(e) => setInCountry(e.target.value.toUpperCase())}
                  placeholder="Country Code (IN, US, GB)"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2.5 text-xs uppercase"
                />
              </div>
              <input
                value={relatedSlug}
                onChange={(e) => setRelatedSlug(e.target.value)}
                placeholder="Optional related Chanikya site slug (e.g. apex-solar-pune)"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2.5 text-xs"
              />
              <textarea
                required
                minLength={10}
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="How can our verification, newsroom, or support desk help you today?"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2.5 text-xs"
              />
              {error && <div className="rounded-xl border border-[var(--bad)] bg-[var(--bad-soft)] p-2.5 text-xs text-[var(--bad)]">{error}</div>}
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-6 py-2.5 text-xs font-bold text-[var(--accent-ink)] disabled:opacity-50 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                {busy ? "Sending Ticket…" : "Submit to Support Desk"}
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
