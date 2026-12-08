'use strict';

/**
 * Exports 100% of the discovery-engine scraper taxonomy (29 umbrellas, 18 umbrella sub-packs,
 * 46 trending niches, product stores, commodities, particular niches, medical specialists,
 * NAICS sectors, and 11 sovereign country taxonomies) into:
 *   packages/shared-schemas/src/shared_schemas/taxonomy_full.json
 */

import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TAX_DIR = path.resolve(__dirname, '../services/discovery-engine/src/taxonomy');
const OUT_FILE = path.resolve(
  __dirname,
  '../packages/shared-schemas/src/shared_schemas/taxonomy_full.json',
);

const { UMBRELLA_REGISTRY, resolveUmbrella } = require(path.join(TAX_DIR, 'umbrellas'));
const {
  PRODUCT_TO_STORE_REGISTRY,
  resolveIntentForUmbrellaKey,
} = require(path.join(TAX_DIR, 'intentDifferentiator'));
const { EXTRA_PRODUCT_STORES } = require(path.join(TAX_DIR, 'extraProductStores'));
const { TRENDING_5_COUNTRY_NICHES } = require(path.join(TAX_DIR, 'trendingNiches'));
const { PARTICULAR_NICHE_REGISTRY } = require(path.join(TAX_DIR, 'classifier'));
const { NAICS_SECTORS } = require(path.join(TAX_DIR, 'naics'));
const { COMMODITY_ENTITIES } = require(path.join(TAX_DIR, 'commodities'));
const { SPECIFIC_NICHES } = require(path.join(TAX_DIR, 'niches'));
const { DOCTOR_16_BY_COUNTRY } = require(path.join(TAX_DIR, 'specialists'));
const { COUNTRY_TAXONOMIES } = require(path.join(TAX_DIR, 'index'));

const COUNTRIES = ['IN', 'US', 'GB', 'AU', 'CA', 'DE', 'FR', 'AE', 'SG', 'NZ', 'IE'];

const B2B_RE =
  /\b(wholesale|wholesaler|supplier|manufacturer|factory|distributor|trader|exporter|importer|industrial|packaging|cold\s*stor|machinery|fabrication|steel|chemical|dental\s*lab|laboratory|diagnostics|mandi|commission\s*agent|logistics|cargo|freight|software|saas|naics|b2b)\b/i;
const PRO_RE =
  /\b(doctor|dentist|orthodont|surgeon|physician|cardiolog|dermatol|pediatr|gynecol|neurolog|ophthalm|lawyer|advocate|accountant|architect|consultant|specialist|therapist|psychiatr|ca\s*firm|notary|veterinar|clinician)\b/i;

function slugify(val) {
  return String(val || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function dedupeStrings(arr) {
  const out = [];
  const seen = new Set();
  for (const item of arr || []) {
    const clean = String(item || '').trim();
    const k = clean.toLowerCase();
    if (clean && !seen.has(k)) {
      seen.add(k);
      out.push(clean);
    }
  }
  return out;
}

function inferLane(name, subs = [], sector = '') {
  const hay = `${name} ${sector} ${subs.slice(0, 8).join(' ')}`;
  if (B2B_RE.test(hay)) return 'b2b';
  if (PRO_RE.test(hay)) return 'pro';
  return 'b2c';
}

function normalizeCountryMap(mapObj = {}, umbrellaKey = null) {
  const out = {};
  const fallback = dedupeStrings(mapObj.default || mapObj.IN || mapObj.US || []);
  for (const cc of COUNTRIES) {
    const direct = mapObj[cc] || (umbrellaKey ? resolveUmbrella(umbrellaKey, cc)?.subvectors : null);
    out[cc] = dedupeStrings(Array.isArray(direct) && direct.length > 0 ? direct : fallback);
  }
  if (fallback.length > 0) out.default = fallback;
  return out;
}

function inferUmbrellaSector(key, label) {
  const k = String(key || '').toLowerCase();
  if (['hospitals', 'clinics', 'dental', 'pharmacies', 'diagnostics', 'veterinary'].includes(k)) {
    return 'Doctors & Healthcare';
  }
  if (['schools', 'colleges'].includes(k)) return 'Education & Coaching';
  if (['restaurants', 'hotels', 'travel_tourism', 'events', 'catering', 'banquet_halls', 'tent_house'].includes(k)) {
    return 'Food, Hospitality & Events';
  }
  if (['contractors', 'real_estate'].includes(k)) return 'Real Estate & Construction';
  if (['lawyers', 'financial'].includes(k)) return 'Legal & Finance';
  if (['manufacturing', 'wholesale', 'logistics'].includes(k)) return 'Industry, B2B & Supply Chain';
  if (resolveIntentForUmbrellaKey(k) === 'store' || ['retail', 'kirana'].includes(k)) {
    return 'Product Stores & Retail';
  }
  if (['it_software'].includes(k)) return 'Tech, IT & SaaS';
  if (['salons', 'fitness', 'photography', 'automotive'].includes(k)) {
    return 'Local Services & Lifestyle';
  }
  return B2B_RE.test(label) ? 'Industry & B2B' : 'Services & Trades';
}

const PARENT_HINTS = {
  accommodation: { id: 'hotels', name: 'Hotels, Resorts & Stays' },
  beauty: { id: 'salons', name: 'Salons, Spas & Beauty Care' },
  food: { id: 'restaurants', name: 'Restaurants & Dining' },
  home_services: { id: 'contractors', name: 'Contractors & Trades' },
  automotive: { id: 'automotive', name: 'Automotive Workshops & Services' },
  healthcare: { id: 'clinics', name: 'Clinics & Outpatient Care' },
  fitness: { id: 'fitness', name: 'Gyms, Fitness & Yoga' },
  events: { id: 'events', name: 'Events, Weddings & Celebrations' },
  education: { id: 'schools', name: 'Schools & Learning Centres' },
  tech: { id: 'it-software', name: 'IT Services & Software' },
  pet_care: { id: 'veterinary', name: 'Veterinary & Pet Care' },
  retail: { id: 'retail', name: 'Retail & Consumer Stores' },
  financial: { id: 'financial', name: 'CA Firms & Financial Advisors' },
  legal: { id: 'lawyers', name: 'Law Firms & Advocates' },
  real_estate: { id: 'real-estate', name: 'Real Estate Agencies & Builders' },
  logistics: { id: 'logistics', name: 'Logistics, Courier & Transport' },
  manufacturing: { id: 'manufacturing', name: 'Manufacturers & Factories' },
  wholesale: { id: 'wholesale', name: 'Wholesalers & Distributors' },
};

function guessParentUmbrella(key, label, sector, intentType = 'service', categoryFamily = '') {
  const fam = PARENT_HINTS[String(categoryFamily || '').toLowerCase()];
  if (fam) return fam;
  const hay = `${key} ${label} ${sector}`.toLowerCase();
  if (/hospital|maternity|nursing/.test(hay)) return { id: 'hospitals', name: 'Hospitals & Specialty Care' };
  if (/doctor|clinic|pediatr|gyne|derm|cardio|neuro|ortho|ent|ophthalm|physio|ayurveda|homeopath/.test(hay)) {
    return { id: 'clinics', name: 'Clinics & Medical Specialists' };
  }
  if (/dental|dentist|orthodont/.test(hay)) return { id: 'dental', name: 'Dental Clinics & Studios' };
  if (/diagnostic|patholog|lab|radiolog|scan/.test(hay)) return { id: 'diagnostics', name: 'Diagnostics & Pathology Labs' };
  if (/pharma|chemist|medical\s*store/.test(hay)) return { id: 'pharmacies', name: 'Pharmacies & Medical Stores' };
  if (/pg|hostel|hotel|resort|stay|lodge/.test(hay)) return { id: 'hotels', name: 'Hotels, Resorts & Stays' };
  if (/tiffin|cater|restaurant|cafe|bakery|sweet|mithai|biryani|kitchen/.test(hay)) {
    return { id: 'restaurants', name: 'Restaurants & Food Services' };
  }
  if (/makeup|bridal|salon|spa|parlou?r|mehendi|tattoo/.test(hay)) {
    return { id: 'salons', name: 'Salons, Spas & Beauty Care' };
  }
  if (/plumb|electri|carpent|paint|ac\s|solar|interior|construct|repair|waterproof|pest|packers/.test(hay)) {
    return { id: 'contractors', name: 'Contractors & Trades' };
  }
  if (/commodity|turmeric|chilli|cotton|agro|rice|spice|mandi|grain|dal|pulse/.test(hay)) {
    return { id: 'commodities-agro', name: 'Commodities, Mandis & Agro' };
  }
  if (intentType === 'store' || /store|shop|showroom|dealer|mart|jewel|furniture|mobile|laptop|ceramic|sanitary|hardware|timber|plywood/.test(hay)) {
    return { id: 'product-stores', name: 'Product Stores & Showrooms' };
  }
  if (/naics|industry/.test(hay)) {
    return { id: 'industry-b2b-naics', name: 'Industry & B2B Sectors (NAICS)' };
  }
  return { id: 'trending-local-niches', name: 'Trending Local & Commercial Niches' };
}

const byId = new Map();

function upsertItem(raw) {
  const id = slugify(raw.id);
  if (!id) return;
  const subMap = raw.subcategoriesByCountry || {};
  const flatSubs = dedupeStrings(raw.subcategories || subMap.IN || subMap.default || []);
  const aliases = dedupeStrings([...(raw.aliases || []), ...flatSubs]);
  const existing = byId.get(id);
  if (existing) {
    existing.aliases = dedupeStrings([...existing.aliases, ...aliases]);
    existing.subcategories = dedupeStrings([...existing.subcategories, ...flatSubs]);
    for (const cc of [...COUNTRIES, 'default']) {
      if (subMap[cc]?.length) {
        existing.subcategories_by_country[cc] = dedupeStrings([
          ...(existing.subcategories_by_country[cc] || []),
          ...subMap[cc],
        ]);
      }
    }
    return;
  }
  byId.set(id, {
    id,
    name: String(raw.name || id).trim(),
    sector: String(raw.sector || 'Services & Trades').trim(),
    lane: raw.lane || inferLane(raw.name || id, flatSubs, raw.sector),
    is_umbrella: Boolean(raw.isUmbrella),
    parent_umbrella_id: raw.parentUmbrellaId ? slugify(raw.parentUmbrellaId) : null,
    parent_umbrella_name: raw.parentUmbrellaName || null,
    sub_umbrella_name: raw.subUmbrellaName || null,
    country_code: raw.countryCode || null,
    source: raw.source || 'scraper',
    query: String(raw.query || raw.name || id).trim(),
    aliases,
    subcategories: flatSubs,
    subcategories_by_country: subMap,
  });
}

// 1. Seed the 29 canonical Scraper Umbrellas
const umbrellas = [];
for (const u of UMBRELLA_REGISTRY || []) {
  const id = slugify(u.key);
  const subMap = normalizeCountryMap(u.subcategoriesByCountry || {}, u.key);
  const sector = inferUmbrellaSector(u.key, u.label);
  const lane = inferLane(u.label, subMap.IN || [], sector);
  const query = u.key.replace(/_/g, ' ');
  upsertItem({
    id,
    name: u.label,
    sector,
    lane,
    isUmbrella: true,
    parentUmbrellaId: null,
    parentUmbrellaName: u.label,
    subUmbrellaName: 'All Specialties & Services',
    source: 'UMBRELLA_REGISTRY',
    query,
    subcategories: subMap.IN || subMap.default || [],
    subcategoriesByCountry: subMap,
  });
  umbrellas.push({
    id,
    key: u.key,
    name: u.label,
    sector,
    lane,
    query,
    subcategories_by_country: subMap,
  });
}

// Logical virtual parent umbrellas for standalone scraper families
for (const virt of [
  { id: 'product-stores', name: 'Product Stores & Showrooms', sector: 'Product Stores & Retail', lane: 'b2c', query: 'Product Stores' },
  { id: 'commodities-agro', name: 'Commodities, Mandis & Agro', sector: 'Commodities & Agro', lane: 'b2b', query: 'Agro Commodities' },
  { id: 'medical-specialists-16', name: 'Doctors & Medical Specialists', sector: 'Doctors & Healthcare', lane: 'pro', query: 'Doctors' },
  { id: 'industry-b2b-naics', name: 'Industry & B2B Sectors (NAICS)', sector: 'Industry & B2B (NAICS)', lane: 'b2b', query: 'B2B Industries' },
  { id: 'trending-local-niches', name: 'Trending Local & Commercial Niches', sector: 'Local Services & Lifestyle', lane: 'b2c', query: 'Local Services' },
]) {
  if (!byId.has(virt.id)) {
    upsertItem({
      ...virt,
      isUmbrella: true,
      parentUmbrellaId: null,
      parentUmbrellaName: virt.name,
      subUmbrellaName: 'Core Pack',
      source: 'VIRTUAL_UMBRELLA',
      subcategories: [],
      subcategoriesByCountry: {},
    });
    umbrellas.push({
      id: virt.id,
      key: virt.id.replace(/-/g, '_'),
      name: virt.name,
      sector: virt.sector,
      lane: virt.lane,
      query: virt.query,
      subcategories_by_country: {},
    });
  }
}

// 2. Product Stores & Extra Product Stores (sub-umbrellas under Product Stores or Retail)
for (const p of [...(PRODUCT_TO_STORE_REGISTRY || []), ...(EXTRA_PRODUCT_STORES || [])]) {
  const subMap = normalizeCountryMap(p.byCountry || {});
  const parent = guessParentUmbrella(p.key, p.label, 'Product Stores & Retail', 'store');
  upsertItem({
    id: p.key,
    name: p.label,
    sector: 'Product Stores & Retail',
    lane: inferLane(p.label, subMap.IN || [], 'Product Stores'),
    parentUmbrellaId: parent.id,
    parentUmbrellaName: parent.name,
    subUmbrellaName: p.label,
    source: 'PRODUCT_TO_STORE_REGISTRY',
    query: p.label.split(',')[0].split('&')[0].trim(),
    subcategories: subMap.IN || [],
    subcategoriesByCountry: subMap,
  });
}

// 3. Trending 5-Country Niches (46 entries!)
for (const tr of TRENDING_5_COUNTRY_NICHES || []) {
  const subMap = normalizeCountryMap(tr.synonyms || {});
  const parent = guessParentUmbrella(tr.key, tr.label, tr.categoryFamily, tr.intentType, tr.categoryFamily);
  upsertItem({
    id: `trending-${tr.key}`,
    name: tr.label,
    sector: byId.get(parent.id)?.sector || 'Local Services & Lifestyle',
    lane: inferLane(tr.label, subMap.IN || [], tr.categoryFamily || ''),
    parentUmbrellaId: parent.id,
    parentUmbrellaName: parent.name,
    subUmbrellaName: tr.label,
    source: 'TRENDING_5_COUNTRY_NICHES',
    query: tr.label.split('&')[0].split('(')[0].trim(),
    subcategories: subMap.IN || [],
    subcategoriesByCountry: subMap,
  });
}

// 4. Particular Niche Registry
for (const n of PARTICULAR_NICHE_REGISTRY || []) {
  const subMap = normalizeCountryMap(n.synonyms || {});
  const parent = guessParentUmbrella(n.key, n.label, 'Specialty Niches', n.intentType);
  upsertItem({
    id: n.key,
    name: n.label,
    sector: n.intentType === 'store' ? 'Product Stores & Retail' : byId.get(parent.id)?.sector || 'Services & Trades',
    lane: inferLane(n.label, subMap.IN || [], ''),
    parentUmbrellaId: parent.id,
    parentUmbrellaName: parent.name,
    subUmbrellaName: n.label,
    source: 'PARTICULAR_NICHE_REGISTRY',
    query: n.label.split('&')[0].trim(),
    subcategories: subMap.IN || [],
    subcategoriesByCountry: subMap,
  });
}

// 5. Commodity Entities (Agro, Spices, Raw Materials)
for (const c of COMMODITY_ENTITIES || []) {
  upsertItem({
    id: `commodity-${c.key}`,
    name: c.label,
    sector: 'Commodities & Agro',
    lane: 'b2b',
    parentUmbrellaId: 'commodities-agro',
    parentUmbrellaName: 'Commodities, Mandis & Agro',
    subUmbrellaName: c.label,
    source: 'COMMODITY_ENTITIES',
    query: c.label.split('(')[0].trim(),
    subcategories: c.subvectors || [],
    subcategoriesByCountry: { default: c.subvectors || [] },
  });
}

// 6. Specific Healthcare & Service Niches
for (const s of Object.values(SPECIFIC_NICHES || {})) {
  const parent = guessParentUmbrella(s.key, s.label, 'Doctors & Healthcare', 'service');
  upsertItem({
    id: `niche-${s.key}`,
    name: s.label,
    sector: byId.get(parent.id)?.sector || 'Doctors & Healthcare',
    lane: inferLane(s.label, s.subvectors || [], 'Healthcare'),
    parentUmbrellaId: parent.id,
    parentUmbrellaName: parent.name,
    subUmbrellaName: s.label,
    source: 'SPECIFIC_NICHES',
    query: s.label.split('&')[0].trim(),
    subcategories: s.subvectors || [],
    subcategoriesByCountry: { default: s.subvectors || [] },
  });
}

// 7. Doctor 16 by Country
const docMap = normalizeCountryMap(DOCTOR_16_BY_COUNTRY || {});
upsertItem({
  id: 'medical-specialists-16',
  name: 'Doctors & Medical Specialists',
  sector: 'Doctors & Healthcare',
  lane: 'pro',
  isUmbrella: true,
  parentUmbrellaId: null,
  parentUmbrellaName: 'Doctors & Medical Specialists',
  subUmbrellaName: 'All 16+ Specialist Physicians',
  source: 'DOCTOR_16_BY_COUNTRY',
  query: 'Doctors',
  subcategories: docMap.IN || [],
  subcategoriesByCountry: docMap,
});

// 8. NAICS 2-digit Industry Sectors
for (const sec of NAICS_SECTORS || []) {
  upsertItem({
    id: `naics-${sec.code}`,
    name: sec.name,
    sector: 'Industry & B2B (NAICS)',
    lane: 'b2b',
    parentUmbrellaId: 'industry-b2b-naics',
    parentUmbrellaName: 'Industry & B2B Sectors (NAICS)',
    subUmbrellaName: `NAICS ${sec.code}: ${sec.name}`,
    source: 'NAICS_SECTORS',
    query: sec.name.split('&')[0].split(',')[0].trim(),
    subcategories: [],
    subcategoriesByCountry: {},
  });
}

// 9. Country Sector Packs across all 11 countries
for (const cc of COUNTRIES) {
  const tax = COUNTRY_TAXONOMIES?.[cc];
  if (!tax?.sectors) continue;
  for (const [sectorName, cats] of Object.entries(tax.sectors)) {
    if (Array.isArray(cats)) {
      const parent = guessParentUmbrella(sectorName, sectorName, sectorName);
      upsertItem({
        id: `country-${cc.toLowerCase()}-${sectorName}`,
        name: sectorName.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase()),
        sector: sectorName,
        lane: inferLane(sectorName, cats, sectorName),
        parentUmbrellaId: parent.id,
        parentUmbrellaName: parent.name,
        subUmbrellaName: `${cc}: ${sectorName}`,
        countryCode: cc,
        source: `COUNTRY_TAXONOMY_${cc}`,
        query: cats[0] || sectorName,
        subcategories: cats,
        subcategoriesByCountry: { [cc]: cats },
      });
    } else if (cats && typeof cats === 'object') {
      for (const [catName, subs] of Object.entries(cats)) {
        const subArr = Array.isArray(subs) ? subs : [];
        const label = catName.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
        const parent = guessParentUmbrella(catName, label, sectorName);
        upsertItem({
          id: `country-${cc.toLowerCase()}-${catName}`,
          name: label,
          sector: sectorName,
          lane: inferLane(label, subArr, sectorName),
          parentUmbrellaId: parent.id,
          parentUmbrellaName: parent.name,
          subUmbrellaName: label,
          countryCode: cc,
          source: `COUNTRY_TAXONOMY_${cc}`,
          query: subArr[0] || label,
          subcategories: subArr,
          subcategoriesByCountry: { [cc]: subArr },
        });
      }
    }
  }
}

const items = Array.from(byId.values());
const payload = {
  version: 'v24',
  countries: COUNTRIES,
  stats: {
    umbrellas: umbrellas.length,
    total_categories: items.length,
    total_subcategories: items.reduce((acc, it) => acc + (it.subcategories?.length || 0), 0),
  },
  umbrellas,
  items,
};

fs.writeFileSync(OUT_FILE, JSON.stringify(payload, null, 2), 'utf8');
console.log('Exported full taxonomy ->', OUT_FILE);
console.log('Stats:', payload.stats);
