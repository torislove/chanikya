'use strict';

/**
 * server/src/engines/gmapDirect/index.js
 * Direct Google Maps `tbm=map` Parallel Paginated Extractor & Single-Place Lookup.
 * Calls Chrome-TLS Sidecar (:5003) when healthy and falls back natively to direct
 * Google Maps `tbm=map` protobuf-lite RPC JSON over HTTPS when no sidecar is running.
 */

const http = require('http');
const { normalizeLead } = require('../contract');
const { parsePhoneDetails } = require('../phoneUtils');
const { gmapRpcSemaphore, rescueRpcSemaphore, localHttpAgent } = require('../../services/concurrency');
const { isTlsSidecarHealthy } = require('../tlsSidecar');

const CHROME_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36';
const BLOCKED_GMAP_WEB_RE = /justdial|indiamart|sulekha|practo|lybrate|facebook|instagram|youtube|whatsapp/i;

const SIDECAR_URL = new URL(process.env.TLS_SIDECAR_URL || 'http://127.0.0.1:5003');
function postSidecarJson(pathName, payload, timeoutMs = 12000, signal = null) {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve(null);
    let settled = false;
    let req = null;
    const onAbort = () => {
      if (settled) return;
      settled = true;
      try { req?.destroy(); } catch (_) {}
      resolve(null);
    };
    const finish = (val) => {
      if (settled) return;
      settled = true;
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve(val);
    };
    try {
      if (signal) signal.addEventListener('abort', onAbort, { once: true });
      const body = JSON.stringify(payload);
      req = http.request({
        hostname: SIDECAR_URL.hostname,
        port: Number(SIDECAR_URL.port) || 5003,
        path: pathName,
        method: 'POST',
        agent: localHttpAgent,
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
        timeout: timeoutMs
      }, (res) => {
        let data = '';
        res.on('data', (c) => { data += c; });
        res.on('end', () => {
          try { finish(JSON.parse(data)); } catch (_) { finish(null); }
        });
      });
      req.on('error', () => finish(null));
      req.on('timeout', () => { req.destroy(); finish(null); });
      req.write(body);
      req.end();
    } catch (_) {
      finish(null);
    }
  });
}

function classifyAndBuildGmapLead(raw, zone, baseCity, countryCode, matchedCategory) {
  if (!raw || !raw.name || String(raw.businessStatus || '').toUpperCase() === 'CLOSED_PERMANENTLY') return null;
  const cc = String(countryCode || 'IN').toUpperCase();
  const candidates = Array.from(new Set([raw.phone, ...(Array.isArray(raw.phones) ? raw.phones : [])].filter(Boolean)));
  let mobile = '';
  let landline = '';
  let primary = '';
  let waLink = '';
  let mobileVerified = 'No';
  const phonesList = [];

  for (const cand of candidates) {
    const info = parsePhoneDetails(cand, cc);
    if (info.primary) phonesList.push(info.primary);
    if (!primary && info.primary) primary = info.primary;
    if (info.isMobile && !mobile) {
      mobile = info.mobile || info.primary;
      primary = info.primary || info.mobile;
      waLink = info.whatsappLink;
      mobileVerified = 'Yes';
    } else if (info.isLandline && !landline) {
      landline = info.landline || info.primary;
    } else if (info.mobileVerified === 'Unverified' && mobileVerified === 'No') {
      mobileVerified = 'Unverified';
    }
  }

  return normalizeLead({
    name: raw.name,
    phone: primary || raw.phone || '',
    mobilePhone: mobile,
    mobileVerified,
    landlinePhone: landline,
    phones: Array.from(new Set(phonesList)),
    isMobile: Boolean(mobile),
    isLandline: Boolean(landline && !mobile),
    whatsappAvailable: Boolean(waLink || mobile),
    whatsappLink: waLink,
    website: raw.website || '',
    address: raw.address || '',
    locality: raw.locality || '',
    searchZone: zone?.name || '',
    city: baseCity,
    country: cc,
    lat: raw.lat ?? zone?.lat ?? null,
    lng: raw.lng ?? zone?.lng ?? null,
    rating: raw.rating ?? null,
    reviewsCount: raw.reviewsCount ?? null,
    businessStatus: raw.businessStatus || 'OPERATIONAL',
    placeId: raw.placeId || '',
    mapsLink: raw.mapsLink || '',
    category: String(raw.category || '').trim(),
    matchedSubcategory: matchedCategory,
    photo: raw.photo || '',
    logo: raw.logo || '',
    photos: Array.isArray(raw.photos) ? raw.photos : (raw.photo ? [raw.photo] : []),
    source: 'gmap_direct_rpc',
    verified: Boolean(mobile || primary)
  }, 'gmap_direct_rpc');
}

function extractGmapPhotoUrl(p) {
  const direct = p?.[37]?.[0]?.[0]?.[6]?.[0];
  if (typeof direct === 'string' && /^https?:\/\//i.test(direct) && !/s44-p-k-no-ns-nd/.test(direct)) return direct;
  let found = '';
  try {
    JSON.stringify(p, (_k, v) => {
      if (!found && typeof v === 'string' && /^https:\/\/lh\d\.googleusercontent\.com\/(?:p|gps-cs-s)\//i.test(v)) {
        found = v;
      }
      return v;
    });
  } catch (_) {}
  return found;
}

function parseGmapRpcPayload(text) {
  if (!text || text.length < 40) return [];
  const cleaned = text.replace(/^\)\]\}'\s*/, '');
  let parsed;
  try { parsed = JSON.parse(cleaned); } catch (_) { return []; }
  const rows = parsed?.[0]?.[1];
  if (!Array.isArray(rows)) return [];
  const leads = [];
  for (const row of rows) {
    const p = Array.isArray(row) ? row[14] : null;
    if (!Array.isArray(p) || !p[11]) continue;
    const tel = String(p[178]?.[0]?.[0] || '').trim();
    const rawWeb = String(p[7]?.[0] || '').trim();
    const website = /^https?:\/\//i.test(rawWeb) && !BLOCKED_GMAP_WEB_RE.test(rawWeb) ? rawWeb : '';
    const cats = Array.isArray(p[13]) ? p[13].filter(Boolean) : [];
    const lat = Number(p[9]?.[2]);
    const lng = Number(p[9]?.[3]);
    const placeId = String(p[78] || '').trim();
    const mapsId = String(p[10] || '').trim();
    const photo = extractGmapPhotoUrl(p);
    leads.push({
      name: String(p[11]).trim(),
      address: String(p[18] || p[39] || '').trim(),
      locality: String(p[2]?.[1] || p[82] || '').trim(),
      category: cats.slice(0, 3).join(', '),
      rating: typeof p[4]?.[7] === 'number' ? p[4][7] : null,
      reviewsCount: typeof p[4]?.[8] === 'number' ? p[4][8] : null,
      phone: tel,
      phones: tel ? [tel] : [],
      website,
      lat: Number.isFinite(lat) ? lat : null,
      lng: Number.isFinite(lng) ? lng : null,
      placeId,
      mapsLink: placeId ? `https://www.google.com/maps/place/?q=place_id:${placeId}` : (mapsId ? `https://www.google.com/maps/place/?ftid=${mapsId}` : ''),
      photo,
      photos: photo ? [photo] : [],
    });
  }
  return leads;
}

async function fetchGmapRpcDirectPage({ query, lat = null, lng = null, radius = 16000, country = 'IN', offset = 0, timeoutMs = 8000, signal = null }) {
  if (signal?.aborted || !query) return [];
  const useLat = Number.isFinite(Number(lat)) && Number(lat) !== 0 ? Number(lat) : 16.3067;
  const useLng = Number.isFinite(Number(lng)) && Number(lng) !== 0 ? Number(lng) : 80.4365;
  const distMeters = Math.max(2500, Math.min(80000, Number(radius) || 16000));
  const pb = `!4m12!1m3!1d${distMeters}!2d${useLng}!3d${useLat}!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!7i20!8i${Math.max(0, Number(offset) || 0)}!10b1`;
  const url = `https://www.google.com/search?tbm=map&authuser=0&hl=en&gl=${encodeURIComponent(String(country || 'IN').toLowerCase())}&q=${encodeURIComponent(query)}&pb=${pb}`;
  try {
    const mergedSignal = signal ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]) : AbortSignal.timeout(timeoutMs);
    const res = await fetch(url, {
      headers: { 'User-Agent': CHROME_UA, Accept: '*/*', 'Accept-Language': 'en-US,en;q=0.9' },
      signal: mergedSignal,
    });
    if (!res.ok) return [];
    const txt = await res.text();
    return parseGmapRpcPayload(txt);
  } catch (_) {
    return [];
  }
}

async function scrapeGmapDirectRpc({ query, lat = null, lng = null, radius = 16000, country = 'IN', maxPages = 2, signal = null }) {
  const collected = [];
  const seen = new Set();
  const pages = Math.max(1, Math.min(4, Number(maxPages) || 2));
  for (let p = 0; p < pages; p++) {
    if (signal?.aborted) break;
    const rows = await fetchGmapRpcDirectPage({ query, lat, lng, radius, country, offset: p * 20, signal });
    if (!rows.length) break;
    let added = 0;
    for (const r of rows) {
      const k = r.placeId || r.name.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      collected.push(r);
      added++;
    }
    if (rows.length < 18 || added === 0) break;
  }
  return collected;
}

async function scrapeDirectGoogleMapsBatch({
  queries = [],
  zone,
  baseCity,
  countryCode = 'IN',
  radius = 12000,
  maxPages = 6,
  secondaryMaxPages = 2,
  concurrency = 6,
  signal,
  onLead
}) {
  if (signal?.aborted || !queries.length) return [];
  const sidecarUp = await isTlsSidecarHealthy();
  const cc = String(countryCode || 'IN').toUpperCase();
  const hasCity = zone?.name?.toLowerCase().includes(String(baseCity || '').toLowerCase());
  const seen = new Set();
  const results = [];

  const cleanQueries = queries.map((q) => String(q || '').trim()).filter(Boolean);
  const step = Math.max(1, Math.min(6, Number(concurrency || 3)));
  for (let i = 0; i < cleanQueries.length; i += step) {
    if (signal?.aborted) break;
    const batch = cleanQueries.slice(i, i + step);
    const fullQueries = batch.map((cleanQ) => (
      zone?.name
        ? (hasCity ? `${cleanQ} in ${zone.name}` : `${cleanQ} in ${zone.name}, ${baseCity}`)
        : `${cleanQ} in ${baseCity}`
    ));

    if (sidecarUp && batch.length > 1) {
      const batchRes = await gmapRpcSemaphore.run(() => {
        if (signal?.aborted) return null;
        return postSidecarJson('/scrape/gmap-batch', {
          queries: fullQueries,
          lat: zone?.lat ?? null,
          lng: zone?.lng ?? null,
          radius,
          country: cc,
          maxPages,
          secondaryMaxPages
        }, 12500, signal);
      });
      if (Array.isArray(batchRes?.leads)) {
        for (const raw of batchRes.leads) {
          if (signal?.aborted) break;
          const qLabel = batch[Number(raw._queryIndex) || 0] || batch[0];
          const lead = classifyAndBuildGmapLead(raw, zone, baseCity, cc, qLabel);
          if (!lead) continue;
          const key = lead.placeId || `${lead.name.toLowerCase()}::${(lead.mobilePhone || lead.phone || '').replace(/\D/g, '')}`;
          if (seen.has(key)) continue;
          seen.add(key);
          results.push(lead);
          if (typeof onLead === 'function') await onLead(lead);
        }
        continue;
      }
    }

    await Promise.all(batch.map(async (cleanQ, idxInBatch) => {
      if (signal?.aborted) return;
      const qIdx = i + idxInBatch;
      const pagesForQuery = qIdx <= 1 ? maxPages : Math.max(1, Math.min(maxPages, secondaryMaxPages));
      const fullQuery = fullQueries[idxInBatch];

      const res = await gmapRpcSemaphore.run(async () => {
        if (signal?.aborted) return null;
        if (sidecarUp) {
          const viaSidecar = await postSidecarJson('/scrape/gmap', {
            query: fullQuery,
            lat: zone?.lat ?? null,
            lng: zone?.lng ?? null,
            radius,
            country: cc,
            maxPages: pagesForQuery
          }, 11000, signal);
          if (viaSidecar?.leads?.length) return viaSidecar;
        }
        const directLeads = await scrapeGmapDirectRpc({
          query: fullQuery,
          lat: zone?.lat ?? null,
          lng: zone?.lng ?? null,
          radius,
          country: cc,
          maxPages: pagesForQuery,
          signal
        });
        return { leads: directLeads };
      });

      for (const raw of res?.leads || []) {
        if (signal?.aborted) break;
        const lead = classifyAndBuildGmapLead(raw, zone, baseCity, cc, cleanQ);
        if (!lead) continue;
        const key = lead.placeId || `${lead.name.toLowerCase()}::${(lead.mobilePhone || lead.phone || '').replace(/\D/g, '')}`;
        if (seen.has(key)) continue;
        seen.add(key);
        results.push(lead);
        if (typeof onLead === 'function') await onLead(lead);
      }
    }));
  }
  return results;
}

async function lookupPlaceInGoogleMaps({ name, locality = '', city = '', lat = null, lng = null, country = 'IN', placeId = '' }) {
  if (!name && !placeId) return null;
  if (await isTlsSidecarHealthy()) {
    const res = await rescueRpcSemaphore.run(() =>
      postSidecarJson('/lookup/gmap-place', { name, locality, city, lat, lng, country, placeId }, 12000)
    );
    if (res?.place) {
      return classifyAndBuildGmapLead(res.place, { name: locality, lat, lng }, city, country, res.place.category || '');
    }
  }
  const directRows = await rescueRpcSemaphore.run(() =>
    fetchGmapRpcDirectPage({
      query: [name, locality, city].filter(Boolean).join(' '),
      lat,
      lng,
      country,
      offset: 0,
      timeoutMs: 6500,
    })
  );
  if (!directRows.length) return null;
  return classifyAndBuildGmapLead(directRows[0], { name: locality, lat, lng }, city, country, directRows[0].category || '');
}

module.exports = {
  scrapeDirectGoogleMapsBatch,
  lookupPlaceInGoogleMaps
};
