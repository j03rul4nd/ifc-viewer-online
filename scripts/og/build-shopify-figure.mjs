// The product-page figure of the Shopify article, once per language: the real
// viewer (Hotel Vela, kiosk embed) inside an example store's product page.
// The English picture is also the app's listing screenshot
// (integrations/shopify/listing/make-assets.mjs); same layout, texts here.
//
//   npx vite --port 5197
//   node scripts/og/build-shopify-figure.mjs [--base http://localhost:5197] [--lang es,de]
//
// Writes public/blog/images/shopify-ifc-product-page[-<lang>].jpg, .webp and -800.webp. Needs ffmpeg and a local Chrome.
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d }
const BASE = arg('base', 'http://localhost:5197')
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../public/blog/images')
const accent = '#00696a', ink = '#1d1c19', concrete = '#e9e7e1', muted = '#5d5a52'

// title, body, product, 3 finishes, quote, download, data sheet heading, U-value, fire rating, max. height
export const TEXTS = {
  en: ['One block.<br>Every product.', 'Add the block to your product template once. Each product shows its own IFC model from a metafield.', 'Curtain wall system CW-50', ['Anodised', 'Bronze', 'Black'], 'Request a quote', 'Download BIM model (IFC)', 'Technical data', 'U-value', 'Fire rating', 'Max. height', '1.1 W/m²K', '4,200 mm'],
  es: ['Un bloque.<br>Todos los productos.', 'Añade el bloque una vez a la plantilla de producto. Cada producto muestra su propio modelo IFC desde un metacampo.', 'Muro cortina CW-50', ['Anodizado', 'Bronce', 'Negro'], 'Pedir presupuesto', 'Descargar modelo BIM (IFC)', 'Datos técnicos', 'Transmitancia U', 'Resistencia al fuego', 'Altura máx.', '1,1 W/m²K', '4200 mm'],
  de: ['Ein Block.<br>Alle Produkte.', 'Fügen Sie den Block einmal in die Produktvorlage ein. Jedes Produkt zeigt sein eigenes IFC-Modell aus einem Metafeld.', 'Vorhangfassade CW-50', ['Eloxiert', 'Bronze', 'Schwarz'], 'Angebot anfordern', 'BIM-Modell (IFC) laden', 'Technische Daten', 'U-Wert', 'Feuerwiderstand', 'Max. Höhe', '1,1 W/m²K', '4.200 mm'],
  fr: ['Un bloc.<br>Tous les produits.', 'Ajoutez le bloc une fois au modèle de produit. Chaque produit affiche sa propre maquette IFC depuis un métachamp.', 'Mur-rideau CW-50', ['Anodisé', 'Bronze', 'Noir'], 'Demander un devis', 'Télécharger la maquette (IFC)', 'Données techniques', 'Coefficient U', 'Résistance au feu', 'Hauteur max.', '1,1 W/m²K', '4 200 mm'],
  pt: ['Um bloco.<br>Todos os produtos.', 'Adicione o bloco uma vez ao modelo de produto. Cada produto mostra o seu próprio modelo IFC a partir de um metacampo.', 'Fachada-cortina CW-50', ['Anodizado', 'Bronze', 'Preto'], 'Pedir orçamento', 'Modelo BIM (IFC)', 'Dados técnicos', 'Coeficiente U', 'Resistência ao fogo', 'Altura máx.', '1,1 W/m²K', '4200 mm'],
  it: ['Un blocco.<br>Tutti i prodotti.', 'Aggiungi il blocco una volta al modello di prodotto. Ogni prodotto mostra il proprio modello IFC da un metafield.', 'Facciata continua CW-50', ['Anodizzato', 'Bronzo', 'Nero'], 'Richiedi un preventivo', 'Scarica il modello BIM (IFC)', 'Dati tecnici', 'Trasmittanza U', 'Resistenza al fuoco', 'Altezza max.', '1,1 W/m²K', '4200 mm'],
  ca: ['Un bloc.<br>Tots els productes.', 'Afegeix el bloc una vegada a la plantilla de producte. Cada producte mostra el seu model IFC des d’un metacamp.', 'Mur cortina CW-50', ['Anoditzat', 'Bronze', 'Negre'], 'Demanar pressupost', 'Baixar el model BIM (IFC)', 'Dades tècniques', 'Transmitància U', 'Resistència al foc', 'Alçada màx.', '1,1 W/m²K', '4200 mm'],
  zh: ['一个区块，<br>用于所有产品。', '只需将区块添加到产品模板一次，每个产品就会通过元字段显示自己的 IFC 模型。', '幕墙系统 CW-50', ['阳极氧化', '古铜色', '黑色'], '索取报价', '下载 BIM 模型（IFC）', '技术参数', '传热系数 U', '耐火等级', '最大高度', '1.1 W/m²K', '4200 mm'],
  ja: ['ブロックひとつで、<br>すべての商品に。', '商品テンプレートにブロックを一度追加するだけ。各商品がメタフィールドから自分の IFC モデルを表示します。', 'カーテンウォール CW-50', ['アルマイト', 'ブロンズ', 'ブラック'], '見積もりを依頼', 'BIM モデル（IFC）を入手', '技術データ', '熱貫流率 U', '耐火性能', '最大高さ', '1.1 W/m²K', '4,200 mm'],
  th: ['บล็อกเดียว<br>ใช้ได้ทุกสินค้า', 'เพิ่มบล็อกลงในเทมเพลตสินค้าครั้งเดียว สินค้าแต่ละรายการจะแสดงโมเดล IFC ของตัวเองจากเมตาฟิลด์', 'ผนังม่านกระจก CW-50', ['อโนไดซ์', 'บรอนซ์', 'ดำ'], 'ขอใบเสนอราคา', 'ดาวน์โหลดโมเดล BIM (IFC)', 'ข้อมูลทางเทคนิค', 'ค่า U', 'การทนไฟ', 'ความสูงสูงสุด', '1.1 W/m²K', '4,200 มม.'],
}

const page = (lang, shot) => {
  const [title, body, product, finishes, quote, download, data, u, fire, height, uv, hv] = TEXTS[lang]
  const row = (k, v) => `<tr><td style="padding:9px 0;border-top:1px solid #ecebe7;color:${muted}">${k}</td><td style="border-top:1px solid #ecebe7;text-align:right;white-space:nowrap">${v}</td></tr>`
  return `<html lang="${lang}"><body style="margin:0;font-family:Inter,'Noto Sans',system-ui,sans-serif;width:1600px;height:900px;overflow:hidden;background:${concrete};color:${ink};display:grid;grid-template-columns:500px 1fr">
<div style="padding:96px 48px 0 72px;display:flex;flex-direction:column;gap:22px">
  <div style="width:40px;height:4px;background:${accent}"></div>
  <h1 style="margin:0;font-size:${lang === 'ja' ? 38 : 46}px;line-height:1.14;font-weight:650;letter-spacing:-0.02em">${title}</h1>
  <p style="margin:0;font-size:22px;line-height:1.5;color:${muted}">${body}</p>
</div>
<div style="padding:56px 56px 56px 0;display:flex;align-items:center"><div style="width:100%;background:#fff;border-radius:14px;overflow:hidden">
<div style="height:56px;border-bottom:1px solid #ecebe7;display:flex;align-items:center;padding:0 28px;font-weight:650;font-size:17px">Northline Building Products</div>
<div style="display:grid;grid-template-columns:1fr 340px;gap:28px;padding:24px 28px 28px">
<div style="height:600px;overflow:hidden;border-radius:10px"><img src="${shot}" style="width:100%;height:100%;object-fit:cover;display:block"></div>
<div style="font-size:15px"><div style="font-size:25px;line-height:1.2;font-weight:650;margin-bottom:14px">${product}</div>
<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:18px">${finishes.map((v, i) => `<span style="padding:8px 14px;border-radius:999px;border:1.5px solid ${i === 0 ? ink : '#d6d3cb'}">${v}</span>`).join('')}</div>
<div style="background:${ink};color:#fff;text-align:center;padding:13px;border-radius:8px;font-weight:600;margin-bottom:18px">${quote}</div>
<div style="color:${accent};font-weight:600;margin-bottom:6px">${download}</div>
<div style="color:${muted};line-height:1.7">↓ revit-family.rfa<br>↓ datasheet.pdf</div>
<div style="margin-top:18px;font-weight:600">${data}</div><table style="width:100%;border-collapse:collapse;margin-top:6px">${row(u, uv)}${row(fire, 'EI 30')}${row(height, hv)}</table>
</div></div></div></div></body></html>`
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'] })
  const v = await browser.newPage({ viewport: { width: 640, height: 600 }, deviceScaleFactor: 2 })
  await v.goto(`${BASE}/?embed=1&ui=kiosk&view=iso&validate=0&bg=paper&lang=en&model=/models/hotel-vela/BCN-IVO-ZZ-XX-M3-A-0002.ifc`, { timeout: 90000 })
  await v.waitForTimeout(35000)
  await v.evaluate(() => globalThis.__ifcViewer.setCameraPreset('iso', { fill: 1.25, animate: false }))
  await v.waitForTimeout(3000)
  const shot = `data:image/png;base64,${(await v.screenshot()).toString('base64')}`
  const p = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  const tmp = mkdtempSync(path.join(tmpdir(), 'shopify-')), src = path.join(tmp, 's.png')
  for (const lang of arg('lang', Object.keys(TEXTS).join(',')).split(',')) {
    await p.setContent(page(lang, shot), { waitUntil: 'load' }); await p.waitForTimeout(400)
    const over = await p.evaluate(() => document.body.scrollHeight > 900 || document.body.scrollWidth > 1600)
    if (over) throw new Error(`${lang}: the page does not fit`)
    await p.screenshot({ path: src })
    const name = path.join(OUT, `shopify-ifc-product-page${lang === 'en' ? '' : `-${lang}`}`)
    const ff = (...a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, ...a])
    ff('-q:v', '3', `${name}.jpg`); ff('-c:v', 'libwebp', '-quality', '82', `${name}.webp`)
    ff('-vf', 'scale=800:-2:flags=lanczos', '-c:v', 'libwebp', '-quality', '82', `${name}-800.webp`)
    console.log('ok', lang)
  }
  rmSync(tmp, { recursive: true }); await browser.close()
}
