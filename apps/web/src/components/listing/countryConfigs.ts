import type { BusinessProofType, PhotoCategory } from "../../types";

export interface CountryRegistryField {
  key: string;
  label: string;
  placeholder: string;
  help?: string;
  options?: string[];
}

export interface CountryConfig {
  code: string;
  name: string;
  currency: string;
  dialCode: string;
  phonePlaceholder: string;
  stateLabel: string;
  states: string[];
  postalLabel: string;
  postalPlaceholder: string;
  cityPlaceholder: string;
  bilingualLabel?: string;
  bilingualPlaceholder?: string;
  mapCenter: [number, number]; // [lon, lat]
  mapZoom: number;
  primaryRegistryAuthority: string;
  registryFields: CountryRegistryField[];
  paymentMethods: string[];
  popularCertifications: string[];
}

export const COUNTRY_CONFIGS: Record<string, CountryConfig> = {
  IN: {
    code: "IN",
    name: "India",
    currency: "INR",
    dialCode: "+91",
    phonePlaceholder: "+91 98800 11223",
    stateLabel: "State / UT",
    states: [
      "Karnataka", "Maharashtra", "Tamil Nadu", "Telangana", "Delhi", "Gujarat",
      "Uttar Pradesh", "West Bengal", "Rajasthan", "Kerala", "Haryana", "Punjab",
      "Andhra Pradesh", "Madhya Pradesh", "Odisha", "Bihar", "Assam", "Goa", "Chandigarh",
    ],
    postalLabel: "PIN Code (6 digits)",
    postalPlaceholder: "560001",
    cityPlaceholder: "Bengaluru, Pune, Mumbai, Chennai…",
    bilingualLabel: "Regional Language Name (Optional)",
    bilingualPlaceholder: "e.g. ಕನ್ನಡ / हिन्दी / मराठी name",
    mapCenter: [77.5946, 12.9716],
    mapZoom: 5,
    primaryRegistryAuthority: "GSTN India / State Labour & Municipal Dept",
    registryFields: [
      { key: "gstin", label: "GSTIN (15-char Public Tax ID)", placeholder: "29AABCD1234F1Z5" },
      { key: "udyam", label: "Udyam MSME Registration", placeholder: "UDYAM-KA-03-0012345" },
      { key: "labour_licence", label: "Labour Licence / CLRA / LIN", placeholder: "CLRA/KA/BLR/2025/04192 or LIN-1234567890" },
      { key: "shop_establishment_no", label: "Shop & Establishment Act Reg No.", placeholder: "SEA/BLR/2024/118902" },
      { key: "cin_llpin", label: "MCA CIN / LLPIN", placeholder: "U28999KA2021PTC148201" },
      { key: "fssai_no", label: "FSSAI Food / Drug / Clinical Reg", placeholder: "11223344556677 (14-digit FSSAI / CDSCO)" },
      { key: "iec_code", label: "DGFT IEC (Export/Import)", placeholder: "AAACC1234D (10-char IEC)" },
      { key: "factory_licence", label: "Factory / PCB / Fire NOC Licence", placeholder: "FAC/IND/2024/99182" },
      { key: "fssai_council", label: "Professional Council Reg (NMC/DCI/ICAI/BCI)", placeholder: "KSDC-14921 or ICAI-512340" },
      { key: "languages", label: "Languages Spoken", placeholder: "English, Hindi, Kannada, Tamil…" },
    ],
    paymentMethods: ["UPI", "Cards", "Cash", "Bank Transfer / NEFT", "Cheque", "B2B Net-30"],
    popularCertifications: ["ISO 9001", "FSSAI", "BIS / ISI", "GMP", "IATF 16949", "CE", "HALAL"],
  },
  US: {
    code: "US",
    name: "United States",
    currency: "USD",
    dialCode: "+1",
    phonePlaceholder: "+1 (415) 555-0192",
    stateLabel: "State",
    states: [
      "California", "Texas", "New York", "Florida", "Illinois", "Washington",
      "Massachusetts", "Georgia", "North Carolina", "New Jersey", "Virginia",
      "Pennsylvania", "Ohio", "Colorado", "Arizona", "Michigan", "Delaware", "Nevada",
    ],
    postalLabel: "ZIP Code",
    postalPlaceholder: "94107",
    cityPlaceholder: "Austin, San Francisco, New York…",
    mapCenter: [-98.5795, 39.8283],
    mapZoom: 3.5,
    primaryRegistryAuthority: "IRS / State SOS",
    registryFields: [
      { key: "ein", label: "Federal EIN (Public Employer ID)", placeholder: "12-3456789" },
      { key: "sos_number", label: "State SOS Filing / Entity Number", placeholder: "DE-7654321 or CA-C4829101" },
      { key: "npi_contractor", label: "NPI / State Contractor / Bar License", placeholder: "CSLB #1049281 or NPI 1234567890" },
      { key: "naics", label: "NAICS Industry Code", placeholder: "332710 (Machine Shops)" },
      { key: "insurance_ada", label: "Liability Insurance / ADA Note", placeholder: "Bonded & Insured · ADA Accessible" },
    ],
    paymentMethods: ["Cards", "ACH / Wire", "Apple Pay", "Cash", "Check", "Net-30 Invoice"],
    popularCertifications: ["ISO 9001", "FDA Registered", "UL Listed", "SOC 2", "OSHA Compliant", "BBB Accredited"],
  },
  GB: {
    code: "GB",
    name: "United Kingdom",
    currency: "GBP",
    dialCode: "+44",
    phonePlaceholder: "+44 20 7946 0958",
    stateLabel: "Nation / County",
    states: [
      "Greater London", "West Midlands", "Greater Manchester", "West Yorkshire",
      "Scotland", "Wales", "Northern Ireland", "Kent", "Essex", "Surrey", "Hampshire", "Bristol",
    ],
    postalLabel: "Postcode",
    postalPlaceholder: "EC2A 4NE",
    cityPlaceholder: "London, Manchester, Birmingham…",
    mapCenter: [-1.8904, 52.4862],
    mapZoom: 5,
    primaryRegistryAuthority: "Companies House UK",
    registryFields: [
      { key: "crn", label: "Companies House CRN (8-char)", placeholder: "12345678 or SC654321" },
      { key: "uk_vat", label: "UK VAT Number", placeholder: "GB 123 4567 89" },
      { key: "uk_regulator", label: "Regulated Body (FCA / SRA / GMC / Gas Safe)", placeholder: "FCA Ref #912345 or Gas Safe #54321" },
      { key: "eori", label: "UK EORI (Import/Export)", placeholder: "GB123456789000" },
    ],
    paymentMethods: ["Cards", "Faster Payments / BACS", "Apple Pay", "Cash", "B2B Invoice"],
    popularCertifications: ["ISO 9001", "UKCA / CE", "BSI Kitemark", "Cyber Essentials", "SafeContractor"],
  },
  AU: {
    code: "AU",
    name: "Australia",
    currency: "AUD",
    dialCode: "+61",
    phonePlaceholder: "+61 2 9123 4567",
    stateLabel: "State / Territory",
    states: [
      "New South Wales", "Victoria", "Queensland", "Western Australia",
      "South Australia", "Tasmania", "Australian Capital Territory", "Northern Territory",
    ],
    postalLabel: "Postcode (4 digits)",
    postalPlaceholder: "2000",
    cityPlaceholder: "Sydney, Melbourne, Brisbane, Perth…",
    mapCenter: [133.7751, -25.2744],
    mapZoom: 3.5,
    primaryRegistryAuthority: "ABR Australia",
    registryFields: [
      { key: "abn", label: "ABN (11-digit Public Business Number)", placeholder: "51 824 753 556" },
      { key: "acn", label: "ACN (9-digit Company Number)", placeholder: "123 456 789" },
      { key: "gst_registered", label: "GST Registered?", placeholder: "Yes / No", options: ["Yes", "No"] },
      { key: "trade_license", label: "State Trade / AHPRA / Builder License", placeholder: "NSW Fair Trading #329481C" },
    ],
    paymentMethods: ["EFTPOS / Cards", "PayID / Osko", "Bank Transfer", "Cash", "B2B Invoice"],
    popularCertifications: ["ISO 9001", "Australian Made", "TGA Listed", "HACCP", "AS/NZS Certified"],
  },
  AE: {
    code: "AE",
    name: "United Arab Emirates",
    currency: "AED",
    dialCode: "+971",
    phonePlaceholder: "+971 50 123 4567",
    stateLabel: "Emirate",
    states: ["Dubai", "Abu Dhabi", "Sharjah", "Ajman", "Ras Al Khaimah", "Fujairah", "Umm Al Quwain"],
    postalLabel: "P.O. Box / Makani",
    postalPlaceholder: "P.O. Box 12345",
    cityPlaceholder: "Dubai, Abu Dhabi, Sharjah…",
    bilingualLabel: "Arabic Business Name (الاسم التجاري)",
    bilingualPlaceholder: "e.g. الخليج للتجارة الشمسية",
    mapCenter: [55.2708, 25.2048],
    mapZoom: 7,
    primaryRegistryAuthority: "UAE Trade License",
    registryFields: [
      { key: "trade_license", label: "Trade License Number", placeholder: "CN-4029182 or DMCC-889241" },
      {
        key: "issuing_authority",
        label: "Licensing Authority",
        placeholder: "Select authority",
        options: ["DED Mainland Dubai", "ADDED Abu Dhabi", "DMCC", "DIFC", "ADGM", "RAKEZ", "SHAMS", "DAFZA", "JAFZA", "IFZA", "Other Free Zone"],
      },
      { key: "trn", label: "FTA Tax Registration Number (15-digit TRN)", placeholder: "100234567800003" },
      { key: "makani", label: "Makani Building Number (10 digits)", placeholder: "30045 94821" },
    ],
    paymentMethods: ["Cards", "Bank Transfer / IBAN", "Apple Pay", "Cash", "Cheque", "LC / Trade Finance"],
    popularCertifications: ["ISO 9001", "ESMA / EQM", "HALAL", "Dubai Municipality", "DEWA Approved", "CE"],
  },
};

export const WORLDWIDE_FALLBACK: CountryConfig = {
  code: "WW",
  name: "Worldwide (Other ISO Country)",
  currency: "USD",
  dialCode: "+",
  phonePlaceholder: "+49 30 12345678",
  stateLabel: "State / Province / Region",
  states: [],
  postalLabel: "Postal / ZIP Code",
  postalPlaceholder: "Postal code",
  cityPlaceholder: "Singapore, Berlin, Toronto, Tokyo…",
  mapCenter: [20.0, 22.0],
  mapZoom: 1.8,
  primaryRegistryAuthority: "National Business Registry",
  registryFields: [
    { key: "company_reg", label: "National Business / Company Reg No.", placeholder: "Public company registration ID" },
    { key: "tax_vat_id", label: "Public VAT / Tax ID", placeholder: "Commercial VAT / GST number" },
    { key: "lei", label: "GLEIF LEI (20-char Global Entity ID)", placeholder: "Optional 20-char LEI" },
    { key: "license", label: "Trade / Professional License", placeholder: "Public permit or council ID" },
  ],
  paymentMethods: ["Cards", "Bank Wire / SWIFT", "Cash", "Invoice / LC"],
  popularCertifications: ["ISO 9001", "CE", "HACCP", "GMP", "FSC"],
};

export function getCountryConfig(code: string): CountryConfig {
  return COUNTRY_CONFIGS[code.toUpperCase()] ?? { ...WORLDWIDE_FALLBACK, code: code.toUpperCase() || "IN" };
}

export const PHOTO_CATEGORY_OPTIONS: Array<{ value: PhotoCategory; label: string }> = [
  { value: "storefront_exterior", label: "Storefront / Exterior" },
  { value: "interior_workspace", label: "Interior / Office / Clinic" },
  { value: "products_catalog", label: "Products & Catalog" },
  { value: "factory_equipment", label: "Factory / Machinery" },
  { value: "completed_work", label: "Completed Work / Portfolio" },
  { value: "team", label: "Team & Leadership" },
  { value: "certificates_awards", label: "Certificates & Awards" },
  { value: "cover", label: "Cover Banner" },
  { value: "logo", label: "Brand Logo" },
];

export const PROOF_TYPE_OPTIONS: Array<{ value: BusinessProofType; label: string; hint: string }> = [
  { value: "labour_licence", label: "Labour Licence / CLRA / Contract Labour Reg", hint: "Indian State Labour Dept / Central Labour Commissioner CLRA / LIN certificate" },
  { value: "shop_establishment_act", label: "Shop & Establishment Act / Gumasta Certificate", hint: "State Municipal Shop & Establishment Registration or Gumasta Licence" },
  { value: "business_registration", label: "Business Registration / Incorporation", hint: "MCA, Companies House, State SOS, Udyam MSME" },
  { value: "tax_gst_vat_trn", label: "Tax / GST / VAT / TRN Certificate", hint: "GSTIN, EIN Letter, UK VAT, UAE TRN, ABN" },
  { value: "trade_license", label: "Municipal Trade License / Health Permit", hint: "BBMP/GHMC/BMC Trade License, DED/DMCC/DIFC Trade License" },
  { value: "factory_industrial_licence", label: "Factory / Pollution (PCB) / Fire NOC Licence", hint: "Factories Act licence, State PCB consent, Fire safety NOC" },
  { value: "drug_clinical_licence", label: "Clinical / Pharmacy / FSSAI Food Licence", hint: "FSSAI 14-digit licence, Drug Control Form 20/21, Clinical Establishment Reg" },
  { value: "quality_certification", label: "Quality / Safety Certificate", hint: "ISO 9001, FDA, CE, BIS/ISI, HALAL" },
  { value: "professional_council_id", label: "Professional Council / Practice License", hint: "ICAI, Bar Council, NMC/DCI/NPI, RIBA, AHPRA" },
  { value: "storefront_signboard_photo", label: "Storefront Signboard Photo (At Location)", hint: "Photo of your exterior signage at your pinned address" },
  { value: "commercial_premises_proof", label: "Commercial Premises Proof (Redacted)", hint: "Commercial lease or utility header (hide personal/bank IDs)" },
  { value: "export_chamber_membership", label: "Export IEC / Chamber of Commerce", hint: "DGFT IEC, Chamber membership, Authorized Dealer letter" },
  { value: "award_press_recognition", label: "Awards / Press / Client Recognition", hint: "Industry award certificate or press feature" },
  { value: "brochure_catalog_pdf", label: "Official Company Brochure / Catalog PDF", hint: "Company profile or B2B price-list PDF" },
  { value: "other_commercial_proof", label: "Other Commercial Proof", hint: "Any other genuine business proof document" },
];
