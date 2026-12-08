'use strict';

/**
 * Chanikya Global Multi-Zone & Multi-Engine Discovery Server (Port 5002).
 * Splits every city & district worldwide into municipal zones, wards, towns, and mandals;
 * runs Justdial (Wave-1/Wave-2 + hub lookup + exact shop lookup), Sulekha, IndiaMART,
 * YellowPages (US/CA), Yell/Directories (GB/AU/AE/DE/FR/IE/NZ/SG), OSM POIs,
 * Google Maps Direct, Deep Web SERP, Social Dorks, and Sovereign Registries.
 */

const express = require('express');
const cors = require('cors');
const geo = require('./src/geo');
const taxonomy = require('./src/taxonomy');
const { classifyQuery, passesUniversalPurityGate } = require('./src/taxonomy/classifier');
const { expandCompoundSearchPhrases, normalizeScrapeIntent } = require('./src/services/queryNormalizer');
const searchSuggest = require('./src/services/searchSuggest');
const { computeQualityScore } = require('./src/services/goldenMerger');
const { scrapeSovereignDirectory, scrapeSovereignSingleZone } = require('./src/engines/directories');
const { scrapeJustdialTurbo, prewarmNcatIds, lookupBusinessInJustdial, resolveParentHubs } = require('./src/engines/justdial');
const { scrapeDeepWebSerp } = require('./src/engines/serp');
const { scrapeDirectGoogleMapsBatch } = require('./src/engines/gmapDirect');
const { scrapeSocialDorks } = require('./src/engines/socialDork');
const { scrapeSovereignRegistries } = require('./src/engines/registries');
const { extractDeepBusinessContacts } = require('./src/engines/contactExtractor');
const { normalizeLead } = require('./src/engines/contract');

const PORT = Number(process.env.DISCOVERY_PORT || process.env.PORT || 5002);
const HOST = process.env.HOST || '0.0.0.0';
const app = express();
app.disable('x-powered-by');
app.use(cors());
app.use(express.json({ limit: '1mb' }));

function cleanHttpUrl(raw) {
  const s = String(raw || '').trim();
  return /^https?:\/\/.{6,}/i.test(s) ? s : null;
}

function toChanikyaCard(lead, fallbackCountry) {
  const country = String(lead.countryCode || lead.country || fallbackCountry || 'IN').toUpperCase().slice(0, 2);
  const contact = lead.mobilePhone || lead.phone || lead.landlinePhone || lead.email || null;
  const contactType = lead.mobilePhone
    ? (lead.whatsappAvailable ? 'whatsapp' : 'phone')
    : (lead.phone || lead.landlinePhone ? 'phone' : (lead.email ? 'email' : null));
  const website = lead.website || null;
  let domainRoot = null;
  if (website) {
    try {
      domainRoot = new URL(website.startsWith('http') ? website : `https://${website}`).hostname.replace(/^www\./, '');
    } catch (_) {
      domainRoot = null;
    }
  }
  const lat = Number(lead.latitude ?? lead.lat);
  const lon = Number(lead.longitude ?? lead.lng ?? lead.lon);
  const photoUrl = cleanHttpUrl(lead.photo) || cleanHttpUrl(lead.logo) || (Array.isArray(lead.photos) ? cleanHttpUrl(lead.photos[0]) : null);
  const ratingNum = Number(lead.rating);
  const reviewsNum = Number(lead.reviewsCount);

  return {
    id: String(lead.id || `live-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
    name: String(lead.name || '').trim(),
    name_local: lead.nameLocal || null,
    kind: lead.entityType === 'individual' || lead.entityType === 'doctor' ? 'practitioner' : 'business',
    category_id: lead.category || lead.matchedSubcategory || null,
    country,
    city: lead.city || null,
    suburb: lead.zone || lead.locality || lead.suburb || null,
    postcode: lead.pincode || lead.postalCode || lead.postcode || null,
    lat: Number.isFinite(lat) && lat !== 0 ? lat : null,
    lon: Number.isFinite(lon) && lon !== 0 ? lon : null,
    verification_level: lead.whatsappAvailable || lead.mobilePhone ? 'contact_verified' : 'self_listed',
    primary_contact_type: contactType,
    primary_contact: contact,
    primary_contact_trust: lead.whatsappAvailable ? 'whatsapp_verified' : (contact ? 'listed' : null),
    website,
    domain_root: domainRoot,
    description_owner: lead.address || lead.snippet || null,
    photo_url: photoUrl,
    rating: Number.isFinite(ratingNum) && ratingNum > 0 && ratingNum <= 5 ? Number(ratingNum.toFixed(1)) : null,
    reviews_count: Number.isFinite(reviewsNum) && reviewsNum > 0 ? Math.round(reviewsNum) : null,
    contacts_extra: {
      phones: Array.from(new Set([lead.mobilePhone, lead.phone, lead.landlinePhone, ...(Array.isArray(lead.phones) ? lead.phones : [])].filter(Boolean))),
      email: lead.email || (Array.isArray(lead.emails) ? lead.emails[0] : null) || null,
      whatsapp: lead.whatsappAvailable ? (lead.mobilePhone || lead.phone || null) : null,
      instagram: lead.instagram || null,
      facebook: lead.facebook || null,
      linkedin: lead.linkedin || null,
    },
    freshness_days: 0.1,
    live: true,
    source: lead.source || 'live_index',
    quality_score: computeQualityScore(lead),
  };
}

async function resolveAllSearchZones(city, requestedCountry) {
  const lockCountry = Boolean(requestedCountry);
  let ccHint = requestedCountry || '';
  if (!ccHint) {
    const gk = geo.resolveCityKey(city);
    ccHint = (gk && geo.KNOWN_CITIES?.[gk]?.country) || 'IN';
  }

  const syncFallback = geo.resolveZones(city, ccHint, { zoneMode: 'all' });
  const asyncResolved = await Promise.race([
    geo.resolveZonesAsync(city, ccHint, { zoneMode: 'all', lockCountry }).catch(() => null),
    new Promise((resolve) => setTimeout(() => resolve(null), 3000)),
  ]);
  if (asyncResolved && Array.isArray(asyncResolved.zones) && asyncResolved.zones.length >= (syncFallback?.zones?.length || 0)) {
    return {
      cityName: asyncResolved.cityName || city,
      country: asyncResolved.country || syncFallback?.country || ccHint,
      district: asyncResolved.district || '',
      center: asyncResolved.center || syncFallback?.center || null,
      bounds: asyncResolved.bounds || syncFallback?.bounds || null,
      zones: asyncResolved.zones,
    };
  }
  return syncFallback || { zones: [{ name: city }], bounds: null, district: '', country: ccHint };
}

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'chanikya-discovery-engine',
    engines: ['justdial', 'sulekha', 'indiamart', 'yellowpages', 'osm_poi', 'serp', 'gmap_direct', 'social_dork', 'registries', 'directories'],
    markets: geo.ACTIVE_MARKETS || ['IN', 'US', 'GB', 'AU', 'AE', 'CA', 'DE', 'FR', 'IE', 'NZ', 'SG'],
  });
});

app.get(['/api/v1/categories', '/api/taxonomy'], (req, res) => {
  const cc = String(req.query.country || 'IN').toUpperCase();
  const items = taxonomy.buildFullTaxonomyCatalog(cc);
  res.json({ country: cc, count: items.length, categories: items });
});

app.get(['/api/v1/suggest', '/api/search/suggest'], async (req, res) => {
  const q = String(req.query.q || req.query.query || '').trim();
  const country = String(req.query.country || 'IN').toUpperCase();
  const intent = normalizeScrapeIntent({ query: q, country });
  const spec = classifyQuery(intent.query || q, intent.country || country);
  const subvectors = (spec.subvectors?.length ? spec.subvectors : taxonomy.getSubvectorsForQuery(intent.query || q, intent.country || country)).slice(0, 6);
  let richSuggest = null;
  try {
    richSuggest = await searchSuggest.suggest({ q, country: intent.country || country, limit: Number(req.query.limit || 10) });
  } catch (_) {
    richSuggest = null;
  }
  res.json({
    raw: q,
    normalizedQuery: intent.query,
    location: intent.location,
    country: intent.country,
    category: spec.label || null,
    subcategories: subvectors,
    locations: richSuggest?.locations || [],
    categories: richSuggest?.categories || [],
    correction: richSuggest?.correction || null,
  });
});

app.post('/api/v1/search', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.flushHeaders();

  const controller = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) controller.abort();
  });

  const rawQuery = String(req.body?.query || '').trim();
  const deep = Boolean(req.body?.deep);
  const rawCountry = String(req.body?.country || '').toUpperCase().replace(/[^A-Z]/g, '');
  const requestedCountry = rawCountry && rawCountry !== 'ALL' ? rawCountry : '';
  const intent = normalizeScrapeIntent({ query: rawQuery, country: requestedCountry || 'IN' });
  const searchTerm = intent.query || rawQuery;
  const rawLocation = intent.location || 'Guntur';

  const searchWords = searchTerm.toLowerCase().split(/\s+/).filter((w) => w.length >= 2);
  const seenKeys = new Set();
  const enrichQueue = [];
  let emittedCount = 0;

  const isExactBusinessMatch = (name = '') => {
    const low = String(name).toLowerCase();
    return searchWords.length > 0 && searchWords.every((w) => low.includes(w));
  };

  const writeFrame = (payload) => {
    if (controller.signal.aborted || res.writableEnded) return;
    try {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    } catch (_) {
      // client closed
    }
  };

  let resolved = null;
  let spec = null;

  try {
    resolved = await resolveAllSearchZones(rawLocation, requestedCountry || (intent.country !== 'IN' ? intent.country : ''));
    const finalCc = String(resolved?.country || requestedCountry || intent.country || 'IN').toUpperCase();
    const baseCity = resolved?.cityName || rawLocation.replace(/\b(district|dist\.?|zilla)\b/i, '').trim() || rawLocation;
    const zones = Array.isArray(resolved?.zones) && resolved.zones.length > 0 ? resolved.zones : [{ name: baseCity }];

    const emitLead = (rawLead, forceKeep = false, zoneNameOverride = '') => {
      if (controller.signal.aborted || emittedCount >= 1200) return;
      const norm = normalizeLead(
        {
          ...rawLead,
          city: rawLead.city || baseCity,
          zone: zoneNameOverride || rawLead.zone || rawLead.locality || '',
          country: rawLead.country || finalCc,
        },
        rawLead.source || 'polyglot',
      );
      if (!norm || !norm.name) return;
      const nameKey = norm.name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 28);
      const phoneKey = String(norm.mobilePhone || norm.phone || norm.landlinePhone || '').replace(/\D/g, '').slice(-10);
      if (!nameKey) return;
      const dedupeKey = phoneKey ? `${nameKey}::${phoneKey}` : nameKey;
      if (seenKeys.has(dedupeKey)) return;

      const exactMatch = forceKeep || isExactBusinessMatch(norm.name);
      if (!exactMatch && spec && typeof passesUniversalPurityGate === 'function') {
        try {
          if (!passesUniversalPurityGate(norm, spec)) return;
        } catch (_) {
          // continue cleanly
        }
      }
      seenKeys.add(dedupeKey);
      emittedCount += 1;
      writeFrame(toChanikyaCard(norm, finalCc));
      if (enrichQueue.length < 40 && norm.website && (!norm.email || !norm.mobilePhone)) {
        enrichQueue.push(norm);
      }
    };

    spec = classifyQuery(searchTerm, finalCc);
    const phrases = expandCompoundSearchPhrases(searchTerm);
    const taxSubvectors = taxonomy.getSubvectorsForQuery(searchTerm, finalCc);
    const subvectors = Array.isArray(taxSubvectors) && taxSubvectors.length > 0
      ? taxSubvectors
      : (Array.isArray(spec?.subvectors) ? spec.subvectors : []);
    const practitionerExtras = /\b(dentist|dental|orthodont|endodont)\b/i.test(searchTerm)
      ? ['Dental Doctors', 'Dental Clinics', 'Dental Hospitals', 'Dental Surgeons', 'Orthodontists', 'Endodontists', 'Pediatric Dentists', 'Dental Implant Centers']
      : /\b(hospital|clinic|doctor|physician|medical)\b/i.test(searchTerm)
        ? ['Hospitals', 'Doctors', 'Multi Speciality Hospitals', 'Clinics', 'Nursing Homes', 'General Physicians']
        : [];
    const allQueries = Array.from(new Set([searchTerm, ...phrases, spec?.label, ...practitionerExtras, ...subvectors].filter(Boolean))).slice(0, deep ? 24 : 14);
    const centerZone = {
      name: zones[0]?.name || baseCity,
      lat: resolved?.center?.lat || zones[0]?.lat || 0,
      lng: resolved?.center?.lng || zones[0]?.lng || 0,
      radiusKm: 18,
    };

    writeFrame({
      event: 'notice',
      city: baseCity,
      country: finalCc,
      zones_total: zones.length,
      zone: zones.slice(0, 4).map((z) => z.name).join(' · '),
    });

    const wave0Tasks = [
      scrapeSovereignDirectory({
        country: finalCc,
        category: searchTerm,
        subcategories: allQueries,
        city: baseCity,
        district: resolved?.district || '',
        zones,
        bounds: resolved?.bounds || null,
        intentType: spec?.intentType || 'service',
        onLead: (r) => emitLead(r, false),
        signal: controller.signal,
      }).catch(() => null),
      scrapeDirectGoogleMapsBatch({
        queries: allQueries.slice(0, deep ? 8 : 5),
        zone: centerZone,
        baseCity,
        countryCode: finalCc,
        radius: 25000,
        maxPages: deep ? 3 : 2,
        secondaryMaxPages: 2,
        concurrency: 3,
        onLead: (r) => emitLead(r, false),
        signal: controller.signal,
      }).catch(() => null),
      scrapeDeepWebSerp({
        category: searchTerm,
        city: baseCity,
        country: finalCc,
        maxPages: deep ? 3 : 2,
        onLead: (r) => emitLead(r, false),
        signal: controller.signal,
      }).catch(() => null),
      scrapeSocialDorks({
        category: searchTerm,
        location: baseCity,
        countryCode: finalCc,
        maxPages: 2,
        onLead: (r) => emitLead(r, false),
        signal: controller.signal,
      }).catch(() => null),
      scrapeSovereignRegistries({
        category: searchTerm,
        city: baseCity,
        countryCode: finalCc,
        maxResults: deep ? 150 : 80,
        maxPages: deep ? 8 : 5,
        onLead: (r) => emitLead(r, false),
        signal: controller.signal,
      }).catch(() => null),
    ];

    if (finalCc === 'IN') {
      prewarmNcatIds(allQueries, baseCity).catch(() => null);
      wave0Tasks.unshift(
        lookupBusinessInJustdial(searchTerm, '', baseCity).then((hit) => hit && emitLead({ source: 'justdial_turbo', city: baseCity, ...hit }, true)).catch(() => null),
        ...resolveParentHubs(baseCity, resolved?.district || '').map((hub) =>
          lookupBusinessInJustdial(searchTerm, baseCity, hub).then((hit) => hit && emitLead({ source: 'justdial_turbo', city: baseCity, ...hit }, true)).catch(() => null),
        ),
        scrapeJustdialTurbo({
          category: searchTerm,
          city: baseCity,
          district: resolved?.district || '',
          subcategories: allQueries,
          zones,
          onLead: (r) => emitLead(r, false),
          signal: controller.signal,
        }).catch(() => null),
      );
    }

    // Multi-zone worker pool across every zone/ward/town/mandal cleanly batched (8 concurrent zones)
    const activeZones = zones;
    const runZonePool = async () => {
      const batchSize = 8;
      for (let i = 0; i < activeZones.length; i += batchSize) {
        if (controller.signal.aborted || emittedCount >= 1200) break;
        const batch = activeZones.slice(i, i + batchSize);
        writeFrame({
          event: 'notice',
          city: baseCity,
          country: finalCc,
          zones_done: i,
          zones_total: activeZones.length,
          zone: batch.map((z) => z.name).join(' · '),
        });
        await Promise.allSettled(
          batch.map(async (z, offset) => {
            const zIdx = i + offset;
            const zCity = z.searchLocation || baseCity;
            await Promise.allSettled([
              scrapeSovereignSingleZone({
                country: finalCc,
                category: searchTerm,
                city: zCity,
                district: resolved?.district || '',
                zoneName: z.name,
                zone: z,
                zoneIndex: zIdx,
                intentType: spec?.intentType || 'service',
                subcategories: allQueries.slice(0, deep ? 8 : 5),
                onLead: (r) => emitLead(r, false, z.name),
                signal: controller.signal,
              }),
              scrapeDirectGoogleMapsBatch({
                queries: allQueries.slice(0, deep ? 3 : 2),
                zone: z,
                baseCity: zCity,
                countryCode: finalCc,
                radius: Math.max(4000, Math.round((z.radiusKm || 2.5) * 1400)),
                maxPages: deep ? 2 : 1,
                concurrency: 2,
                onLead: (r) => emitLead(r, false, z.name),
                signal: controller.signal,
              }),
            ]);
          }),
        );
      }
    };

    const runContactEnrichment = async () => {
      if (!enrichQueue.length || controller.signal.aborted) return;
      const targets = enrichQueue.slice(0, 32);
      const chunk = 6;
      for (let i = 0; i < targets.length; i += chunk) {
        if (controller.signal.aborted) break;
        await Promise.allSettled(
          targets.slice(i, i + chunk).map(async (lead) => {
            const changed = await extractDeepBusinessContacts(lead, finalCc).catch(() => false);
            if (changed && !controller.signal.aborted) {
              writeFrame(toChanikyaCard(lead, finalCc));
            }
          }),
        );
      }
    };

    await Promise.race([
      Promise.allSettled([...wave0Tasks, runZonePool()]).then(() =>
        Promise.race([runContactEnrichment(), new Promise((resolve) => setTimeout(resolve, 6000))]),
      ),
      new Promise((resolve) => setTimeout(resolve, deep ? 75000 : 55000)),
    ]);
  } catch (_) {
    // graceful stream completion
  } finally {
    try {
      res.end();
    } catch (_) {
      // ignore
    }
  }
});

app.listen(PORT, HOST, () => {
  console.log(`[chanikya-discovery-engine] listening on http://${HOST}:${PORT}`);
});
