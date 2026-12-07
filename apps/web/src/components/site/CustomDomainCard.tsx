import { useState } from "react";
import { Check, CheckCircle2, Copy, ExternalLink, Globe, Mail, RefreshCw, Search, ShieldCheck, Trash2 } from "lucide-react";
import { api } from "../../api/client";
import type { BusinessSiteProfile, DomainCheckResponse } from "../../types";

interface CustomDomainCardProps {
  profile: BusinessSiteProfile;
  canManage: boolean;
  onUpdated: (patch: Partial<BusinessSiteProfile>) => void;
}

export function CustomDomainCard({ profile, canManage, onUpdated }: CustomDomainCardProps) {
  const [tab, setTab] = useState<"buy" | "connect">(profile.custom_domain ? "connect" : "buy");
  const [searchTerm, setSearchTerm] = useState(profile.slug || profile.trade_name);
  const [checkData, setCheckData] = useState<DomainCheckResponse | null>(null);
  const [domainInput, setDomainInput] = useState(profile.custom_domain || "");
  const [dnsRecords, setDnsRecords] = useState<Array<{ type: string; host: string; value: string }>>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCheck = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (searchTerm.trim().length < 2) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await api.checkDomains(searchTerm.trim(), profile.country || "IN");
      setCheckData(res);
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : "Could not check domain availability.");
    } finally {
      setBusy(false);
    }
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!domainInput.trim()) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await api.connectCustomDomain(profile.slug, domainInput.trim());
      setDnsRecords(res.dns_records);
      setMsg(res.detail);
      onUpdated({
        custom_domain: res.custom_domain,
        custom_domain_status: res.custom_domain_status,
        custom_domain_verification_token: res.verification_token,
      });
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : "Could not save custom domain.");
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async () => {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await api.verifyCustomDomain(profile.slug);
      setMsg(res.detail);
      onUpdated({
        custom_domain_status: res.custom_domain_status,
        verification_level: res.verification_level,
      });
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : "Verification check failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await api.disconnectCustomDomain(profile.slug);
      setDomainInput("");
      setDnsRecords([]);
      setMsg(res.detail);
      onUpdated({
        custom_domain: null,
        custom_domain_status: "none",
        custom_domain_verification_token: null,
      });
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : "Could not disconnect domain.");
    } finally {
      setBusy(false);
    }
  };

  const copyText = (key: string, val: string) => {
    navigator.clipboard?.writeText(val).catch(() => undefined);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1500);
  };

  return (
    <section className="rounded-2xl border border-gold/40 bg-surface-2/50 p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-gold">
            <Globe className="w-3.5 h-3.5" /> Custom Domain &amp; Pro Email (₹0 Hosting on Chanikya)
          </div>
          <p className="text-[11px] text-ink-dim mt-0.5">
            Keep your website hosted free on Chanikya — pay only for a domain name and connect it via Cloudflare for SaaS SSL.
          </p>
        </div>
        <div className="inline-flex rounded-full border border-border bg-surface p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setTab("buy")}
            className={`px-3 py-1 rounded-full font-semibold cursor-pointer ${
              tab === "buy" ? "bg-gold text-black" : "text-ink-dim hover:text-ink"
            }`}
          >
            Find Cheap Domain
          </button>
          <button
            type="button"
            onClick={() => setTab("connect")}
            className={`px-3 py-1 rounded-full font-semibold cursor-pointer ${
              tab === "connect" ? "bg-gold text-black" : "text-ink-dim hover:text-ink"
            }`}
          >
            Connect My Domain
          </button>
        </div>
      </div>

      {tab === "buy" && (
        <div className="space-y-3">
          <form onSubmit={handleCheck} className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-ink-dim absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Enter desired domain name (e.g. amaravatidental)…"
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-xl bg-gold text-black text-xs font-bold cursor-pointer hover:opacity-90 disabled:opacity-50"
            >
              {busy ? "Checking…" : "Check Domains"}
            </button>
          </form>

          {checkData && (
            <div className="space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {checkData.results.map((r) => (
                  <div key={r.domain} className="p-2.5 rounded-xl border border-border bg-surface flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-ink truncate font-mono-tabular">{r.domain}</div>
                      <div className="text-[10px] text-ink-dim">
                        <span className={r.likely_available ? "text-emerald-600 dark:text-emerald-400 font-semibold" : "text-amber-500"}>
                          {r.status_label}
                        </span>{" "}
                        · Hosting Free on Chanikya
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <a
                        href={r.register_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-gold text-black text-[10px] font-bold hover:opacity-90"
                      >
                        Get Domain <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setDomainInput(r.domain);
                          setTab("connect");
                        }}
                        className="px-2 py-1 rounded-full border border-border text-[10px] font-semibold text-ink hover:border-gold/50 cursor-pointer"
                      >
                        Connect
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl border border-gold/30 bg-gold/5 text-[11px]">
                <span className="text-ink-dim">{checkData.partner_disclosure}</span>
                <a
                  href={checkData.microsoft_365_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-gold hover:underline shrink-0"
                >
                  <Mail className="w-3.5 h-3.5" /> Add Microsoft 365 Pro Email ↗
                </a>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "connect" && (
        <div className="space-y-3">
          {profile.custom_domain && (
            <div className="p-3 rounded-xl border border-gold/40 bg-surface flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-ink font-mono-tabular">
                  {profile.custom_domain}
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      profile.custom_domain_status === "active"
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        : "bg-gold/15 text-gold"
                    }`}
                  >
                    {profile.custom_domain_status === "active" ? "Active · SSL Verified" : "Pending DNS"}
                  </span>
                </div>
                {profile.custom_domain_verification_token && (
                  <div className="text-[10px] text-ink-dim font-mono-tabular">
                    TXT: {profile.custom_domain_verification_token}
                  </div>
                )}
              </div>
              {canManage && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleVerify()}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gold text-black text-[11px] font-bold cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" /> Verify DNS
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDisconnect()}
                    className="p-1.5 rounded-full border border-border text-ink-dim hover:text-red-500 cursor-pointer"
                    title="Disconnect domain"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          {canManage ? (
            <form onSubmit={handleConnect} className="flex flex-wrap gap-2">
              <input
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                placeholder="Enter your domain (e.g. www.amaravatidental.in)"
                className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-surface border border-border text-xs text-ink font-mono-tabular"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-gold text-black text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {busy ? "Connecting…" : "Link Custom Domain"}
              </button>
            </form>
          ) : (
            <div className="text-xs text-ink-dim">
              Open this business page from the browser where you created it to link or verify a custom domain.
            </div>
          )}

          {dnsRecords.length > 0 && (
            <div className="p-3 rounded-xl border border-border bg-surface space-y-1.5">
              <div className="flex items-center gap-1 text-[11px] font-bold text-ink">
                <ShieldCheck className="w-3.5 h-3.5 text-gold" /> Add these DNS records at your registrar (GoDaddy / OpenSRS / Cloudflare):
              </div>
              {dnsRecords.map((rec) => (
                <div key={rec.type} className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular bg-surface-2 px-2.5 py-1.5 rounded-lg border border-border">
                  <span className="truncate">
                    <strong className="text-gold">{rec.type}</strong> · Host: {rec.host} → {rec.value}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText(rec.type, rec.value)}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-gold shrink-0 cursor-pointer"
                  >
                    {copiedKey === rec.type ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedKey === rec.type ? "Copied" : "Copy"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {msg && <div className="text-xs font-medium text-emerald-600 dark:text-emerald-400">{msg}</div>}
      {err && <div className="text-xs font-medium text-red-500">{err}</div>}
    </section>
  );
}
