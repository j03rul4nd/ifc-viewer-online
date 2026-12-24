// The product close-ups, one entry each. `capture` drives the app and returns the
// facts it printed; `expect` is what the texts were written for (a difference
// stops the figure); `place` puts the crops and pills on the 1600x900 card.
// Rule names, tool names and class names come from the app in each language.

const VELA = '/models/hotel-vela/BCN-IVO-ZZ-XX-M3'
const POB = '/models/poblenou/BCN-IVO-ZZ-XX-M3'
const TEAL = '#0B7F79'
const LANGS = ['en', 'es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th']
/** One list of pills per language from { en: [...], es: [...] … }. */
const words = (o) => { for (const l of LANGS) if (!o[l]) throw new Error(`text: ${l} is missing`); return o }
const AMBER = '#C98A1B', RED = '#D92B2B', GREEN = '#1F7A3D'

// ── In the page: finders for the crops. Self-contained, they run in the browser. ──

/** One ranked row of "fix first", found by the points it recovers; cut on its own rounded edge. */
const rankedRow = (gain) => {
  const g = [...document.querySelectorAll('body *')].find((e) => !e.children.length && new RegExp(`^≈?\\s*\\+${gain}$`).test(e.textContent.trim()) && e.getBoundingClientRect().width)
  let row = g; while (row && !(row.getBoundingClientRect().width > 150 && parseFloat(getComputedStyle(row).borderTopLeftRadius) > 3)) row = row.parentElement
  if (!row) return null
  const q = row.getBoundingClientRect(), t = g.getBoundingClientRect(), spans = [...row.querySelectorAll('*')].filter((e) => !e.children.length && e.textContent.trim().length > 2)
  const clipped = [...row.querySelectorAll('*')].some((e) => getComputedStyle(e).textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth)
  return { box: { x: q.left, y: q.top, width: q.width, height: q.height }, clipped, radius: parseFloat(getComputedStyle(row).borderTopLeftRadius), minFont: Math.min(...spans.map((e) => parseFloat(getComputedStyle(e).fontSize))), anchors: { gain: [t.left + t.width / 2, t.bottom + 2] } }
}

/** One rule of the list. `part` "head": its name and count; "fix": the tool tabs and the steps for the chosen tool. */
const ruleCard = (part) => {
  const shown = [...document.querySelectorAll('button')].filter((e) => e.getBoundingClientRect().width)
  const tab = (t) => shown.find((e) => e.textContent.trim() === t), last = tab('Civil 3D'), revit = tab('Revit')
  if (!last) return null
  let how = last.parentElement
  const tabs = how.getBoundingClientRect()
  while (how.getBoundingClientRect().height < 150 || parseFloat(getComputedStyle(how).borderTopWidth) === 0) how = how.parentElement
  const h = how.getBoundingClientRect(), r = revit.getBoundingClientRect()
  if (part === 'fix') {
    const long = [...how.querySelectorAll('*')].filter((e) => !e.children.length && e.textContent.trim().length > 14 && e.getBoundingClientRect().top > tabs.top)
    return { box: { x: h.left + 7, y: tabs.top - 1, width: h.width - 14, height: h.bottom - 7 - tabs.top + 1 }, minFont: Math.min(...long.map((e) => parseFloat(getComputedStyle(e).fontSize))), anchors: { revit: [r.left + r.width / 2, r.top + 4] } }
  }
  const head = shown.filter((e) => { const q = e.getBoundingClientRect(); return q.width > 280 && q.height < 70 && q.bottom <= h.top + 2 && /30/.test(e.textContent) }).pop().getBoundingClientRect()
  return { box: { x: head.left + 3, y: head.top + 3, width: head.width - 6, height: head.height - 6 }, minFont: 13, anchors: {} }
}

/** The app's counter of errors, warnings and notes over the 3D view. */
const countsBar = () => {
  const n = [...document.querySelectorAll('body *')].filter((e) => !e.children.length && e.textContent.trim() === '17' && e.getBoundingClientRect().width && e.getBoundingClientRect().top < 140)
  let bar = n.map((e) => { let q = e; while (q && !(parseFloat(getComputedStyle(q).borderRadius) > 6 && q.getBoundingClientRect().width > 260)) q = q.parentElement; return q }).find(Boolean)
  if (!bar) return null
  const b = bar.getBoundingClientRect(), nums = [...bar.querySelectorAll('*')].filter((e) => !e.children.length && /^(0|17|3)$/.test(e.textContent.trim())).slice(0, 3).map((e) => e.getBoundingClientRect())
  // The counts only: the stepper to their right has nothing to say here.
  const prev = [...bar.querySelectorAll('button')].map((e) => e.getBoundingClientRect()).filter((r) => r.left > nums[2].right)[0]
  return { box: { x: b.left + 2, y: b.top + 2, width: prev.left - 14 - b.left, height: b.height - 4 }, minFont: 13, anchors: { errors: [nums[0].left + nums[0].width / 2, nums[0].top + nums[0].height + 5], warnings: [nums[1].left + nums[1].width / 2, nums[1].top + nums[1].height + 5] } }
}

/** The score tile with its word, without the counters under it. */
const scoreTile = (score) => {
  const n = [...document.querySelectorAll('body *')].filter((e) => !e.children.length && e.textContent.trim() === String(score) && parseFloat(getComputedStyle(e).fontSize) > 24)[0]
  if (!n) return null
  let tile = n; while (tile.getBoundingClientRect().width < 60) tile = tile.parentElement
  const t = tile.getBoundingClientRect(), word = [...tile.parentElement.querySelectorAll('*')].filter((e) => !e.children.length && e.getBoundingClientRect().left > t.right && e.textContent.trim().length > 1)[0], text = document.createRange()
  text.selectNodeContents(word)
  // The check time under the word can be the longer line of the two.
  const texts = [...tile.parentElement.querySelectorAll('*')].filter((e) => [...e.childNodes].some((c) => c.nodeType === 3 && c.data.trim())).flatMap((e) => [...e.childNodes].filter((c) => c.nodeType === 3 && c.data.trim()).flatMap((c) => { const q = document.createRange(); q.selectNodeContents(c); return [...q.getClientRects()] })).filter((q) => q.left > t.right && q.top < t.bottom)
  const edge = Math.max(text.getBoundingClientRect().right, ...texts.map((q) => q.right))
  return { box: { x: t.left - 12, y: t.top - 10, width: edge + 26 - t.left, height: t.height + 20 }, minFont: parseFloat(getComputedStyle(word).fontSize), anchors: {} }
}

/** The requirement of a measurement, with its verdict. */
const requirement = () => {
  const status = [...document.querySelectorAll('[role=status]')].find((e) => /✗/.test(e.textContent) && e.getBoundingClientRect().width)
  if (!status) return null
  const r = status.parentElement.getBoundingClientRect(), s = status.getBoundingClientRect(), text = document.createRange(), input = status.parentElement.querySelector('input').getBoundingClientRect(); text.selectNodeContents(status)
  return { box: { x: r.left + 6, y: r.top + 6, width: r.width - 12, height: s.bottom - 5 - r.top }, minFont: parseFloat(getComputedStyle(status).fontSize), anchors: { fail: [text.getBoundingClientRect().right + 6, s.top + s.height / 2], min: [input.left - 1, input.top + input.height / 2] } }
}

export const FIGURES = [
  {
    // solibri-alternative, "When Browser-Based Validation Is Sufficient"
    slug: 'ifc-space-missing-floor-area-fix',
    accent: '#D6402B',
    claim: words({
      en: "30 spaces *without a net area*",
      es: "30 espacios *sin superficie neta*",
      de: "30 Räume *ohne Nettogrundfläche*",
      fr: "30 espaces *sans surface nette*",
      pt: "30 espaços *sem área líquida*",
      it: "30 spazi *senza superficie netta*",
      ca: "30 espais *sense superfície neta*",
      zh: "30 个空间*没有净面积*",
      ja: "30 個の空間に*正味床面積がない*",
      th: "30 พื้นที่*ไม่มีค่าพื้นที่สุทธิ*",
    }),
    expect: { score: 93, spaces: 30 },
    async capture(k) {
      const view = await k.open(k.browser, { url: `/?lang=en&view=iso&model=${VELA}-A-0002.ifc` })
      const r = await k.result(view)
      const ids = r.by.RULE_SPACE_AREA_MISSING
      await k.wide(view)
      // Rooms are hidden by default: the same switch as the eye of "Spaces" in the legend.
      await view.getByRole('button', { name: 'Legend', exact: true }).or(view.getByRole('tab', { name: 'Legend' })).first().click(); await k.sleep(900)
      const row = view.getByRole('button', { name: 'Spaces', exact: true }).locator('xpath=ancestor::div[contains(@class,"group/row")][1]')
      await row.hover(); await row.locator('button').last().click(); await k.sleep(1500)
      // Levels 01 to 04 of the tower: whole-floor zones (they fail) and, between them, the guest rooms (they pass).
      const at = await view.evaluate(async (ids) => {
        const v = globalThis.__ifcViewer, id = v.getLoadedModelIds()[0], bad = new Set(ids), keep = [], mark = {}
        for (const e of await v.findElements({ ifcClass: 'IFCSPACE' })) {
          if (!/Level 0[1-4]\b/.test(e.name)) continue
          const b = await v.getElementsBox([e.expressId], id); keep.push({ expressId: e.expressId, modelId: id })
          if (/Zone - Level 03/.test(e.name)) mark.zone = [b, bad.has(e.expressId)]
          if (/Guest Room Level 04 South 04/.test(e.name)) mark.room = [b, bad.has(e.expressId)]
        }
        v.isolateElements(keep, true)
        await v.setPresentationLook({ base: 'clay', baseColor: '#e2d9cb', baseOpacity: 1, focusTypes: [], focusColor: null, hideGrid: true, overrides: [{ modelId: id, ids, color: '#d6402b' }] })
        if (!mark.zone[1] || mark.room[1]) throw new Error('the zone should fail and the room should pass')
        const m = (b) => [(b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2]
        return { room: m(mark.room[0]), zone: m(mark.zone[0]), box: mark.zone[0] }
      }, ids)
      await k.paper(view)
      await k.look(view, [at.zone[0] - 34, 62, at.zone[2] - 62], [at.zone[0], 11, at.zone[2]])
      const shot = await k.snapshot(view, { room: at.room, zone: at.zone, zoneSide: [-20, 13.9, 11.4] }, 2.2)
      for (const l of k.langs) k.put(l, 'model', shot)
      await view.context().close()
      const page = await k.open(k.browser, { url: `/?lang=en&view=iso&model=${VELA}-A-0002.ifc`, phone: true, width: 400, height: 1700 })
      await k.result(page); await k.openSheet(page)
      for (const l of k.langs) { await k.setLang(page, l); for (const part of ['head', 'fix']) k.put(l, part, await k.crop(page, ruleCard, part)) }
      await page.context().close()
      return { score: r.score, spaces: ids.length }
    },
    place: (c) => { const x = 690, w = 880, hh = (w * c.head.css[1]) / c.head.css[0], hf = (w * c.fix.css[1]) / c.fix.css[0], mw = 640, mh = (mw * c.model.css[1]) / c.model.css[0], y = 180, gap = 118, my = 520 - mh / 2; return {
      crops: { model: { bare: true, x: 30, y: my, w: mw }, head: { x, y, w }, fix: { x: x + 12, y: y + hh + gap + 12, w: w - 24, pad: 12 } },
      pills: [{ crop: 'model', anchor: 'room', x: 72, y: Math.max(160, my - 90) }, { crop: 'model', anchor: 'zoneSide', x: 72, y: Math.min(800, my + mh + 20), dot: '#D6402B' }, { crop: 'fix', anchor: 'revit', x: x + 20, y: y + hh + 32 }],
    } },
    text: words({
      en: ["Rooms: with net area", "Whole-floor zone: no net area", "Pick the tool you export from"],
      es: ["Habitaciones: con superficie neta", "Zona de planta: sin superficie neta", "Elige con qué programa exportas"],
      de: ["Zimmer: mit Nettogrundfläche", "Zone: ohne Nettogrundfläche", "Ihr Exportprogramm wählen"],
      fr: ["Chambres : avec surface nette", "Zone d'étage : sans surface nette", "Choisissez votre logiciel d'export"],
      pt: ["Quartos: com área líquida", "Zona do andar: sem área líquida", "Escolha o programa de exportação"],
      it: ["Camere: con superficie netta", "Zona: senza superficie netta", "Scegli il software di esportazione"],
      ca: ["Habitacions: amb superfície neta", "Zona: sense superfície neta", "Tria el programa d’exportació"],
      zh: ["客房：有净面积", "整层区域：无净面积", "选择你的导出软件"],
      ja: ["客室：正味床面積あり", "フロア全体：正味床面積なし", "書き出すソフトを選ぶ"],
      th: ["ห้องพัก: มีค่าพื้นที่สุทธิ", "โซนทั้งชั้น: ไม่มีค่าพื้นที่สุทธิ", "เลือกโปรแกรมที่ใช้ส่งออก"],
    }),
  },
  {
    // how-to-check-ifc-model-before-delivery, "Archiving the Checking Report"
    slug: 'ifc-delivery-report-file-score-date',
    accent: TEAL,
    claim: words({
      en: "Keep the *proof* next to the file",
      es: "Guarda la *prueba* junto al archivo",
      de: "Den *Nachweis* zur Datei legen",
      fr: "Gardez la *preuve* avec le fichier",
      pt: "Guarde a *prova* junto do arquivo",
      it: "Conserva la *prova* accanto al file",
      ca: "Desa la *prova* al costat del fitxer",
      zh: "把*凭证*和文件放在一起",
      ja: "ファイルと一緒に*証拠*を残す",
      th: "เก็บ*หลักฐาน*ไว้คู่กับไฟล์",
    }),
    expect: { file: 'BCN-IVO-ZZ-XX-M3-A-0002.ifc', score: '93/100' },
    async capture(k) {
      const page = await k.open(k.browser, { url: `/?lang=en&view=iso&model=${VELA}-A-0002.ifc` })
      await k.result(page)
      let facts
      for (const l of k.langs) {
        await k.setLang(page, l)
        await page.locator('[data-bottom-drawer="validation"] button').filter({ hasText: await page.evaluate(async () => (await import('/src/i18n/config.ts')).default.t('validation:actions.export')) }).first().click()
        await k.sleep(1500)
        const dialog = page.locator('[role=dialog]').filter({ hasText: 'COBie' }).last()
        await dialog.locator('button').filter({ hasText: /^\s*HTML/ }).click(); await k.sleep(500)
        const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), dialog.locator('button').last().click()])
        const file = `${k.dir}/${l}.html`; await dl.saveAs(file)
        await page.keyboard.press('Escape'); await k.sleep(600)
        const ctx = await k.browser.newContext({ viewport: { width: 430, height: 1200 }, deviceScaleFactor: 3 }), doc = await ctx.newPage()
        await doc.goto(k.fileUrl(file)); await k.sleep(500)
        const piece = (sel) => {
          const [from, to, marks] = sel, q = (s) => [...document.querySelectorAll(s)].pop()
          const text = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect() }
          const a = text(q(from)), all = [...document.querySelectorAll('header h1, header .file, header .verdict, header .meta')]
          const right = from === to ? a.right : Math.max(q('header .verdict').getBoundingClientRect().right, ...all.map((e) => text(e).right))
          const one = from === to, bottom = one ? a.bottom : Math.max(...[...document.querySelectorAll('header .meta .v')].map((e) => text(e).bottom)), box = { x: a.left - 2, y: a.top + 1, width: right - a.left + 6, height: bottom - a.top - 1 }
          return { box, minFont: Math.min(...(from === to ? [q(from)] : [...document.querySelectorAll('header .file, header .meta .k, header .meta .v')]).map((e) => parseFloat(getComputedStyle(e).fontSize))), anchors: Object.fromEntries(Object.entries(marks).map(([n, s]) => { const r = text(q(s)); return [n, [n === 'score' ? r.left - 8 : r.right + 6, r.top + r.height / 2]] })) }
        }
        k.put(l, 'head', await k.crop(doc, piece, ['header h1', 'header .meta', { file: 'header .file', score: 'header .meta div:first-child .v' }], true))
        k.put(l, 'foot', await k.crop(doc, piece, ['footer p:last-child', 'footer p:last-child', { date: 'footer p:last-child' }], true))
        if (l === 'en') facts = await doc.evaluate(() => ({ file: document.querySelector('.file').textContent, score: document.querySelector('.meta .v').textContent, verdict: document.querySelector('.verdict').textContent, printed: [...document.querySelectorAll('p')].pop().textContent }))
        await ctx.close()
      }
      await page.context().close()
      return facts
    },
    place: (c) => { const pad = 34, w = Math.min(925, (470 * c.head.css[0]) / c.head.css[1]), h = (w * c.head.css[1]) / c.head.css[0], x = 326, fw = Math.max(w, (c.foot.css[0] * 29) / c.foot.minFont), fh = (fw * c.foot.css[1]) / c.foot.css[0], y = 160 + pad, fy = y + h + pad + 40 + 24, at = (n, y0, hh, k) => y0 + c[n].anchors[k][1] * hh - 27; return {
      crops: { head: { x, y, w, pad }, foot: { x, y: fy, w: fw, pad: 24 } },
      pills: [{ crop: 'head', anchor: 'file', x: x + w + pad + 30, y: at('head', y, h, 'file') }, { crop: 'head', anchor: 'score', right: x - pad - 40, y: at('head', y, h, 'score') }, { crop: 'foot', anchor: 'date', x: x + Math.max(w + pad, fw + 24) + 30, y: at('foot', fy, fh, 'date') }],
    } },
    text: words({
      en: ["Which file", "What score", "Which day"],
      es: ["Qué archivo", "Qué nota", "Qué día"],
      de: ["Datei", "Score", "Datum"],
      fr: ["Quel fichier", "Quel score", "Quel jour"],
      pt: ["Qual arquivo", "Que nota", "Que dia"],
      it: ["File", "Punteggio", "Data"],
      ca: ["Quin fitxer", "Quina nota", "Quin dia"],
      zh: ["哪个文件", "多少分", "哪一天"],
      ja: ["どのファイル", "何点", "いつ"],
      th: ["ไฟล์ใด", "กี่คะแนน", "วันไหน"],
    }),
  },
  {
    // ifc-health-score, "Score is 76 but Information Manager requires 80"
    slug: 'ifc-health-score-fix-first-duplicate-guid',
    accent: GREEN,
    claim: words({
      en: "Fix first *what adds most*",
      es: "Arregla primero *lo que más suma*",
      de: "Zuerst beheben, *was am meisten bringt*",
      fr: "Corrigez d'abord *ce qui rapporte le plus*",
      pt: "Corrija primeiro *o que soma mais*",
      it: "Correggi prima *ciò che vale di più*",
      ca: "Corregeix primer *el que suma més*",
      zh: "先改*加分最多的*",
      ja: "*効果の大きいもの*から直す",
      th: "แก้*สิ่งที่ได้คะแนนมากสุด*ก่อน",
    }),
    expect: { score: 36, duplicates: 41, orphans: 42, gains: ['24', '19', '5'] },
    async capture(k) {
      const page = await k.open(k.browser, { url: '/?lang=en&view=iso&model=/tests/fixtures/pain/low-score.ifc', phone: true, width: 400, height: 1500 })
      const r = await k.result(page); await k.openSheet(page)
      const gains = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => !e.children.length && /^≈?\s*\+\d+$/.test(e.textContent.trim()) && e.getBoundingClientRect().width).map((e) => e.textContent.match(/\d+/)[0]))
      for (const l of k.langs) { await k.setLang(page, l); 
        // The narrowest phone where no rule name is cut; the three rows share it.
        for (const width of [400, 430, 460, 500, 540]) {
          await page.setViewportSize({ width, height: 1500 }); await k.sleep(900)
          const rows = []
          for (const g of gains) rows.push(await k.crop(page, rankedRow, g))
          rows.forEach((r, i) => k.put(l, `row${i}`, r))
          if (!rows.some((r) => r.clipped)) break
        }
      }
      await page.context().close()
      return { score: r.score, duplicates: r.by.RULE_DUPLICATE_GUID.length, orphans: r.by.RULE_ORPHAN_ELEMENT.length, gains }
    },
    place: (c) => { const x = 72, w = 1456, h = (w * c.row0.css[1]) / c.row0.css[0], y = 172, step = (850 - h - y) / 2; return {
      crops: { row0: { x, y, w }, row1: { x, y: y + step, w }, row2: { x, y: y + 2 * step, w } },
      pills: [0, 1].map((i) => ({ crop: `row${i}`, anchor: 'gain', right: x + w - 24, y: y + i * step + h + (step - h - 54) / 2 + 2, dot: [GREEN, AMBER][i] })),
    } },
    text: words({
      en: ["Schema error: weighs the most", "Spatial error: weighs less"],
      es: ["Error de esquema: el que más pesa", "Error espacial: pesa menos"],
      de: ["Schemafehler: zählt am meisten", "Räumlicher Fehler: zählt weniger"],
      fr: ["Erreur de schéma : pèse le plus", "Erreur spatiale : pèse moins"],
      pt: ["Erro de esquema: o que mais pesa", "Erro espacial: pesa menos"],
      it: ["Errore di schema: pesa di più", "Errore spaziale: pesa meno"],
      ca: ["Error d'esquema: el que més pesa", "Error espacial: pesa menys"],
      zh: ["模式错误：权重最高", "空间错误：权重较低"],
      ja: ["スキーマのエラー：重みが最大", "空間構造のエラー：重みは小さめ"],
      th: ["ข้อผิดพลาดของสคีมา: น้ำหนักมากสุด", "ข้อผิดพลาดเชิงพื้นที่: น้ำหนักน้อยกว่า"],
    }),
  },
  {
    // check-clearances-ifc-model, "Reading pass and fail"
    slug: 'ifc-clear-height-under-duct-requirement',
    accent: RED,
    claim: words({
      en: "Under the duct: *5 cm short*",
      es: "Bajo el conducto: *faltan 5 cm*",
      de: "Unter dem Kanal: *5 cm zu wenig*",
      fr: "Sous la gaine : *il manque 5 cm*",
      pt: "Sob o duto: *faltam 5 cm*",
      it: "Sotto il canale: *mancano 5 cm*",
      ca: "Sota el conducte: *falten 5 cm*",
      zh: "风管下方：*差 5 cm*",
      ja: "ダクトの下：*5 cm 足りない*",
      th: "ใต้ท่อลม: *ขาดไป 5 cm*",
    }),
    expect: { clear: 2.65, required: 2.7, short: 0.05 },
    async capture(k) {
      const page = await k.open(k.browser, { url: `/?lang=en&validate=0&view=iso&model=${POB}-S-0001.ifc,${POB}-M-0001.ifc`, width: 1200, height: 860, dpr: 3 })
      await k.loaded(page, 2); await k.wide(page); await k.paper(page)
      // The ground storey between two bays, cut open with the section box; the duct in red with the app's presentation look.
      await page.evaluate(async () => {
        const v = globalThis.__ifcViewer, [duct] = await v.findElements({ name: 'Supply Duct Spine - Ground' }), keep = []
        for (const c of ['IFCSLAB', 'IFCBEAM', 'IFCCOLUMN', 'IFCDUCTSEGMENT']) for (const e of await v.findElements({ ifcClass: c })) { const b = await v.getElementsBox([e.expressId], e.modelId); if (b && b.min.y < 3.95 && b.max.y < 4.3) keep.push({ expressId: e.expressId, modelId: e.modelId }) }
        v.isolateElements(keep, true)
        await v.setPresentationLook({ base: 'clay', baseColor: '#D8D0C4', baseOpacity: 1, focusTypes: [], focusColor: null, hideGrid: true, overrides: [{ modelId: duct.modelId, ids: [duct.expressId], color: '#d6402b' }] })
        const s = v.getSections(); await s.enableBox('model'); s.setGizmosVisible(false); s.setPocheColor('#b9ad9a')
        s.setBoxRange('x', { min: 6.6, max: 23.4 }, true); s.setBoxRange('y', { min: 9.5, max: 23 }, true)
      })
      await k.look(page, [10.5, 3.3, 7], [18, 1.7, -14.4])
      await page.getByRole('button', { name: 'Measure', exact: true }).first().click(); await k.sleep(1200)
      await page.getByRole('radio', { name: 'Clear height' }).first().click(); await k.sleep(600)
      const at = await page.evaluate(() => { const v = globalThis.__ifcViewer, c = v.getCanvas().getBoundingClientRect(), [p] = v.projectToScreen([{ x: 14, y: 0, z: -14.4 }]); return [c.x + p.x, c.y + p.y] })
      await page.mouse.move(at[0], at[1], { steps: 6 }); await k.sleep(700); await page.mouse.down(); await page.mouse.up(); await k.sleep(1800)
      await page.keyboard.press('Escape'); await k.sleep(500)
      // The requirement, typed as a user would.
      if (!(await page.getByRole('button', { name: '+ Requirement' }).count())) { await page.getByText('Distance 1', { exact: true }).first().click(); await k.sleep(700) }
      await page.getByRole('button', { name: '+ Requirement' }).first().click(); await k.sleep(500)
      const min = page.getByRole('textbox', { name: 'Minimum' }).or(page.locator('[role=dialog] input[inputmode=decimal], input[inputmode=decimal]')).first()
      await min.fill('2.70'); await min.press('Enter'); await k.sleep(900)
      const facts = await page.evaluate(() => { const [m] = globalThis.__ifcViewer.getMeasure().getSnapshot().items, v = +m.value.toFixed(4); return { clear: v, required: m.requirement.min, short: +(m.requirement.min - v).toFixed(4) } })
      for (const l of k.langs) {
        await k.setLang(page, l)
        k.put(l, 'rule', await k.crop(page, requirement))
      }
      // The same view in a smaller window: the label keeps its size, so it reads larger on the card.
      await page.setViewportSize({ width: 860, height: 640 }); await k.sleep(1500)
      await k.look(page, [9.3, 3.15, 2.8], [15.4, 1.5, -14.4])
      for (const l of k.langs) { await k.setLang(page, l); k.put(l, 'model', await k.snapshot(page, { gap: [14, 0.6, -14.4] }, 1)) }
      await page.context().close()
      return facts
    },
    place: (c) => { const mw = 1520, mh = Math.min(740, (mw * c.model.css[1]) / c.model.css[0]), w = 760, h = (w * c.rule.css[1]) / c.rule.css[0], x = 776, y = 836 - h; return {
      crops: { model: { bare: true, x: 40, y: 140, w: mw, h: mh }, rule: { x, y, w, pad: 14 } },
      pills: [{ crop: 'model', anchor: 'gap', x: 40 + c.model.anchors.gap[0] * mw + 110, y: 140 + c.model.anchors.gap[1] * mh - 27 }, { crop: 'rule', anchor: 'min', right: x - 50, y: y + c.rule.anchors.min[1] * h - 27 }],
    } },
    text: words({
      en: ["Floor to duct", "Our example value"],
      es: ["Del suelo al conducto", "Valor de ejemplo"],
      de: ["Boden bis Kanal", "Unser Beispielwert"],
      fr: ["Du sol à la gaine", "Notre valeur d’exemple"],
      pt: ["Do piso ao duto", "Valor de exemplo"],
      it: ["Dal pavimento al canale", "Valore di esempio"],
      ca: ["Del terra al conducte", "Valor d'exemple"],
      zh: ["楼板到风管", "示例值"],
      ja: ["床からダクトまで", "例の値"],
      th: ["จากพื้นถึงท่อลม", "ค่าตัวอย่าง"],
    }),
  },
  {
    // ifc-4-3-validation-false-positives, "How to read a validation report on an infrastructure model"
    slug: 'ifc-4-3-bridge-check-no-errors',
    accent: GREEN,
    claim: words({
      en: "A valid bridge: *no errors*",
      es: "Un puente válido: *sin errores*",
      de: "Eine gültige Brücke: *keine Fehler*",
      fr: "Un pont valide : *aucune erreur*",
      pt: "Uma ponte válida: *sem erros*",
      it: "Un ponte valido: *nessun errore*",
      ca: "Un pont vàlid: *cap error*",
      zh: "有效的桥梁：*没有错误*",
      ja: "正しい橋：*エラーなし*",
      th: "สะพานที่ถูกต้อง: *ไม่มีข้อผิดพลาด*",
    }),
    credit: 'IFC: buildingSMART International (CC BY 4.0)',
    expect: { schema: 'IFC4X3_ADD2', score: 96, errors: 0, warnings: 17, infos: 3, duplicateNames: 17 },
    async capture(k) {
      const url = '/?lang=en&view=iso&model=/sample/Infra-Bridge.ifc'
      const view = await k.open(k.browser, { url, dpr: 3, width: 1200, height: 860 })
      const r = await k.result(view)
      const schema = await view.evaluate(async () => (await (await fetch('/sample/Infra-Bridge.ifc')).text()).match(/FILE_SCHEMA\s*\(\(\s*'([^']+)'/)[1])
      const mid = await view.evaluate(async () => {
        const v = globalThis.__ifcViewer, id = v.getLoadedModelIds()[0], bridges = [], ids = (n) => [n.localId, ...(n.children ?? []).flatMap(ids)].filter((x) => x != null)
        const walk = (n, cat) => { const c = n.category ?? cat; if (c === 'IFCBRIDGE' && n.localId != null) bridges.push(ids(n)); for (const q of n.children ?? []) walk(q, c) }
        walk(await v.getFragmentsModel(id).getSpatialStructure(), null)
        const rail = bridges[1]
        v.isolateElements(rail.map((expressId) => ({ expressId, modelId: id })), true)
        const b = await v.getElementsBox(rail, id)
        return { min: b.min, max: b.max, n: bridges.length }
      })
      await k.paper(view)
      await view.evaluate(() => globalThis.__ifcViewer.setPresentationLook({ base: 'clay', baseColor: '#d3cabc', baseOpacity: 1, focusTypes: [], focusColor: null, hideGrid: true }))
      const c = ['x', 'y', 'z'].map((a) => (mid.min[a] + mid.max[a]) / 2)
      await k.look(view, [c[0] + 17, c[1] + 12, c[2] + 24], c)
      const shot = await k.snapshot(view, { bridge: [c[0], mid.max.y - 0.6, c[2]] }, 1)
      for (const l of k.langs) k.put(l, 'model', shot)
      await view.locator('[data-testid="show-3d-chip"]').first().click(); await k.sleep(1800)
      for (const l of k.langs) { await k.setLang(view, l); k.put(l, 'counts', await k.crop(view, countsBar)) }
      await view.context().close()
      const page = await k.open(k.browser, { url, phone: true, width: 440, height: 1500 })
      await k.result(page); await k.openSheet(page)
      for (const l of k.langs) { await k.setLang(page, l); k.put(l, 'score', await k.crop(page, scoreTile, 96)); 
        // 400 px wide reads largest; a language whose rule name does not fit gets a slightly wider phone.
        for (const width of [400, 420, 440, 460, 500]) {
          await page.setViewportSize({ width, height: 1500 }); await k.sleep(900)
          const row = await k.crop(page, rankedRow, '4'); k.put(l, 'row', row)
          if (!row.clipped) break
        }
      }
      await page.context().close()
      return { schema, score: r.score, errors: r.errors, warnings: r.warnings, infos: r.infos, duplicateNames: r.by.RULE_DUPLICATE_NAME.length }
    },
    place: (c) => { const x = 850, w = 690, hs = 236, ws = (hs * c.score.css[0]) / c.score.css[1], hc = (w * c.counts.css[1]) / c.counts.css[0], hr = (w * c.row.css[1]) / c.row.css[0], y = 170, y1 = y + hs + 36, y2 = y1 + hc + 36, mh = Math.min(690, (780 * c.model.css[1]) / c.model.css[0]), mw = (mh * c.model.css[0]) / c.model.css[1]; return {
      crops: { model: { bare: true, x: 40 + (780 - mw) / 2, y: 850 - mh, w: mw }, score: { x, y, w: ws }, counts: { x, y: y1, w }, row: { x, y: y2, w } },
      pills: [{ crop: 'model', anchor: 'bridge', x: 560, y: 180 }, { crop: 'row', anchor: 'gain', right: x + w - 10, y: y2 + hr + 52, dot: AMBER }],
    } },
    text: words({
      en: ["IFC4X3", "To read, not to reject"],
      es: ["IFC4X3", "Para leer, no para rechazar"],
      de: ["IFC4X3", "Zum Lesen, nicht zum Ablehnen"],
      fr: ["IFC4X3", "À lire, pas à refuser"],
      pt: ["IFC4X3", "Para ler, não para recusar"],
      it: ["IFC4X3", "Da leggere, non da respingere"],
      ca: ["IFC4X3", "Per llegir, no per rebutjar"],
      zh: ["IFC4X3", "供阅读，不必退回"],
      ja: ["IFC4X3", "確認用、差し戻し不要"],
      th: ["IFC4X3", "ไว้อ่าน ไม่ใช่เหตุให้ปฏิเสธ"],
    }),
  },
  {
    // ifc-file-opens-empty, "One element far away"
    slug: 'ifc-stray-element-empty-view',
    accent: '#D92B2B',
    claim: words({
      en: "Not empty: *one door is 50 km away*",
      es: "No está vacío: *hay una puerta a 50 km*",
      de: "Nicht leer: *Eine Tür liegt 50 km entfernt*",
      fr: "Pas vide : *une porte est à 50 km*",
      pt: "Não está vazio: *uma porta está a 50 km*",
      it: "Non è vuoto: *una porta è a 50 km*",
      ca: "No és buit: *hi ha una porta a 50 km*",
      zh: "并不是空的：*一扇门在 50 km 外*",
      ja: "空ではない：*ドア1枚が50km先にある*",
      th: "ไม่ได้ว่าง: *ประตูบานหนึ่งห่าง 50 กม.*",
    }),
    expect: { files: 1, km: 50 },
    async capture(k) {
      const page = await k.open(k.browser, { url: '/?lang=en&model=/samples/ifc/fault-stray-element.ifc', dpr: 1.5, width: 1700, height: 1000 })
      await k.loaded(page, 1); await k.result(page)
      await k.wide(page)
      const km = await page.evaluate(async () => {
        const v = globalThis.__ifcViewer, id = v.getLoadedModelIds()[0]
        const at = async (c, n) => { const e = (await v.findElements({ ifcClass: c })).filter((x) => !n || n.test(x.name)); const b = await v.getElementsBox(e.map((x) => x.expressId), id); return ['x', 'y', 'z'].map((a) => (b.min[a] + b.max[a]) / 2) }
        const w = await at('IFCWALL'), d = await at('IFCDOOR', /Core Door - Level 01/)
        return Math.round(Math.hypot(...w.map((x, i) => x - d[i])) / 1000)
      })
      /** The middle of the 3D view, away from its buttons. */
      const middle = () => { const r = document.querySelector('canvas').getBoundingClientRect(), mid = r.top + r.height / 2; let x0 = r.left, x1 = r.right; const seen = (x) => document.elementFromPoint(x, mid)?.tagName === 'CANVAS'; while (!seen(x0 + 2)) x0 += 4; x1 = x0 + 4; while (x1 < r.right - 4 && seen(x1)) x1 += 4; const w = Math.min(x1 - x0 - 60, 860), h = w / 1.16, x = (x0 + x1 - w) / 2, y = mid - h / 2 + 10; return { box: { x, y, width: w, height: h }, minFont: 99, anchors: { top: [x + 60, y + 2] } } }
      const before = await k.crop(page, middle)
      await page.getByRole('button', { name: 'Legend', exact: true }).or(page.getByRole('tab', { name: 'Legend' })).first().click({ timeout: 8000 }); await k.sleep(1200)
      await page.getByRole('button', { name: 'Walls', exact: true }).first().click({ timeout: 8000 }); await k.sleep(3500)
      // The click lands close to a wall: step back, as a reader does with the wheel, to show the whole building.
      const w = await page.evaluate(async () => { const v = globalThis.__ifcViewer, id = v.getLoadedModelIds()[0], b = await v.getElementsBox((await v.findElements({ ifcClass: 'IFCWALL' })).map((e) => e.expressId), id); return ['x', 'y', 'z'].map((a) => [(b.min[a] + b.max[a]) / 2, b.max[a] - b.min[a]]) })
      const c = w.map((x) => x[0]), r = Math.max(...w.map((x) => x[1]))
      // The properties panel covers the right of the view, so aim a little to the right of the building.
      const t = [c[0] + r * 0.3, c[1], c[2] - r * 0.25]
      await k.look(page, [t[0] + r * 0.8, t[1] + r * 0.45, t[2] + r * 0.95], t)
      const after = await k.crop(page, middle)
      for (const l of k.langs) { k.put(l, 'before', before); k.put(l, 'after', after) }
      await page.context().close()
      return { files: 1, km }
    },
    place: () => { const w = 716, y = 232; return {
      crops: { before: { x: 64, y, w }, after: { x: 820, y, w } },
      pills: [{ crop: 'before', anchor: 'top', x: 64, y: 150 }, { crop: 'after', anchor: 'top', x: 820, y: 150 }],
    } },
    text: words({
      en: ["As it opens", "Framed on “Walls”"],
      es: ["Al abrirlo", "Encuadrando «Walls»"],
      de: ["Beim Öffnen", "Zoom auf „Walls“"],
      fr: ["À l’ouverture", "Cadré sur « Walls »"],
      pt: ["Ao abrir", "Enquadrando “Walls”"],
      it: ["All’apertura", "Inquadrando «Walls»"],
      ca: ["En obrir-lo", "Enquadrant «Walls»"],
      zh: ["打开时", "定位到“Walls”"],
      ja: ["開いた直後", "「Walls」に移動"],
      th: ["เมื่อเปิดไฟล์", "ซูมไปที่ “Walls”"],
    }),
  },
  {
    // tekla-ifc-weight-missing: one rafter in steel-hall.ifc and in the copy without weights
    slug: 'ifc-beam-with-and-without-weight',
    accent: '#D92B2B',
    claim: words({
      en: "Same beam, *no weight*",
      es: "La misma viga, *sin peso*",
      de: "Derselbe Träger, *kein Gewicht*",
      fr: "La même poutre, *sans poids*",
      pt: "A mesma viga, *sem peso*",
      it: "La stessa trave, *senza peso*",
      ca: "La mateixa biga, *sense pes*",
      zh: "同一根梁，*没有重量*",
      ja: "同じ梁、*重量なし*",
      th: "คานตัวเดียวกัน *ไม่มีน้ำหนัก*",
    }),
    expect: { with: 801.8, without: 0 },
    async capture(k) {
      const facts = {}
      for (const [key, url] of [['with', '/samples/ifc/steel-hall.ifc'], ['without', '/samples/ifc/fault-steel-no-weight.ifc']]) {
        const page = await k.open(k.browser, { url: `/?lang=en&model=${url}`, dpr: 3, width: 1500, height: 1500 })
        await k.loaded(page, 1); await k.result(page)
        await page.evaluate(() => { const v = globalThis.__ifcViewer; v.selectElement(153, v.getLoadedModelIds()[0]) }); await k.sleep(2500)
        const sets = () => page.evaluate(() => [...document.querySelectorAll('button')].filter((e) => /^(Tekla Quantity|Qto_)/.test(e.textContent.trim())).forEach((e) => { if (e.parentElement.getBoundingClientRect().height < 45) e.click() }))
        await sets(); await k.sleep(900)
        /** One property set without its copy buttons; the anchor is on its upper edge. */
        const card = (name) => { const b = [...document.querySelectorAll('button')].find((e) => e.textContent.trim().startsWith(name)), c = b.parentElement; c.scrollIntoView({ block: 'center' }); const r = c.getBoundingClientRect(), t = [...c.querySelectorAll('*')].filter((e) => !e.children.length && e.textContent.trim()); return { box: { x: r.left, y: r.top, width: 268, height: r.height }, radius: 8, minFont: Math.min(...t.map((e) => parseFloat(getComputedStyle(e).fontSize)).filter((x) => x > 10)), anchors: { top: [r.left + 22, r.top + 1] } } }
        facts[key] = await page.evaluate(() => { const c = [...document.querySelectorAll('button')].find((e) => e.textContent.trim().startsWith('Qto_')).parentElement; return Math.round(10 * +(/NetWeight[^\d]*([\d.,]+)/.exec(c.innerText)?.[1] ?? 0)) / 10 })
        for (const l of k.langs) { await k.setLang(page, l); await sets(); await k.sleep(300); k.put(l, `${key}Tekla`, await k.crop(page, card, 'Tekla Quantity')); k.put(l, `${key}Qto`, await k.crop(page, card, 'Qto_')) }
        await page.context().close()
      }
      return facts
    },
    place: (c) => { const w = 716, h = (n) => (w * c[n].css[1]) / c[n].css[0], y = 236, y2 = y + h('withTekla') + 90; return {
      crops: { withTekla: { x: 64, y, w }, withQto: { x: 64, y: y2, w }, withoutTekla: { x: 820, y, w }, withoutQto: { x: 820, y: y2, w } },
      pills: [{ crop: 'withTekla', anchor: 'top', x: 64, y: 150 }, { crop: 'withoutTekla', anchor: 'top', x: 820, y: 150 }],
    } },
    text: words({
      en: ["steel-hall.ifc", "fault-steel-no-weight.ifc"],
      es: ["steel-hall.ifc", "fault-steel-no-weight.ifc"],
      de: ["steel-hall.ifc", "fault-steel-no-weight.ifc"],
      fr: ["steel-hall.ifc", "fault-steel-no-weight.ifc"],
      pt: ["steel-hall.ifc", "fault-steel-no-weight.ifc"],
      it: ["steel-hall.ifc", "fault-steel-no-weight.ifc"],
      ca: ["steel-hall.ifc", "fault-steel-no-weight.ifc"],
      zh: ["steel-hall.ifc", "fault-steel-no-weight.ifc"],
      ja: ["steel-hall.ifc", "fault-steel-no-weight.ifc"],
      th: ["steel-hall.ifc", "fault-steel-no-weight.ifc"],
    }),
  },
]
