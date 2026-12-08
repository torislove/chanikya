"""Zoho Mail SMTP & Resend Transactional Email Service for chanikya.co.in.

Zero external SDK bloat: uses Python stdlib smtplib/ssl over asyncio.to_thread for
Zoho Mail India (smtp.zoho.in:465) or Global (smtp.zoho.com:465/587), with optional
Resend HTTPS fallback when RESEND_API_KEY is configured.
"""

from __future__ import annotations

import asyncio
import html
import logging
import os
import smtplib
import ssl
from email.message import EmailMessage
from typing import Any

import httpx

logger = logging.getLogger(__name__)


def _smtp_config() -> dict[str, Any]:
    host = (os.environ.get("CHANIKYA_SMTP_HOST") or os.environ.get("ZOHO_SMTP_HOST") or "").strip()
    user = (os.environ.get("CHANIKYA_SMTP_USER") or os.environ.get("ZOHO_SMTP_USER") or "").strip()
    password = (os.environ.get("CHANIKYA_SMTP_PASSWORD") or os.environ.get("ZOHO_SMTP_PASSWORD") or "").strip()
    if not host and user and password:
        host = "smtp.zoho.in"
    port = int(os.environ.get("CHANIKYA_SMTP_PORT") or os.environ.get("ZOHO_SMTP_PORT") or "465")
    support_email = (
        os.environ.get("CHANIKYA_SUPPORT_FROM_EMAIL")
        or os.environ.get("ZOHO_FROM_EMAIL")
        or user
        or "support@chanikya.co.in"
    ).strip()
    news_email = (os.environ.get("CHANIKYA_NEWS_FROM_EMAIL") or "news@chanikya.co.in").strip()
    reply_to = (os.environ.get("CHANIKYA_REPLY_TO_EMAIL") or support_email).strip()
    from_name = (os.environ.get("CHANIKYA_FROM_NAME") or os.environ.get("ZOHO_FROM_NAME") or "Chanikya").strip()
    return {
        "host": host,
        "port": port,
        "user": user,
        "password": password,
        "from_email": support_email,
        "support_email": support_email,
        "news_email": news_email,
        "reply_to": reply_to,
        "from_name": from_name,
    }


def _zoho_cpaas_config() -> dict[str, str]:
    raw_host = (os.environ.get("ZOHO_CPAAS_HOST") or "cpaas.zoho.in").strip().removeprefix("https://").removeprefix("http://").rstrip("/")
    raw_key = (os.environ.get("ZOHO_CPAAS_API_KEY") or "").strip()
    if raw_key and not raw_key.lower().startswith("zoho-enczapikey "):
        raw_key = f"Zoho-enczapikey {raw_key}"
    return {"host": raw_host, "auth": raw_key}


def mail_delivery_configured() -> bool:
    if _zoho_cpaas_config()["auth"]:
        return True
    cfg = _smtp_config()
    if cfg["host"] and cfg["user"] and cfg["password"]:
        return True
    return bool(os.environ.get("RESEND_API_KEY", "").strip())


def _render_html(badge: str, heading: str, body_html: str, cta_label: str | None = None, cta_url: str | None = None) -> str:
    cta_block = (
        f"<p style='margin:24px 0 8px'><a href='{html.escape(cta_url)}' "
        "style='display:inline-block;background:#d4af37;color:#0b0f17;font-weight:700;"
        f"padding:10px 20px;border-radius:999px;text-decoration:none'>{html.escape(cta_label)}</a></p>"
        if cta_label and cta_url
        else ""
    )
    return f"""<!doctype html>
<html><body style="margin:0;padding:24px;background:#0b0f17;color:#f1f5f9;font-family:system-ui,-apple-system,sans-serif">
<div style="max-width:580px;margin:0 auto;background:#111827;border:1px solid #263145;border-radius:16px;padding:24px">
  <span style="display:inline-block;background:rgba(212,175,55,0.16);color:#f5c542;padding:3px 10px;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:.04em">{html.escape(badge)}</span>
  <h1 style="font-size:20px;margin:12px 0 10px;color:#ffffff">{html.escape(heading)}</h1>
  <div style="font-size:14px;line-height:1.65;color:#cbd5e1">{body_html}</div>
  {cta_block}
  <hr style="border:0;border-top:1px solid #263145;margin:24px 0 14px">
  <p style="font-size:11px;color:#94a3b8;margin:0">Chanikya Business Browser · Direct Trade, Free Storefronts &amp; Startup Pitches · <a href="https://chanikya.co.in" style="color:#f5c542">chanikya.co.in</a></p>
</div></body></html>"""


def _send_smtp_sync(
    cfg: dict[str, Any],
    to_email: str,
    subject: str,
    html_body: str,
    text_body: str,
    sender_email: str | None = None,
) -> None:
    sender = sender_email or cfg["from_email"]
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = f"{cfg['from_name']} <{sender}>"
    msg["To"] = to_email
    msg["Reply-To"] = cfg.get("reply_to") or sender
    msg.set_content(text_body)
    msg.add_alternative(html_body, subtype="html")

    ctx = ssl.create_default_context()
    if cfg["port"] == 465:
        with smtplib.SMTP_SSL(cfg["host"], cfg["port"], timeout=12, context=ctx) as server:
            server.login(cfg["user"], cfg["password"])
            server.send_message(msg)
    else:
        with smtplib.SMTP(cfg["host"], cfg["port"], timeout=12) as server:
            server.ehlo()
            server.starttls(context=ctx)
            server.ehlo()
            server.login(cfg["user"], cfg["password"])
            server.send_message(msg)


async def send_email(
    to_email: str | None,
    subject: str,
    html_body: str,
    text_body: str,
    *,
    sender_role: str = "support",
) -> bool:
    """Deliver email via Resend HTTPS (Cloudflare DNS $0) or SMTP; silently no-op when unconfigured."""
    target = (to_email or "").strip()
    if not target or "@" not in target:
        return False

    cfg = _smtp_config()
    sender_email = cfg["news_email"] if sender_role == "news" else cfg["support_email"]

    zoho_api = _zoho_cpaas_config()
    if zoho_api["auth"]:
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                res = await client.post(
                    f"https://{zoho_api['host']}/v1.1/email",
                    headers={
                        "Accept": "application/json",
                        "Content-Type": "application/json",
                        "Authorization": zoho_api["auth"],
                    },
                    json={
                        "from": {"address": sender_email, "name": cfg["from_name"]},
                        "to": [{"email_address": {"address": target}}],
                        "reply_to": [{"address": cfg["reply_to"]}],
                        "subject": subject,
                        "htmlbody": html_body,
                        "textbody": text_body,
                    },
                )
                if res.is_success:
                    return True
                logger.warning("Zoho CPaaS REST send error (%s): %s", res.status_code, res.text[:250])
        except Exception as exc:  # noqa: BLE001
            logger.warning("Zoho CPaaS REST delivery failed for %s: %s", target, exc)

    resend_key = os.environ.get("RESEND_API_KEY", "").strip()
    if resend_key:
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                res = await client.post(
                    "https://api.resend.com/emails",
                    headers={"Authorization": f"Bearer {resend_key}"},
                    json={
                        "from": f"{cfg['from_name']} <{sender_email}>",
                        "to": [target],
                        "reply_to": cfg["reply_to"],
                        "subject": subject,
                        "html": html_body,
                        "text": text_body,
                    },
                )
                if res.is_success:
                    return True
        except Exception as exc:  # noqa: BLE001
            logger.warning("Resend delivery failed for %s: %s", target, exc)

    if cfg["host"] and cfg["user"] and cfg["password"]:
        try:
            await asyncio.to_thread(_send_smtp_sync, cfg, target, subject, html_body, text_body, sender_email)
            return True
        except Exception as exc:  # noqa: BLE001
            logger.warning("SMTP send failed for %s: %s", target, exc)

    return False


async def send_otp_email(to_email: str, code: str) -> bool:
    html_body = _render_html(
        "VERIFICATION CODE",
        "Your Chanikya 6-Digit Sign-In Code",
        f"<p>Use this one-time code to verify your email on Chanikya:</p>"
        f"<div style='font-size:28px;font-weight:800;letter-spacing:6px;color:#f5c542;margin:14px 0'>{html.escape(code)}</div>"
        f"<p>Valid for 10 minutes. Never share this code with anyone.</p>",
    )
    return await send_email(to_email, f"{code} — Chanikya Verification Code", html_body, f"Your Chanikya verification code is {code} (valid 10 minutes).")


async def send_welcome_registration_email(to_email: str | None, display_name: str, role_type: str, base_url: str) -> bool:
    html_body = _render_html(
        "WELCOME TO CHANIKYA",
        f"Registration Successful, {display_name}!",
        f"<p>Your Chanikya account is active under the <strong>{html.escape(role_type)}</strong> profile track.</p>"
        "<p>You can now auto-onboard your storefront via live discovery, browse all businesses &amp; solo professionals, post on Sabha, launch a ₹200 startup pitch, or enroll as an Angel Investor.</p>",
        "Open Your Chanikya Dashboard",
        f"{base_url.rstrip('/')}/#/add",
    )
    return await send_email(
        to_email,
        "Welcome to Chanikya — Account Registered Successfully",
        html_body,
        f"Welcome {display_name}! Your Chanikya ({role_type}) registration is active at {base_url}.",
    )


async def send_profile_under_review_email(
    owner_email: str | None,
    trade_name: str,
    slug: str,
    base_url: str,
    city: str = "",
    country: str = "IN",
) -> None:
    """Notify owner that profile is Under Admin Review (<2h SLA) and alert Admin desk."""
    clean_base = base_url.rstrip("/")
    if owner_email:
        html_body = _render_html(
            "UNDER ADMIN REVIEW · <2 HOURS",
            f"{trade_name} Is Under 2-Hour Review",
            f"<p>Thank you for registering <strong>{html.escape(trade_name)}</strong> on Chanikya!</p>"
            "<p>Your website storefront is created cleanly and our Compliance &amp; Legal Verification Desk is reviewing your business/professional details. "
            "<strong>Approval takes under 2 hours (&lt;2h SLA).</strong></p>",
            "Preview Storefront",
            f"{clean_base}/b/{slug}",
        )
        await send_email(
            owner_email,
            f"Under Review (<2h SLA): {trade_name} on Chanikya",
            html_body,
            f"Your profile {trade_name} is under Admin review (approval within 2 hours). Storefront: {clean_base}/b/{slug}",
        )

    admin_raw = os.environ.get("ADMIN_EMAILS", "manojkadiyala8@gmail.com")
    for admin_addr in [a.strip() for a in admin_raw.split(",") if a.strip() and "@" in a]:
        a_html = _render_html(
            "NEW PROFILE · 2H REVIEW SLA",
            f"Review Required (<2h): {trade_name}",
            f"<p><strong>{html.escape(trade_name)}</strong> ({html.escape(city)}, {html.escape(country)}) submitted for verification &amp; Sabha membership.</p>",
            "Open Admin Workbench",
            f"{clean_base}/admin/",
        )
        await send_email(
            admin_addr,
            f"[Chanikya <2h SLA] Review Profile: {trade_name}",
            a_html,
            f"New profile pending review (<2h SLA): {trade_name} ({city}, {country}) -> {clean_base}/admin/",
        )


async def send_review_decision_email(
    owner_email: str | None,
    trade_name: str,
    slug: str,
    decision: str,
    note: str | None,
    base_url: str,
) -> bool:
    clean_base = base_url.rstrip("/")
    approved = decision in ("approved", "registry_verified", "contact_verified", "domain_verified")
    badge = "APPROVED & VERIFIED LIVE" if approved else "PROFILE UPDATE REQUESTED"
    subject = f"{'Approved' if approved else 'Update Needed'}: {trade_name} on Chanikya"
    msg_note = f"<p><strong>Reviewer Note:</strong> {html.escape(note)}</p>" if note else ""
    body = (
        f"<p>Great news! <strong>{html.escape(trade_name)}</strong> passed Chanikya's 2-hour verification review and is active across Search, Storefronts &amp; Sabha.</p>{msg_note}"
        if approved
        else f"<p>Our verification team reviewed <strong>{html.escape(trade_name)}</strong> and needs a quick update before publishing Sabha posting:</p>{msg_note}"
    )
    html_body = _render_html(badge, subject, body, "Open Storefront", f"{clean_base}/b/{slug}")
    return await send_email(owner_email, subject, html_body, f"{subject} — {note or ''} ({clean_base}/b/{slug})")
