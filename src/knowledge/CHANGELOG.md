# Knowledge packs changelog

## 2026.12.0 verification pass 1 (2026-12-09)
- Verified sources: tekla-support (now Tekla 2025 "Export in IFC format", help.trimble.com, modified 2026-05-19), nibs-nbims (NBIMS-US V4 page), new nibs-nbims-v3-omniclass (V3 section 2.4), ifc5-dev, bim-deutschland (URL checked only).
- Verified: US OmniClass classification (NBIMS-US V3 2.4 reference standard; V4 does not list it), Tekla assembly-double-count (IFC4 export always contains the full assembly).
- Contradicted, left unverified (advice text needs rewording in all locales): Tekla bolts-no-geometry (Tekla 2025 docs: bolts exported as B-rep; only dropped when the part IFC entity is None); Tekla tekla-psets-not-qto (IFC4 quantity definitions are hardcoded; IFC2x3 base quantities only when the Base quantities option is ticked).
- Dead URLs: ukbimframework.org/standards-guidance, buildingsmart.fi COBIM 2012 and YTV pages, Civil 3D 2026 IFC export help page (all 404). UK, Nordic COBIM and Civil 3D items stay unverified.
- Corrected Tekla bolts-no-geometry and tekla-psets-not-qto advice (en, es) per Tekla 2025 docs; now verified.
- No multipliers changed.
## 2026.12.0 (2026-12-09)
- Initial packs from research T-460 (second verification pass): 14 project types, 7 national packs (ES, UK, NL, SG, DE, NORDIC, US), 5 tool packs (Revit, Archicad, Tekla, Allplan, Civil 3D), K01-K30 catalogue.
- Corrected facts: ES phased plan (Orden PCM/818/2023), SG CORENET X thresholds and dates (URA dc25-07, dc26-08), SIMBA uses mvdXML, K25 bSI rules BRP001/TAS001 disabled in gherkin v1.0.6.
- Unverified items are stored with verified:false: info-level only, multipliers <= 1.
- Next review: January 2027 (after vendor releases); the validator fails after 18 months.
