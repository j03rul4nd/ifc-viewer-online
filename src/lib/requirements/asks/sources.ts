// ─── Who publishes requirements ──────────────────────────────────────────────
// `file`: served by us because its licence lets us (public/rules/CREDITS.txt).
// `make`: rules written by us from the facts of a public document.
// Neither: a link to the page of its author. Many can be opened here once
// downloaded, but the file has to come from them. Checked on 25 Dec 2026.
// No logos, and never a word that sounds as if they approve us.

import type { IdsSpecification } from '../../ids/ids-types'
import type { Topic } from '../annex/mentions'
import { ASKS, askSpecs, type AskVersion } from './asks'
import { ABROAD } from './sources-abroad'

/** What a document asks for. The name of the project is not looked for in one: it is in too many of them. */
export type Asked = Topic | 'project'

export interface Source {
  id: string
  /** ISO country, or '' when it belongs to no country. */
  country: string
  publisher: string
  title: string
  url: string
  date: string
  licence: string
  file?: string
  make?: (v: AskVersion) => IdsSpecification[]
  /** The person has to be told that we changed the original, or that we wrote it. */
  note?: 'changed' | 'ours'
  /** What its author gives. */
  gives: 'IDS' | 'Excel' | 'PDF' | 'Word' | 'web'
  /** What it asks, read in the document itself: to search and to filter. */
  asks: readonly Asked[]
  /** How the groups of data that only it asks for are written: a model that has them was made for it. */
  marks?: RegExp
  /** Of trains or of roads; without it, of buildings or of anything. */
  work?: 'rail' | 'road'
  /** Of one real job, not a rule for all. */
  tender?: true
}

const ask = (id: string): (typeof ASKS)[number] => ASKS.find((a) => a.id === id)!
const set = (v: AskVersion, name: string, properties: string[]): IdsSpecification[] => askSpecs(ask('own'), v, { set: name, properties: properties.join(',') }, name)

const JUNTA: Array<[string, string[]]> = [
  ['01_JAND_IDENTIFICACION', ['01_01_JAND_PROYECTO', '01_02_JAND_GUID', '01_03_JAND_SCFclass_des_funcion', '01_04_JAND_SCFclass_cod_funcion', '01_05_JAND_DEN_MODELO_DISCIPLINA', '01_06_JAND_DES_MODELO_DISCIPLINA', '01_07_JAND_SUBDISCIPLINA']],
  ['02_JAND_CANTIDADES', ['02_01_JAND_UDMED', '02_03_JAND_LONGITUD', '02_03_JAND_ALTURA', '02_03_JAND_ANCHO', '02_04_JAND_AREA', '02_05_JAND_VOLUMEN']],
  ['03_JAND_PROYECTO', ['03_01_JAND_FASE', '03_02_JAND_PLANOS', '03_03_JAND_PPTP', '03_04_JAND_CAP_PRESUP', '03_05_JAND_SUBCAP_PRESUP']],
]

/** The names the cadastre reads: its own words in the official languages, or the short codes of its older format. */
const CADASTRE_ROOM = '([Vv]ivienda|VIVIENDA|[Tt]erra(za|ssa)|[Zz]agu[áa]n|[Pp]or(che|xo)|[Ss]oportal|[Ll]ocal|[Cc]omer(cio|ç)|[Aa]lmac[ée]n|[Mm]agatzem|[Tt]raster|[Pp]la(za|ça)|[Pp]raza|[Aa]parca|[Gg]ara(je|tge|xe)|[Pp]ar(king|quing)|[Pp]iscina|[Aa]cces|[Cc]om[úu]|[Zz]ona|[A-Z]{1,3}\\.).*'

export const SOURCES: readonly Source[] = [
  { id: 'es-mei', marks: /^bssp_pset_/i, country: 'ES', publisher: 'buildingSMART Spain', title: 'Control básico MEI', url: 'https://github.com/buildingSMARTSpain/ids-mei-edificacion', date: '2026-07-15', licence: 'CC BY 4.0', file: 'es-mei-basic.ids', note: 'changed', gives: 'IDS', asks: ['code', 'storeys', 'rooms', 'areas', 'outside', 'bearing', 'fire', 'heat', 'quantities', 'material'] },
  { id: 'es-junta', marks: /^\d\d_JAND_/i, country: 'ES', publisher: 'Junta de Andalucía', title: 'Requerimientos BIM (EIR) tipo', url: 'https://www.juntadeandalucia.es/sites/default/files/inline-files/2025/01/Requerimientos%20BIM%20%28EIR%29%2C%20tipos%20exigidos%20para%20pliegos%20de%20licitaci%C3%B3n%20de%20redacci%C3%B3n%20de%20proyectos%20%28anexo%201%20del%20PTP%29.pdf', date: '2025-01-14', licence: 'CC BY 3.0', note: 'ours', gives: 'PDF', asks: ['code', 'quantities', 'budget', 'own', 'position', 'size', 'clashes'], make: (v) => JUNTA.flatMap(([n, p]) => set(v, n, p)) },
  {
    id: 'es-catastro', country: 'ES', publisher: 'Dirección General del Catastro', title: 'Formato IFCC', url: 'https://www.catastro.hacienda.gob.es/es-ES/formatos_intercambio.html', date: '2026-10', licence: '', note: 'ours', gives: 'PDF', asks: ['storeys', 'rooms', 'areas', 'position'],
    make: (v) => [
      ...askSpecs(ask('storeys'), v, {}, 'IfcBuildingStorey'),
      { name: 'IfcSpace', ifcVersions: [v], cardinality: 'required', applicability: [{ kind: 'entity', name: { simpleValue: 'IFCSPACE' } }], requirements: [{ facet: { kind: 'attribute', name: { simpleValue: 'Name' }, value: { restriction: { base: 'xs:string', pattern: CADASTRE_ROOM } } }, cardinality: 'required' }] },
    ],
  },
  { id: 'uk-dfe-3', country: 'GB', publisher: 'Department for Education', title: 'Information Model Assurance, stage 3', url: 'https://github.com/DFE-EducationEstates/InformationModelAssurance', date: '2026-06-15', licence: 'CC BY 4.0', file: 'uk-dfe-stage-3.ids', gives: 'IDS', asks: ['code', 'storeys', 'rooms', 'areas', 'zones', 'quantities', 'project'] },
  { id: 'uk-dfe-4', marks: /^cobie_buildingcommon_uk$/i, country: 'GB', publisher: 'Department for Education', title: 'Information Model Assurance, stage 4', url: 'https://github.com/DFE-EducationEstates/InformationModelAssurance', date: '2026-06-15', licence: 'CC BY 4.0', file: 'uk-dfe-stage-4.ids', gives: 'IDS', asks: ['code', 'storeys', 'rooms', 'areas', 'zones', 'fire', 'quantities', 'systems', 'upkeep', 'project'] },
  { id: 'uk-dfe-5', country: 'GB', publisher: 'Department for Education', title: 'Information Model Assurance, stage 5', url: 'https://github.com/DFE-EducationEstates/InformationModelAssurance', date: '2026-06-15', licence: 'CC BY 4.0', file: 'uk-dfe-stage-5.ids', gives: 'IDS', asks: ['code', 'storeys', 'rooms', 'areas', 'zones', 'fire', 'quantities', 'systems', 'upkeep', 'project'] },
  { id: 'annex91', country: '', publisher: 'IEA EBC Annex 91', title: 'Building Performance Simulation', url: 'https://zenodo.org/records/17965944', date: '2025-12-17', licence: 'CC BY 4.0', file: 'iea-annex91-energy.ids', gives: 'IDS', asks: ['storeys', 'rooms', 'areas', 'zones', 'outside', 'heat', 'quantities', 'material', 'systems', 'project'] },

  { id: 'es-ets', work: 'rail', country: 'ES', publisher: 'Euskal Trenbide Sarea', title: 'Manual BIM', url: 'https://www.ets-rfv.euskadi.eus/ets-bim-metodologia/webets00-general/es/', date: '2026-12-10', licence: '', gives: 'Excel', asks: ['code', 'quantities', 'budget', 'own', 'certified', 'files', 'position', 'clashes', 'issues'] },
  { id: 'es-gva', marks: /^gva_/i, country: 'ES', publisher: 'Generalitat Valenciana', title: 'Requerimientos BIM', url: 'https://habitatge.gva.es/es/web/arquitectura/bim/requeriments-bim-gva', date: '2023-10', licence: '', gives: 'Excel', asks: ['code', 'quantities', 'budget', 'own', 'files', 'position', 'size', 'clashes', 'issues'] },
  { id: 'es-uv', marks: /^\d\d_uv_/i, country: 'ES', publisher: 'Universitat de València', title: 'Anexo BIM', url: 'https://www.uv.es/webstm/Anexo%20BIM.pdf', date: '2024-03-12', licence: '', gives: 'PDF', asks: ['quantities', 'budget', 'own', 'position', 'schema', 'clashes'] },
  { id: 'es-mep', country: 'ES', publisher: 'buildingSMART Spain', title: 'Modelado MEP en edificación', url: 'https://www.buildingsmart.es/recursos/modelado-mep-en-edificación/', date: '2026-04-07', licence: '', gives: 'Excel', asks: ['systems', 'quantities', 'upkeep'] },
  { id: 'br-anexo', country: 'BR', publisher: 'Ministério da Gestão e da Inovação', title: 'Anexo Nacional BIM', url: 'https://www.gov.br/obrasgov/pt-br/assuntos/bim-obras-publicas/anexo-nacional-bim', date: '2026-11-24', licence: '', gives: 'IDS', asks: ['code', 'storeys', 'rooms', 'outside', 'bearing', 'quantities', 'own', 'phase', 'files', 'position', 'schema', 'clashes', 'issues'] },
  { id: 'cl-minvu', country: 'CL', publisher: 'Ministerio de Vivienda y Urbanismo', title: 'Solicitud de Información BIM, DS49', url: 'https://www.minvu.gob.cl/wp-content/uploads/2023/07/minvu-bim-pro-ds49-sdi.pdf', date: '2023-07-19', licence: '', gives: 'PDF', asks: ['code', 'rooms', 'zones', 'fire', 'escape', 'quantities', 'own', 'upkeep', 'schema', 'issues'] },
  { id: 'it-demanio', country: 'IT', publisher: 'Agenzia del Demanio', title: 'BIMSM, Specifica Metodologica', url: 'https://www.agenziademanio.it', date: '2023-07-04', licence: '', gives: 'PDF', asks: ['fire', 'bearing', 'heat', 'material', 'systems', 'position', 'clashes'] },
  { id: 'no-simba', country: 'NO', publisher: 'Statsbygg', title: 'SIMBA 2.1.1', url: 'https://simba.statsbygg.no/kravene', date: '2024-08-28', licence: '', gives: 'IDS', asks: ['code', 'storeys', 'rooms', 'areas', 'zones', 'outside', 'bearing', 'fire', 'systems'] },
  { id: 'fi-rava', marks: /^fi_/i, country: 'FI', publisher: 'RAVA3.5 (KiraHub)', title: 'RAVA3.5', url: 'https://kirahub.org/rava3pro/', date: '2026-06-30', licence: '', gives: 'IDS', asks: ['storeys', 'rooms', 'areas', 'fire', 'quantities'] },
  { id: 'nl-basis', country: 'NL', publisher: 'digiGO', title: 'BIM basis ILS', url: 'https://www.digigo.nu/ilsen-en-richtlijnen/bim-basis-ils/', date: '2024', licence: '', gives: 'PDF', asks: ['code', 'storeys', 'rooms', 'zones', 'outside', 'bearing', 'fire', 'material', 'systems', 'files'] },
  { id: 'gb-eir', country: 'GB', publisher: 'Department for Education', title: 'Employer’s requirements, CF25/S25', url: 'https://www.gov.uk/government/publications/design-standards-employers-requirements', date: '2026-02-11', licence: '', gives: 'Excel', asks: ['code', 'rooms', 'fire', 'systems', 'upkeep', 'files', 'schema', 'clashes', 'issues'] },
  { id: 'at-regelwerk', country: 'AT', publisher: 'TU Wien', title: 'IDS for the OIB guidelines, Vienna', url: 'https://researchdata.tuwien.ac.at/records/qstrj-s5077', date: '2025-10-16', licence: '', gives: 'IDS', asks: ['rooms', 'areas', 'fire', 'escape'] },

  { id: 'de-fib-bund', country: 'DE', publisher: 'Bundesbau (FIB)', title: 'Muster-AIA', url: 'https://fib-bund.de/Inhalt/Themen/BIM_fuer_Bundesbauten/BIM_AH_Muster-AIA.pdf', date: '2023-06', licence: '', gives: 'PDF', asks: ['code', 'storeys', 'files', 'position', 'schema', 'clashes', 'issues'] },
  { id: 'de-hamburg', country: 'DE', publisher: 'BIM.Hamburg', title: 'AIA-Vorlage V002', url: 'https://bim.hamburg.de/resource/blob/612256/1dc5df28d2d7255656bcd60c2e678c1d/d-aia-v002-data.pdf', date: '2024', licence: '', gives: 'PDF', asks: ['storeys', 'bearing', 'quantities', 'files', 'position', 'schema', 'clashes', 'issues'] },
  { id: 'de-bim-portal', country: 'DE', publisher: 'BIM Deutschland', title: 'BIM-Portal', url: 'https://via.bund.de/bim/infrastruktur/landing', date: '2025-06-27', licence: '', gives: 'web', asks: ['own'] },
  { id: 'de-stuttgart', country: 'DE', publisher: 'Landeshauptstadt Stuttgart', title: 'Muster-AIA', url: 'https://www.stuttgart.de/leben/bauen/building-information-modeling/index.php.media/418565/LHS_Muster_AIA_STUTTGART-DE.docx', date: '', licence: '', gives: 'Word', asks: ['files', 'position', 'schema', 'clashes', 'issues'] },
  { id: 'de-blb-nrw', country: 'DE', publisher: 'BLB NRW', title: 'Auftraggeberinformationsanforderungen, Anlage 14d', url: 'https://www.blb.nrw.de/fileadmin/Home/Service/Service_fuer_Auftragnehmer/Standards_Erlasse_Regelungen/BIM/Anlage-14d_Auftraggeberinformationsanforderungen__3_.pdf', date: '2026-11', licence: '', gives: 'PDF', asks: ['position', 'issues'] },
  { id: 'at-ch-bim-regelwerk', country: 'AT', publisher: 'buildingSMART Austria · Bauen digital Schweiz', title: 'BIM-Regelwerk AIA/BAP', url: 'http://www.buildingsmart.co.at/wp-content/uploads/2020/12/BIM-Regelwerk-AIABAP-2020.08.20-V1.0322305843009224465678.pdf', date: '2020-08-20', licence: '', gives: 'PDF', asks: ['rooms', 'outside', 'bearing', 'fire', 'heat', 'own', 'files', 'position', 'schema', 'clashes', 'issues'] },
  { id: 'ch-kbob', country: 'CH', publisher: 'KBOB', title: 'BIM Hochbau, EIR', url: 'https://www.kbob.admin.ch/dam/de/sd-web/O-FZjskdBMWH/20230402_KBOB-Anwendung_BIM_Hochbau_Einzelplaner_EIR_Publikation_DE.docx', date: '2023-04-02', licence: '', gives: 'Word', asks: ['code', 'bearing', 'quantities', 'files', 'position', 'schema', 'clashes', 'issues'] },
  { id: 'ch-zh-kanton', work: 'road', country: 'CH', publisher: 'Kanton Zürich, Tiefbauamt', title: 'Informationsanforderungen (EIR)', url: 'https://www.zh.ch/content/dam/zhweb/bilder-dokumente/themen/planen-bauen/tiefbau/strassenanlagen/bim-im-tiefbau/dokumente/eir/informationsanforderungen.pdf', date: '2024-02-12', licence: '', gives: 'PDF', asks: ['quantities', 'files', 'position', 'schema', 'clashes', 'issues'] },
  { id: 'france-aura', country: 'FR', publisher: 'Région Auvergne-Rhône-Alpes', title: 'Charte BIM 2.0', url: 'https://www.cerema.fr/system/files/documents/2019/09/01_charte_bim_aura_2.0.pdf', date: '2019-09-05', licence: '', gives: 'PDF', asks: ['own', 'files', 'position', 'schema', 'clashes'] },
  { id: 'palermo-italia-2026', country: 'IT', publisher: 'Comune di Palermo', title: 'Capitolato informativo', url: 'https://www.comune.palermo.it/wp-content/uploads/2026/08/3fdcd219-35f3-4160-a0d0-45d4e459fea9.pdf', date: '2026-08-05', licence: '', gives: 'PDF', asks: ['code', 'quantities', 'files', 'position', 'size', 'schema', 'clashes'], tender: true },
  { id: 'nl-ils-oe', country: 'NL', publisher: 'digiGO', title: 'ILS Ontwerp & Engineering', url: 'https://www.digigo.nu/wp-content/uploads/2023/11/ILS_Ontwerp__Engineering_v1_0_Basisbestand.zip', date: '2023', licence: '', gives: 'Excel', asks: ['code', 'storeys', 'rooms', 'outside', 'bearing', 'fire', 'material', 'systems'] },
  { id: 'nl-ils-ruimten', country: 'NL', publisher: 'digiGO', title: 'ILS voor ruimten in de Omgevingswet', url: 'https://www.digigo.nu/wp-content/uploads/2025/05/250321_ILS_voor_ruimten_in_de_omgevingswet_DEF.pdf', date: '2025-03-21', licence: '', gives: 'PDF', asks: ['code', 'storeys', 'rooms', 'areas', 'zones', 'outside', 'bearing', 'fire', 'files', 'position', 'schema'] },
  { id: 'nl-minigim', country: 'NL', publisher: 'Minimum Information Models', title: 'miniGIM', url: 'https://raw.githubusercontent.com/minimum-information-models/miniGIM/main/ILS-IDS/miniGIM_IDS.ids', date: '2026-07-10', licence: '', gives: 'IDS', asks: ['areas', 'zones'] },
  { id: 'nl-bcf-kaart', country: 'NL', publisher: 'digiGO', title: 'BCF-kaart', url: 'https://www.digigo.nu/wp-content/uploads/2023/11/BCF-kaart_infographicA4.pdf', date: '2021-05-18', licence: '', gives: 'PDF', asks: ['issues'] },
  { id: 'tender-nl-umcg', country: 'NL', publisher: 'UMCG, Groningen', title: 'BIM-protocol v3.2', url: 'https://www.tenderned.nl/papi/tenderned-rs-tns/v2/publicaties/409959/documenten/13644232/content', date: '2025-07', licence: '', gives: 'PDF', asks: ['code', 'storeys', 'rooms', 'zones', 'outside', 'bearing', 'fire', 'quantities', 'material', 'systems', 'files', 'position', 'size', 'clashes', 'issues'], tender: true },
  { id: 'tender-nl-erasmusmc', country: 'NL', publisher: 'Erasmus MC, Rotterdam', title: 'BIM-uitvoeringsplan SPOT', url: 'https://www.tenderned.nl/papi/tenderned-rs-tns/v2/publicaties/416461/documenten/14108939/content', date: '2025-08-01', licence: '', gives: 'PDF', asks: ['files', 'position', 'schema', 'clashes', 'issues'], tender: true },
  { id: 'tender-nl-oirschot', country: 'NL', publisher: 'Rijksvastgoedbedrijf (Defensie)', title: 'BIM- en CAD-protocol', url: 'https://www.tenderned.nl/papi/tenderned-rs-tns/v2/publicaties/311519/documenten/8545108/content', date: '2022-11-24', licence: '', gives: 'PDF', asks: ['quantities', 'clashes'], tender: true },
  { id: 'no-bergen', country: 'NO', publisher: 'Bergen kommune', title: 'BIM Kravspesifikasjon', url: 'https://bergen.kommune.no/api/rest/filer/V39198319', date: '2024-06-17', licence: '', gives: 'PDF', asks: ['code', 'rooms', 'files', 'schema', 'clashes', 'issues'] },
  { id: 'no-trondheim', country: 'NO', publisher: 'Trondheim eiendom', title: 'BIM-manual KS00003', url: 'https://trondheim.kommune.no/globalassets/10-bilder-og-filer/10-byutvikling/trondheim-eiendom/filer-og-dokumenter/ks-00003-bim.pdf', date: '2019', licence: '', gives: 'PDF', asks: ['code', 'rooms', 'zones', 'outside', 'fire', 'escape', 'systems', 'files', 'position', 'clashes', 'issues'] },
  { id: 'no-banenor', work: 'rail', country: 'NO', publisher: 'Bane NOR', title: 'Generelle krav til BIM', url: 'https://www.banenor.no/contentassets/1f0157c9fe3b409b9778a57eaae3125f/generelle-krav-til-bim.pdf', date: '2025-12-18', licence: '', gives: 'PDF', asks: ['storeys', 'files', 'schema', 'issues'] },
  { id: 'dk-dtu', country: 'DK', publisher: 'DTU Campus Service', title: 'IKT-krav', url: 'https://dtu.dk/-/media/54c493680a51417e8b20554009ba89be.pdf', date: '2025-09-08', licence: '', gives: 'PDF', asks: ['rooms', 'zones', 'systems', 'files', 'position', 'clashes'] },
  { id: 'dk-au', country: 'DK', publisher: 'Aarhus Universitet', title: 'AU-standard for IKT-specifikationer', url: 'https://medarbejdere.au.dk/fileadmin/www.medarbejdere.au.dk/Institutter/AU_oekonomi/Bygningsportalen/IKT/AU_standard_for_IKT-specifikationer.pdf', date: '2021-04-06', licence: '', gives: 'PDF', asks: ['code', 'storeys', 'rooms', 'areas', 'fire', 'escape', 'own', 'files', 'position', 'schema', 'clashes'] },
  { id: 'dk-aarhus', country: 'DK', publisher: 'Aarhus Kommune', title: 'IKT-specifikation', url: 'https://aarhus.dk/media/0gkk2fnu/ikt_specifikation_paradigme_firmaspecifik-aarhus-kommune-r3.pdf?format=noformat', date: '2024-09', licence: '', gives: 'PDF', asks: ['files', 'position', 'clashes'] },
  { id: 'fi-kuntaliitto', country: 'FI', publisher: 'Kuntaliitto', title: 'Tietomalliohje 2353', url: 'https://www.kuntaliitto.fi/', date: '2025-12', licence: '', gives: 'PDF', asks: ['position', 'schema'] },
  { id: 'ie-tii', work: 'road', country: 'IE', publisher: 'Transport Infrastructure Ireland', title: 'BIM for Infrastructure, GE-BIM-00101', url: 'https://cdn.tii.ie/publications/GE-BIM-00101-01.pdf', date: '2026-06', licence: '', gives: 'PDF', asks: ['code', 'quantities', 'files', 'position', 'clashes', 'issues'] },
  { id: 'us-ohio', country: 'US', publisher: 'Ohio Facilities Construction Commission', title: 'State of Ohio BIM Standards', url: 'https://dam.assets.ohio.gov/image/upload/ofcc.ohio.gov/BIM/OHBIM_Standards.pdf', date: '2026-09-30', licence: '', gives: 'PDF', asks: ['code', 'areas', 'quantities', 'phase', 'upkeep', 'files', 'position', 'schema', 'clashes'] },
  { id: 'us-uga', country: 'US', publisher: 'University of Georgia', title: 'BIM Requirements 00 00 10', url: 'https://architects.uga.edu/sites/default/files/pdf/standards/00%2000%2010%20-%20BIM%20Requirements.pdf', date: '2024-07-30', licence: '', gives: 'PDF', asks: ['code', 'areas', 'bearing', 'quantities', 'upkeep', 'files', 'position', 'clashes'] },
  { id: 'us-dc-dgs', country: 'US', publisher: 'District of Columbia, DGS', title: 'BIM Requirements', url: 'https://dgs.dc.gov/sites/default/files/dc/sites/dgs/publication/attachments/Attachment%20R%20-%20BIM%20Requirements.pdf', date: '2019-05-29', licence: '', gives: 'PDF', asks: ['code', 'upkeep', 'clashes'] },
  { id: 'nz-bim-handbook', country: 'NZ', publisher: 'BIMinNZ', title: 'NZ BIM Handbook, Appendix A', url: 'https://www.biminnz.co.nz/s/BIM-Handbook_APPENDIX_Av3-rw35.pdf', date: '2023-11', licence: '', gives: 'PDF', asks: ['code', 'material', 'files', 'position', 'clashes'] },
  { id: 'hk-devb', country: 'HK', publisher: 'Development Bureau', title: 'BIM Harmonisation Guidelines', url: 'https://www.devb.gov.hk/filemanager/en/content_1287/DEVB%20BIM%20Harmonisation%20Guidelines%20for%20WDs%20(v3_0).pdf', date: '2025-12', licence: '', gives: 'PDF', asks: ['code', 'quantities', 'upkeep', 'files', 'position', 'clashes'] },
  { id: 'sg-ifc-sg', country: 'SG', publisher: 'BCA · CORENET X', title: 'IFC+SG Industry Mapping', url: 'https://info.corenet.gov.sg/docs/default-source/requirements/industry-mapping-09-2026.xlsx?Status=Master&sfvrsn=b9b7c40f_2', date: '2026-09-28', licence: '', gives: 'Excel', asks: ['own', 'rooms', 'areas', 'fire', 'escape'] },
  { id: 'bssp-mei', country: 'ES', publisher: 'buildingSMART Spain', title: 'Manual de Entrega de IFC, edificación', url: 'https://www.buildingsmart.es/bim/openbim/ids/', date: '2026-11', licence: '', gives: 'PDF', asks: ['storeys', 'rooms', 'zones', 'outside', 'bearing', 'fire', 'material', 'systems'] },
  { id: 'bssp-nomenclatura', country: 'ES', publisher: 'buildingSMART Spain', title: 'Manual de Nomenclatura de Documentos', url: 'https://www.buildingsmart.es/recursos/nomenclatura-documentos-bim/', date: '2023-05', licence: '', gives: 'PDF', asks: ['files'] },
  { id: 'infraestructures-cat', country: 'ES', publisher: 'Infraestructures.cat', title: 'Manual BIM i GuBIMClass', url: 'https://infraestructures.gencat.cat/?page=bim', date: '2018', licence: '', gives: 'PDF', asks: ['code', 'storeys', 'rooms', 'areas', 'fire', 'quantities', 'material', 'own', 'position', 'size', 'schema'] },
  { id: 'ejgv-euskadi', country: 'ES', publisher: 'Gobierno Vasco', title: 'Guía BIM, vivienda pública', url: 'https://www.euskadi.eus/contenidos/informacion/vis_proyectos_bim/es_def/adjuntos/EJGV_GuiaBIM_v05_Plantilla_Revit.pdf', date: '2023-12-18', licence: '', gives: 'PDF', asks: ['code', 'quantities', 'files', 'position', 'schema', 'clashes', 'issues'] },
  { id: 'junta-sevilla-justicia-2024', country: 'ES', publisher: 'Junta de Andalucía', title: 'Ciudad de la Justicia de Sevilla', url: 'https://www.juntadeandalucia.es/haciendayadministracionpublica/apl/pdc_sirec_documentacion/rest/descargar/documento/233543', date: '2024-05-17', licence: '', gives: 'PDF', asks: ['code', 'rooms', 'escape', 'budget', 'own', 'certified', 'files', 'position', 'size', 'clashes'], tender: true },
  { id: 'sas-malaga-hospital-2025', country: 'ES', publisher: 'Servicio Andaluz de Salud', title: 'Nuevo hospital de Málaga', url: 'https://www.juntadeandalucia.es/haciendayadministracionpublica/apl/pdc_sirec_documentacion/rest/descargar/documento/300022', date: '2025', licence: '', gives: 'PDF', asks: ['code', 'quantities', 'budget', 'own', 'upkeep', 'certified', 'files', 'position', 'clashes', 'issues'], tender: true },
  { id: 'junta-metro-sevilla-2023', work: 'rail', country: 'ES', publisher: 'Junta de Andalucía', title: 'Metro de Sevilla, línea 3', url: 'https://www.juntadeandalucia.es/haciendayadministracionpublica/apl/pdc_sirec_documentacion/rest/descargar/documento/132644', date: '2023-03-27', licence: '', gives: 'PDF', asks: ['code', 'quantities', 'budget', 'own', 'upkeep', 'files', 'position', 'clashes', 'issues'], tender: true },
  { id: 'madrid-ventas-2025', country: 'ES', publisher: 'Comunidad de Madrid', title: 'Plaza de Toros de Las Ventas, anejo 5', url: 'https://contratos-publicos.comunidad.madrid/medias/pptanejo5modelobimpdf/download', date: '2025-03-28', licence: '', gives: 'PDF', asks: ['size', 'schema', 'clashes'], tender: true },
  { id: 'cascais-portugal-2019', country: 'PT', publisher: 'Câmara Municipal de Cascais', title: 'Projeto de escola, caderno de encargos', url: 'https://www.cascais.pt/sites/default/files/anexos/gerais/new/ce-caderno-encargos-1.pdf', date: '2019-08-28', licence: '', gives: 'PDF', asks: ['code', 'position'], tender: true },
  { id: 'rs-brasil', country: 'BR', publisher: 'Governo do Rio Grande do Sul', title: 'Caderno BIM r06', url: 'https://planejamento.rs.gov.br/upload/arquivos/202607/28105928-rs-01-bimgovrs-caderno-bim-r06.pdf', date: '2026-07-28', licence: '', gives: 'PDF', asks: ['code', 'quantities', 'upkeep', 'position', 'schema', 'clashes', 'issues'] },
  { id: 'sudecap-bh', country: 'BR', publisher: 'SUDECAP, Belo Horizonte', title: 'Caderno BIM', url: 'https://prefeitura.pbh.gov.br/sites/default/files/estrutura-de-governo/obras-e-infraestrutura/caderno-bim_26-09-30.pdf', date: '2026-09-30', licence: '', gives: 'PDF', asks: ['code', 'quantities', 'material', 'own', 'position', 'schema', 'clashes', 'issues'] },
  { id: 'dnit-brasil', work: 'road', country: 'BR', publisher: 'DNIT', title: 'Caderno de Requisitos Técnicos BIM', url: 'https://www.gov.br/dnit/pt-br/assuntos/planejamento-e-pesquisa/bim-no-dnit/menu-de-categorias/bim-no-dnit/contratacoes-bim/CadernodeRequisitosTcnicosBIMCRTBIMVerso20242.0.pdf', date: '2024', licence: '', gives: 'PDF', asks: ['code', 'quantities', 'phase', 'upkeep', 'position', 'clashes', 'issues'] },
  { id: 'pf-brasil-2026', country: 'BR', publisher: 'Polícia Federal', title: 'Anexo IX, regras BIM', url: 'https://www.gov.br/pf/pt-br/assuntos/licitacoes/2026/roraima/credenciamento/dispensa-eletronica-90003-2026-65-2026/12-anexo-ix-diretrizes-basicas-para-projetos-em-bim.pdf', date: '2026', licence: '', gives: 'PDF', asks: ['code', 'rooms', 'quantities', 'position', 'clashes', 'issues'], tender: true },
  { id: 'costarica-cfia', country: 'CR', publisher: 'CFIA', title: 'Estándar BIM', url: 'https://cfia.or.cr/site/wp-content/uploads/2025/pdf/bim/anexos/estandar-bim.pdf', date: '2025-11-27', licence: '', gives: 'PDF', asks: ['quantities', 'upkeep', 'files', 'position', 'clashes', 'issues'] },
  { id: 'ani-colombia', work: 'road', country: 'CO', publisher: 'Agencia Nacional de Infraestructura', title: 'Apéndice Técnico 1, anexo BIM', url: 'https://www.ani.gov.co/sites/default/files/213.-apendice-tecnico-1-anexo2-bim-cm.pdf', date: '2023', licence: '', gives: 'PDF', asks: ['code', 'storeys', 'quantities', 'material', 'files', 'position', 'schema', 'clashes'], tender: true },
  ...ABROAD,
]
/** Ready to use here. */
export const ready = (s: Source): boolean => !!s.file || !!s.make
