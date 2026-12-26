// Build localized fix-category cover images (1200×630) for IFC fix guide pages.
//
// One card per category × language: the category name, what the guides fix and
// the real problem, as a crop of an explainer figure made from our own models
// (scripts/blog/explainer-figures.mjs) or, where no figure shows it, a plain
// drawing in IFC terms. Look, fonts and logo: brand.mjs.
//
// Output: public/fix/covers/<lang>/<category>.png
//
// Usage:
//   node scripts/og/build-fix-covers.mjs                     # all 10 langs × 8 cats
//   node scripts/og/build-fix-covers.mjs --lang en es de fr  # specific languages
//   node scripts/og/build-fix-covers.mjs --cat schema mep    # specific categories

import { chromium } from 'playwright-core'
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs'
import { CHROME, SITE_LABEL, dataUri, esc, logo, pageHtml, renderCard, words } from './brand.mjs'

const log = (...a) => console.log('[fix-covers]', ...a)

// ── Languages ─────────────────────────────────────────────────────────────────
const ALL_LANGS = ['en', 'es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th']
const ALL_CATS  = ['schema', 'spatial', 'quality', 'classification', 'lod', 'iso19650', 'mep', 'clash']

// ── Pictures ──────────────────────────────────────────────────────────────────
const figure = (name, lang) => `public/blog/images/${name}${lang === 'en' ? '' : `-${lang}`}.jpg`

/** Part of a 1600×900 figure, `w` px of it across the picture column, without the figure's own headline.
 *  `fade` is how far the left and bottom edges take to melt into the backdrop. */
const PIC_W = 660
function crop(file, { x, y, w, h, right = 0, fade = [70, 80] }) {
  const k = PIC_W / w
  return `<div class="crop" style="--l:${fade[0]}px;--b:${fade[1]}px;margin-right:${right * 2}px;height:${h * k}px;background-image:url(${dataUri(file)});background-size:${1600 * k}px ${900 * k}px;background-position:${-x * k}px ${-y * k}px"></div>`
}

const STOREY = {
  en: (n) => `Storey ${n}`, es: (n) => `Planta ${n}`, de: (n) => `Geschoss ${n}`, fr: (n) => `Étage ${n}`, it: (n) => `Piano ${n}`,
  pt: (n) => `Pavimento ${n}`, ca: (n) => `Planta ${n}`, ja: (n) => `${+n} 階`, zh: (n) => `楼层 ${n}`, th: (n) => `ชั้น ${n}`,
}

const PICTURES = {
  // A storey cut off from the building: IfcRelAggregates is broken. Same labels in every language.
  schema: () => crop(figure('ifc-structural-error-storey', 'en'), { x: 142, y: 0, w: 930, h: 888, right: 14 }),
  // 36 desks listed under the wrong storey.
  // The storey labels are drawn over the figure's own, which touch its headline in Portuguese.
  spatial: (lang) => {
    const right = 30, k = PIC_W / 890, top = (630 - 888 * k) / 2
    return crop(figure('ifc-desks-in-wrong-storey', lang), { x: 186, y: 0, w: 890, h: 888, right }) +
      [['03', 876, 350], ['02', 875, 505], ['01', 874, 647], ['00', 873, 778]].map(([n, x, y]) =>
        `<span class="pill storey" data-label style="left:${(x - 186) * k - right - 1}px;top:${y * k + top}px">${STOREY[lang](n)}</span>`).join('')
  },
  // 65 walls that share one name. Same labels in every language; the credit is the licence's.
  quality: () => crop(figure('ifc-walls-same-name', 'es'), { x: 440, y: 30, w: 1160, h: 835, fade: [24, 20] }) +
    '<div class="credit" data-label>IFC: Fischer et al., TU Wien (CC BY 4.0)</div>',
  // A wall without the property the requirement asks for.
  lod: (lang) => crop(figure('ifc-wall-property-set-fire-rating-missing', lang), { x: 870, y: 40, w: 720, h: 600 }),
  // One hard clash, one clearance. The pill repeats the figure's own label, which is too long for the crop: this starts at the red column.
  clash: (lang) => crop(figure('hard-clash-or-clearance', lang), { x: 930, y: 235, w: 660, h: 600, right: -14, fade: [3, 80] }) +
    '<span class="pill red" data-label style="left:10px;top:478px">350 mm</span>',
  // The chain from an element to its class, with the link missing.
  classification: () => `<svg width="560" height="440" viewBox="0 0 560 440">
    ${box(0, 'IfcWall')}${arrow(110)}
    ${box(160, 'IfcRelAssociatesClassification', true)}${arrow(270)}
    ${box(320, 'Uniclass 2015 · Ss_25_10_30')}</svg>`,
  // A file name nobody can file, and the same file named by fields.
  iso19650: () => `<div class="names">
    <div class="mono bad" data-label>model_final_v3.ifc</div>
    <div class="mono fields" data-label>${['TWR', 'ARQ', 'Z1', '03', 'M3', 'A', '0001'].map((f) => `<span>${f}</span>`).join('<i>-</i>')}<i>.ifc</i></div></div>`,
  // A duct run with one segment outside every system.
  mep: () => `<svg width="600" height="440" viewBox="0 0 600 440">
    <g fill="#8DB9B6" stroke="#00696A" stroke-width="3">
      <path d="M20 90h330v64H20z"/><path d="M350 82h18v80h-18z"/><path d="M368 90h120q72 0 72 72v40h-64v-22q0-26-26-26H368z"/>
      <path d="M488 202h80v18h-80z"/><path d="M496 220h64v190h-64z"/></g>
    <path d="M40 300h330v64H40z" fill="#E9B4AC" stroke="#AF2B25" stroke-width="3" stroke-dasharray="12 8"/>
    <g font-family="Geist Mono" font-weight="500" font-size="27">
      <text x="40" y="66" fill="#00696A">IfcSystem</text>
      <text x="62" y="341" fill="#8E1F1A">IfcDuctSegment</text>
      <text x="40" y="276" fill="#AF2B25">IfcSystem: ?</text></g></svg>`,
}
const box = (y, text, missing) => `<g><rect x="2" y="${y + 2}" width="556" height="106" rx="12" fill="${missing ? 'none' : '#fff'}"
    stroke="${missing ? '#AF2B25' : '#00696A'}" stroke-width="3"${missing ? ' stroke-dasharray="12 8"' : ''}/>
  <text x="280" y="${y + 65}" text-anchor="middle" font-family="Geist Mono" font-weight="500" font-size="27" fill="${missing ? '#AF2B25' : '#1C1B16'}">${text}</text></g>`
const arrow = (y) => `<path d="M280 ${y + 4}v36m-9-10 9 10 9-10" fill="none" stroke="#4E4D48" stroke-width="3"/>`

// ── Translations ───────────────────────────────────────────────────────────────

// "IFC FIX GUIDE" badge
const BADGE = {
  en: 'IFC FIX GUIDE',
  es: 'GUÍA DE CORRECCIÓN IFC',
  de: 'IFC-KORREKTURANLEITUNG',
  fr: 'GUIDE DE CORRECTION IFC',
  pt: 'GUIA DE CORREÇÃO IFC',
  it: 'GUIDA DI CORREZIONE IFC',
  ca: 'GUIA DE CORRECCIÓ IFC',
  zh: 'IFC 修复指南',
  ja: 'IFC 修正ガイド',
  th: 'คู่มือแก้ไข IFC',
}

// Category descriptions per lang (2 lines)
const DESCS = {
  schema: {
    en: ['Fix GUID, structural, and IFC schema compliance errors', 'that break downstream tools and CDE delivery.'],
    es: ['Corrige errores de GUID, estructurales y de conformidad', 'de esquema IFC que rompen entregas al ECD.'],
    de: ['GUID-, Struktur- und IFC-Schema-Fehler beheben,', 'die nachgelagerte Tools und die CDE-Lieferung beschädigen.'],
    fr: ['Corrigez les erreurs de GUID, structurelles et de conformité', 'IFC qui brisent les livraisons à la GED.'],
    pt: ['Corrija erros de GUID, estruturais e de conformidade', 'do esquema IFC que quebram entregas ao ECD.'],
    it: ['Correggere errori di GUID, strutturali e di conformità', 'allo schema IFC che compromettono la consegna.'],
    ca: ['Corregiu errors de GUID, estructurals i de conformitat', "d'esquema IFC que trenquen els lliuraments."],
    zh: ['修复 GUID、结构和 IFC 架构合规错误，', '确保模型可正确交付和下游工具使用。'],
    ja: ['GUID・構造・IFCスキーマ適合エラーを修正し', 'CDEへの納品とダウンストリームツールを保護します。'],
    th: ['แก้ไขข้อผิดพลาด GUID โครงสร้าง และ IFC Schema', 'เพื่อให้ส่งมอบงานและใช้เครื่องมือต่อได้ถูกต้อง'],
  },
  spatial: {
    en: ['Repair orphan elements, wrong containers, and broken', 'spatial hierarchies (Project → Site → Building → Storey).'],
    es: ['Repara elementos huérfanos, contenedores incorrectos', 'y jerarquías espaciales rotas (Proyecto → Edificio → Planta).'],
    de: ['Verwaiste Elemente, falsche Container und defekte', 'räumliche Hierarchien reparieren.'],
    fr: ['Réparez les éléments orphelins, les conteneurs incorrects', 'et les hiérarchies spatiales brisées.'],
    pt: ['Repare elementos órfãos, contêineres incorretos e', 'hierarquias espaciais quebradas.'],
    it: ['Riparare elementi orfani, contenitori errati e', 'gerarchie spaziali interrotte.'],
    ca: ['Repareu elements orfes, contenidors incorrectes', 'i jerarquies espacials trencades.'],
    zh: ['修复孤立元素、错误容器和空间层级问题', '（项目→场地→建筑→楼层）。'],
    ja: ['孤立要素・誤ったコンテナ・空間階層の不具合を修正', '（プロジェクト→敷地→建物→フロア）。'],
    th: ['แก้ไของค์ประกอบกำพร้า คอนเทนเนอร์ผิดพลาด', 'และลำดับชั้นพื้นที่ที่เสียหาย'],
  },
  quality: {
    en: ['Fix empty names, missing property sets, and proxy overuse', 'that reduce model usefulness for coordination and FM.'],
    es: ['Corrige nombres vacíos, property sets faltantes', 'y exceso de proxies que reducen la utilidad del modelo.'],
    de: ['Leere Namen, fehlende Property-Sets und Proxy-Übernutzung', 'beheben, die die Modellqualität verringern.'],
    fr: ['Corrigez les noms vides, property sets manquants', 'et la sur-utilisation de proxies.'],
    pt: ['Corrija nomes vazios, property sets ausentes', 'e excesso de proxies.'],
    it: ['Correggere nomi vuoti, property set mancanti', 'e sovrautilizzo di proxy.'],
    ca: ['Corregiu noms buits, property sets mancants', 'i excés de proxies.'],
    zh: ['修复空名称、缺失属性集和代理滥用，', '提升模型在协调和设施管理中的可用性。'],
    ja: ['空の名称・欠損プロパティセット・プロキシ多用を修正し', 'モデルの調整・FM活用度を高めます。'],
    th: ['แก้ไขชื่อว่าง ชุดคุณสมบัติที่หายไป', 'และการใช้ proxy มากเกินไป'],
  },
  classification: {
    en: ['Add or repair IfcRelAssociatesClassification and ensure', 'elements are mapped to the agreed classification system.'],
    es: ['Añade o repara IfcRelAssociatesClassification para que', 'los elementos queden mapeados al sistema acordado.'],
    de: ['IfcRelAssociatesClassification hinzufügen oder reparieren', 'und Elemente dem Klassifikationssystem zuordnen.'],
    fr: ['Ajoutez ou réparez IfcRelAssociatesClassification pour', 'mapper les éléments au système de classification.'],
    pt: ['Adicione ou repare IfcRelAssociatesClassification', 'e mapeie elementos ao sistema de classificação.'],
    it: ['Aggiungere o riparare IfcRelAssociatesClassification', 'e mappare gli elementi al sistema di classificazione.'],
    ca: ['Afegiu o repareu IfcRelAssociatesClassification', 'i mapeu els elements al sistema de classificació.'],
    zh: ['添加或修复 IfcRelAssociatesClassification，', '确保元素正确映射到约定的分类系统。'],
    ja: ['IfcRelAssociatesClassificationを追加・修正し', '要素を合意された分類システムにマッピングします。'],
    th: ['เพิ่มหรือซ่อมแซม IfcRelAssociatesClassification', 'เพื่อให้องค์ประกอบถูกจัดประเภทอย่างถูกต้อง'],
  },
  lod: {
    en: ['Verify element geometry and information meet the', 'Level of Detail and Level of Information requirements.'],
    es: ['Verifica que la geometría e información de los elementos', 'cumplen los requisitos de Nivel de Detalle (LOD/LOIN).'],
    de: ['Prüfen, ob Geometrie und Information der Elemente', 'den LOD- und LOIN-Anforderungen entsprechen.'],
    fr: ['Vérifiez que la géométrie et les informations', 'respectent les exigences LOD et LOIN.'],
    pt: ['Verifique se a geometria e informações dos elementos', 'atendem aos requisitos LOD/LOIN.'],
    it: ['Verificare che la geometria e le informazioni', 'rispettino i requisiti LOD/LOIN.'],
    ca: ['Verifiqueu que la geometria i la informació', 'compleixen els requisits LOD/LOIN.'],
    zh: ['验证元素几何和信息满足', '详细程度（LOD）和信息程度（LOIN）要求。'],
    ja: ['要素の形状と情報がLOD・LOIN要求を', '満たしているか検証します。'],
    th: ['ตรวจสอบว่าเรขาคณิตและข้อมูลขององค์ประกอบ', 'เป็นไปตามข้อกำหนด LOD และ LOIN'],
  },
  iso19650: {
    en: ['Meet ISO 19650-2 information requirements: file naming,', 'IfcProject metadata, and FILE_NAME author/organisation.'],
    es: ['Cumple los requisitos ISO 19650-2: nombre de archivo,', 'metadatos de IfcProject y autor en FILE_NAME.'],
    de: ['ISO-19650-2-Anforderungen erfüllen: Dateiname,', 'IfcProject-Metadaten und FILE_NAME-Autor.'],
    fr: ['Respectez ISO 19650-2 : nommage de fichier,', 'métadonnées IfcProject et auteur FILE_NAME.'],
    pt: ['Atenda aos requisitos ISO 19650-2: nomenclatura,', 'metadados IfcProject e autor em FILE_NAME.'],
    it: ['Soddisfare i requisiti ISO 19650-2: nomenclatura,', 'metadati IfcProject e autore FILE_NAME.'],
    ca: ['Compliu els requisits ISO 19650-2: nomenclatura,', 'metadades IfcProject i autor a FILE_NAME.'],
    zh: ['满足 ISO 19650-2 信息要求：文件命名、', 'IfcProject 元数据和 FILE_NAME 作者/机构。'],
    ja: ['ISO 19650-2要求を満たす：ファイル命名、', 'IfcProjectメタデータ、FILE_NAME著者/組織。'],
    th: ['ปฏิบัติตามข้อกำหนด ISO 19650-2', 'การตั้งชื่อไฟล์ ข้อมูล IfcProject และ FILE_NAME'],
  },
  mep: {
    en: ['Fix missing IfcSystem assignments and MEP element', 'classification to enable reliable federated coordination.'],
    es: ['Corrige asignaciones de IfcSystem faltantes y clasificación', 'de elementos MEP para coordinación federada fiable.'],
    de: ['Fehlende IfcSystem-Zuweisungen und MEP-Element-', 'Klassifikation für zuverlässige Koordination beheben.'],
    fr: ['Corrigez les affectations IfcSystem manquantes et la', 'classification MEP pour une coordination fédérée fiable.'],
    pt: ['Corrija atribuições IfcSystem ausentes e classificação', 'de elementos MEP para coordenação federada.'],
    it: ['Correggere le assegnazioni IfcSystem mancanti', 'e la classificazione MEP per la coordinazione.'],
    ca: ['Corregiu assignacions IfcSystem mancants i classificació', 'MEP per a una coordinació federada fiable.'],
    zh: ['修复缺失的 IfcSystem 分配和 MEP 元素分类', '以实现可靠的联合协调。'],
    ja: ['IfcSystemへの割り当て不足とMEP要素分類を修正し', '連合モデルの信頼性ある協調を実現します。'],
    th: ['แก้ไขการกำหนด IfcSystem ที่หายไป', 'และการจำแนก MEP เพื่อการประสานงานที่เชื่อถือได้'],
  },
  clash: {
    en: ['Identify and resolve geometric clashes between MEP,', 'structural, and architectural elements in federated models.'],
    es: ['Identifica y resuelve colisiones geométricas entre', 'elementos MEP, estructurales y arquitectónicos.'],
    de: ['Geometrische Kollisionen zwischen MEP-, Struktur-', 'und Architektur-Elementen erkennen und beheben.'],
    fr: ['Identifiez et résolvez les conflits géométriques entre', 'éléments MEP, structure et architecture.'],
    pt: ['Identifique e resolva conflitos geométricos entre', 'elementos MEP, estruturais e arquitetônicos.'],
    it: ['Identificare e risolvere interferenze geometriche tra', 'elementi MEP, strutturali e architettonici.'],
    ca: ['Identifiqueu i resoleu col·lisions geomètriques entre', 'elements MEP, estructurals i arquitectònics.'],
    zh: ['识别并解决 MEP、结构和建筑元素', '之间的几何碰撞。'],
    ja: ['MEP・構造・建築要素間の形状干渉を', '特定・解決します。'],
    th: ['ระบุและแก้ไขการชนกันระหว่าง', 'MEP โครงสร้าง และสถาปัตยกรรม'],
  },
}

// ── Load category names from locale files ─────────────────────────────────────
function loadCatNames(lang) {
  try {
    const v = JSON.parse(readFileSync(`src/locales/${lang}/validation.json`, 'utf8'))
    return v.catFull || {}
  } catch {
    // Fallback to English
    try {
      const v = JSON.parse(readFileSync(`src/locales/en/validation.json`, 'utf8'))
      return v.catFull || {}
    } catch { return {} }
  }
}

// ── HTML template ──────────────────────────────────────────────────────────────
const CSS = `
.left{position:absolute;left:64px;top:56px;bottom:56px;width:456px;display:flex;flex-direction:column}
.badge{margin-top:auto;font-size:21px;font-weight:500;color:var(--dim)}
h1{font-size:74px;line-height:1.04;letter-spacing:-.045em;margin:12px 0 22px}
:is(:lang(zh),:lang(ja)) h1{letter-spacing:0;line-height:1.2}
:lang(th) h1{letter-spacing:0;line-height:1.3}
.desc{font-size:25px;line-height:1.4;color:var(--dim);margin-bottom:auto;text-wrap:pretty}
.pic{position:absolute;right:0;top:0;width:${PIC_W}px;height:630px;display:flex;align-items:center;justify-content:center}
.crop{width:${PIC_W}px;flex-shrink:0;background-repeat:no-repeat;
  -webkit-mask:linear-gradient(90deg,transparent,#000 var(--l)),linear-gradient(transparent,#000 12px,#000 calc(100% - var(--b)),transparent);-webkit-mask-composite:source-in}
.credit{position:absolute;right:24px;bottom:18px;font-size:15px;color:var(--dim)}
.pill{position:absolute;padding:8px 18px;border-radius:99px;background:#fff;font-size:28px;font-weight:600;white-space:nowrap;box-shadow:0 2px 10px rgba(28,27,22,.12)}
.storey{padding:0 13px;font-size:21.5px;line-height:36px;transform:translateY(-50%)}
.red{color:var(--danger)}
.names{width:590px;display:grid;gap:56px}
.bad{font-size:34px;color:var(--danger);text-decoration:line-through;text-decoration-thickness:3px}
.fields{display:flex;align-items:center;font-size:25px}
.fields span{padding:14px 7px;border:2px solid var(--teal);border-radius:8px;background:#fff}
.fields i{font-style:normal;color:var(--dim);padding:0 2px}`

function coverHtml(lang, cat) {
  const [a, b = ''] = DESCS[cat][lang]
  // No space in Chinese and Japanese, nor inside a hyphenated German compound ("Element-Klassifikation").
  const glue = ['zh', 'ja'].includes(lang) || (a.endsWith('-') && /^\p{Lu}/u.test(b)) ? '' : ' '
  return pageHtml(lang, CSS, `
  <div class="pic">${PICTURES[cat](lang)}</div>
  <div class="left">
    <div class="brand">${logo(66)}IFC Viewer Online</div>
    <div class="badge">${esc(BADGE[lang])}</div>
    <h1 data-fit data-lines="2">${words(loadCatNames(lang)[cat] || cat)}</h1>
    <div class="desc" data-fit>${words(a + glue + b)}</div>
    <div class="url">${SITE_LABEL}</div>
  </div>`)
}

// ── CLI argument parsing ───────────────────────────────────────────────────────
const args = process.argv.slice(2)
const langFlag = args.indexOf('--lang')
const catFlag  = args.indexOf('--cat')

const langs = langFlag !== -1
  ? args.slice(langFlag + 1).filter(a => !a.startsWith('--') && ALL_LANGS.includes(a))
  : ALL_LANGS

const cats = catFlag !== -1
  ? args.slice(catFlag + 1).filter(a => !a.startsWith('--') && ALL_CATS.includes(a))
  : ALL_CATS

// Also support positional lang args for backwards compatibility
const positional = args.filter(a => !a.startsWith('--') && ALL_LANGS.includes(a))
const activeLangs = positional.length > 0 && langFlag === -1 ? positional : langs

// ── Main ───────────────────────────────────────────────────────────────────────
log(`Generating ${activeLangs.length} lang(s) × ${cats.length} cat(s) = ${activeLangs.length * cats.length} images`)
for (const lang of activeLangs) mkdirSync(`public/fix/covers/${lang}`, { recursive: true })

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--force-color-profile=srgb'] })
try {
  for (const lang of activeLangs) {
    for (const cat of cats) {
      try {
        const out = `public/fix/covers/${lang}/${cat}.png`
        await renderCard(browser, { lang, html: coverHtml(lang, cat), out, scale: 1.5 })
        // The address without a language, from before the covers were translated: English.
        if (lang === 'en') copyFileSync(out, `public/fix/covers/${cat}.png`)
        log(`✓  ${lang}/${cat}`)
      } catch (e) {
        log(`✗  ${lang}/${cat}:`, e.message.slice(0, 200))
        process.exitCode = 1
      }
    }
  }
} finally {
  await browser.close()
}
