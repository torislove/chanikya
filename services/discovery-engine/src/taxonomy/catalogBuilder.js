'use strict';

/**
 * Unified Full-Taxonomy Catalog Builder for Chanikya.
 * Merges Generic Umbrellas, Product Stores, Particular Niches, NAICS Sectors,
 * Commodity Mandis, Doctor Specialists, and International Country Taxonomies.
 */

const { UMBRELLA_REGISTRY } = require('./umbrellas');
const { PRODUCT_TO_STORE_REGISTRY, resolveIntentForUmbrellaKey } = require('./intentDifferentiator');
const { PARTICULAR_NICHE_REGISTRY } = require('./classifier');
const { NAICS_SECTORS } = require('./naics');
const { COMMODITY_ENTITIES } = require('./commodities');
const { SPECIFIC_NICHES } = require('./niches');
const { DOCTOR_16_BY_COUNTRY } = require('./specialists');

const B2B_HINT_RE = /\b(wholesale|wholesaler|supplier|manufacturer|factory|distributor|trader|exporter|importer|industrial|packaging|cold\s*stor|machinery|fabrication|steel|chemical|dental\s*lab|laboratory|diagnostics|mandi|commission\s*agent|logistics|cargo|freight|software|saas)\b/i;
const PRO_HINT_RE = /\b(doctor|dentist|orthodont|surgeon|physician|cardiolog|dermatol|pediatr|gynecol|neurolog|ophthalm|lawyer|advocate|accountant|architect|consultant|specialist|therapist|psychiatr|ca\s*firm)\b/i;

function inferCatalogLane(label, subcategories = [], sector = '') {
  const hay = `${label} ${sector} ${subcategories.slice(0, 6).join(' ')}`;
  if (B2B_HINT_RE.test(hay)) return 'b2b';
  if (PRO_HINT_RE.test(hay)) return 'pro';
  return 'b2c';
}

function buildFullTaxonomyCatalog(countryCode = 'IN', countryTaxonomies = {}) {
  const cc = String(countryCode || 'IN').toUpperCase();
  const pickSubs = (map = {}) => map[cc] || map.default || map.IN || [];
  const items = [];
  const seen = new Set();

  const push = (entry) => {
    const id = String(entry?.id || '').trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
    if (!id || seen.has(id)) return;
    seen.add(id);
    const subs = Array.from(new Set((entry.subcategories || entry.aliases || []).map((s) => String(s || '').trim()).filter(Boolean)));
    items.push({
      id,
      name: String(entry.name || id).trim(),
      sector: String(entry.sector || 'Services & Trades').trim(),
      query: String(entry.query || entry.name || id).trim(),
      lane: entry.lane || inferCatalogLane(entry.name, subs, entry.sector),
      aliases: subs.slice(0, 8),
      subcategories: subs.slice(0, 18),
    });
  };

  for (const u of UMBRELLA_REGISTRY || []) {
    const subs = pickSubs(u.subcategoriesByCountry);
    push({
      id: u.key,
      name: u.label,
      sector: resolveIntentForUmbrellaKey(u.key) === 'store' ? 'Product Stores' : 'Services & Trades',
      query: u.key.replace(/_/g, ' '),
      subcategories: subs,
    });
  }

  for (const p of PRODUCT_TO_STORE_REGISTRY || []) {
    const subs = pickSubs(p.byCountry);
    push({
      id: p.key,
      name: p.label,
      sector: 'Product Stores',
      query: p.label.split(',')[0].split('&')[0].trim(),
      subcategories: subs,
    });
  }

  for (const n of PARTICULAR_NICHE_REGISTRY || []) {
    push({
      id: n.key,
      name: n.label,
      sector: n.intentType === 'store' ? 'Specialty Stores' : 'Local Specialists',
      query: n.label.split('&')[0].trim(),
      subcategories: pickSubs(n.synonyms),
    });
  }

  for (const c of COMMODITY_ENTITIES || []) {
    push({
      id: `commodity-${c.key}`,
      name: c.label,
      sector: 'Commodities & Agro',
      query: c.label.split('(')[0].trim(),
      lane: 'b2b',
      subcategories: c.subvectors || [],
    });
  }

  for (const s of Object.values(SPECIFIC_NICHES || {})) {
    push({
      id: `niche-${s.key}`,
      name: s.label,
      sector: 'Healthcare & Services',
      query: s.label.split('&')[0].trim(),
      subcategories: s.subvectors || [],
    });
  }

  const docList = DOCTOR_16_BY_COUNTRY?.[cc] || DOCTOR_16_BY_COUNTRY?.IN || [];
  if (docList.length > 0) {
    push({
      id: 'medical-specialists-16',
      name: 'Doctors & Medical Specialists',
      sector: 'Doctors & Healthcare',
      query: 'Doctors',
      lane: 'pro',
      subcategories: docList,
    });
  }

  for (const sec of NAICS_SECTORS || []) {
    push({
      id: `naics-${sec.code}`,
      name: sec.name,
      sector: 'Industry & B2B (NAICS)',
      query: sec.name.split('&')[0].split(',')[0].trim(),
      lane: 'b2b',
      subcategories: [],
    });
  }

  const countryTax = countryTaxonomies[cc] || countryTaxonomies.IN;
  if (countryTax?.sectors) {
    for (const [sectorName, categories] of Object.entries(countryTax.sectors)) {
      if (Array.isArray(categories)) {
        push({
          id: `country-${cc}-${sectorName}`,
          name: sectorName,
          sector: sectorName,
          query: categories[0] || sectorName,
          subcategories: categories,
        });
      } else if (categories && typeof categories === 'object') {
        for (const [catName, subs] of Object.entries(categories)) {
          push({
            id: `country-${cc}-${catName}`,
            name: catName.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase()),
            sector: sectorName,
            query: Array.isArray(subs) && subs[0] ? subs[0] : catName.replace(/_/g, ' '),
            subcategories: Array.isArray(subs) ? subs : [],
          });
        }
      }
    }
  }

  return items;
}

module.exports = { buildFullTaxonomyCatalog };
