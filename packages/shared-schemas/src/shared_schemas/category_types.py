"""Core category types and Pillar definitions for Chanikya's worldwide taxonomy."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class Pillar:
    id: str
    name: str
    description: str


@dataclass(frozen=True)
class Category:
    id: str
    name: str
    sector: str
    aliases: dict[str, tuple[str, ...]]
    naics: tuple[str, ...] = ()
    sic_uk: tuple[str, ...] = ()
    anzsic: tuple[str, ...] = ()
    nic_in: tuple[str, ...] = ()
    uae_activity: tuple[str, ...] = ()


PILLARS: tuple[Pillar, ...] = (
    Pillar("food", "Food & Hospitality", "Restaurants, cafés, cloud kitchens, catering, bakeries"),
    Pillar("health", "Health & Medical", "Clinics, dentists, diagnostics, pharmacies, specialists"),
    Pillar("retail", "Retail & Local Trade", "Grocery, hardware, electronics, apparel, pharmacies"),
    Pillar("home-services", "Home & Trade Services", "Electricians, plumbers, HVAC, carpentry, pest control"),
    Pillar("automotive", "Automotive & Mobility", "Garages, tyre shops, EV charging, rentals, fleet"),
    Pillar("manufacturing", "Manufacturing & Industrial", "CNC, packaging, textiles, plastics, fabrication, printing"),
    Pillar("logistics", "Logistics, Trade & Supply", "Freight forwarders, customs, warehousing, exporters, wholesalers"),
    Pillar("real-estate", "Real Estate & Construction", "Builders, civil contractors, property agents, interior fitout"),
    Pillar("finance", "Finance, Tax & Insurance", "Chartered accountants, CPAs, auditors, wealth & insurance"),
    Pillar("professional", "Legal, Consulting & Compliance", "Lawyers, notaries, ISO/compliance, HR, translation"),
    Pillar("it", "Software, IT & Engineering", "Software studios, cloud, cybersecurity, ERP, hardware repair"),
    Pillar("creative", "Creative, Media & Design", "Brand studios, industrial photography, video, marketing"),
    Pillar("education", "Education, Training & Study", "Tutors, vocational institutes, test prep, EdTech, libraries"),
    Pillar("personal-care", "Personal Care & Wellness", "Salons, gyms, yoga, physiotherapy, dry cleaning"),
    Pillar("civic", "Civic, Energy & Sustainability", "Solar installers, testing labs, recycling, utilities, NGOs"),
)
