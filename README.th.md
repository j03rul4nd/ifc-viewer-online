<div align="center">

# IFC Viewer Online

**เปิดไฟล์ IFC แล้วรับ Health Score — 0 ถึง 100 — ภายใน 30 วินาที**

โปรแกรมดู + ตรวจสอบ IFC ฟรี ที่ทำงานในเบราว์เซอร์ทั้งหมด
ไม่ต้องมีบัญชี ไม่ต้องตั้งค่า ruleset รองรับไฟล์ IFC สูงสุด 1.5 GB ไฟล์จะไม่ถูกอัปโหลดเว้นแต่คุณเลือกเอง

[**→ ลองใช้งานจริง**](https://www.ifcvieweronline.eu/)

<br/>

[![Live demo](https://img.shields.io/badge/demo-live-22c55e?style=for-the-badge)](https://www.ifcvieweronline.eu/)
[![License: MIT](https://img.shields.io/badge/core_license-MIT-3b82f6?style=for-the-badge)](#สัญญาอนุญาต--open-core)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-8b5cf6?style=for-the-badge)](#การร่วมพัฒนา)
[![Stars](https://img.shields.io/github/stars/j03rul4nd/ifc-viewer-online?style=for-the-badge&color=f59e0b)](https://github.com/j03rul4nd/ifc-viewer-online/stargazers)

![React](https://img.shields.io/badge/React_18-20232a?logo=react&logoColor=61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-000000?logo=three.js&logoColor=white)
![WebAssembly](https://img.shields.io/badge/WebAssembly-654ff0?logo=webassembly&logoColor=white)
![Vite](https://img.shields.io/badge/Vite_6-646cff?logo=vite&logoColor=white)
![100% client-side](https://img.shields.io/badge/100%25-client--side-0ea5e9)

<br/>

**อ่านในภาษาของคุณ**

[English](readme.md) · [简体中文](README.zh-CN.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [日本語](README.ja.md) · [Português](README.pt.md) · [Català](README.ca.md) · [Italiano](README.it.md) · ไทย

</div>

> **หมายเหตุ:** คำแปลนี้อาจล้าหลังกว่าฉบับภาษาอังกฤษ ดูรายการฟีเจอร์ล่าสุดทั้งหมดได้ที่ [README ภาษาอังกฤษ](readme.md) และดัชนีเอกสารที่ [`docs/README.md`](docs/README.md)


---

<div align="center">

[![IFC Viewer Online — โหลดโมเดล ตรวจสอบ และรับ Health Score ทั้งหมดในเบราว์เซอร์](assets/demo.gif)](https://www.ifcvieweronline.eu/)

<sub><i>โหลดโมเดลตัวอย่าง → รันโปรไฟล์ตรวจสอบ → Health Score พร้อมรายการปัญหาที่จัดลำดับความสำคัญ ทำงานในเบราว์เซอร์ทั้งหมด <a href="https://www.ifcvieweronline.eu/">ลองใช้งานจริง →</a></i></sub>

</div>

> **สรุปในประโยคเดียว:** ลากไฟล์ IFC เข้ามา ดูโมเดลแบบ 3 มิติ รับ Health Score พร้อมรายการปัญหาที่จัดลำดับความสำคัญ แก้ปัญหาที่พบบ่อยได้ในคลิกเดียว แล้วส่งออกไฟล์ที่แก้ไขแล้ว — โดยไม่อัปโหลดอะไรขึ้นเซิร์ฟเวอร์เลย

## สารบัญ

- [ทำไมจึงมีโปรเจกต์นี้](#ทำไมจึงมีโปรเจกต์นี้)
- [ทำอะไรได้บ้าง](#ทำอะไรได้บ้าง)
- [ดูการทำงานจริง](#ดูการทำงานจริง)
- [Health Score](#health-score)
- [ทำงานอย่างไร (สถาปัตยกรรม)](#ทำงานอย่างไร-สถาปัตยกรรม)
- [ปัญหาการตรวจสอบหน้าตาเป็นอย่างไร](#ปัญหาการตรวจสอบหน้าตาเป็นอย่างไร)
- [เทคโนโลยีที่ใช้](#เทคโนโลยีที่ใช้)
- [เริ่มต้นใช้งาน](#เริ่มต้นใช้งาน)
- [โครงสร้างโปรเจกต์](#โครงสร้างโปรเจกต์)
- [กฎการตรวจสอบ 45 ข้อ](#กฎการตรวจสอบ-45-ข้อ)
- [การร่วมพัฒนา](#การร่วมพัฒนา)
- [โรดแมป](#โรดแมป)
- [สัญญาอนุญาต — open core](#สัญญาอนุญาต--open-core)

---

## ทำไมจึงมีโปรเจกต์นี้

เครื่องมือตรวจสอบ IFC ส่วนใหญ่มีอุปสรรคอย่างน้อยหนึ่งข้อต่อไปนี้:

| เครื่องมือ | อุปสรรค |
|---|---|
| buildingSMART validator | จำกัดขนาด 250 MB, ไม่มีตัวดู 3 มิติ, แสดงผลเป็นข้อความดิบ |
| Autodesk Viewer / BIM 360 | อัปโหลดโมเดลขึ้นเซิร์ฟเวอร์ของเขา — เสี่ยงผิด NDA |
| Sortdesk | ต้องมีบัญชีก่อนจึงจะตรวจสอบได้ |
| Data Octopus | คิดเงินต่อการตรวจสอบหนึ่งครั้ง — แพงเมื่อใช้งานบ่อย |
| IFC Verify | ไม่มีตัวดู 3 มิติ — ปัญหาแสดงเป็นข้อความเท่านั้น |
| BIMvision / Solibri Anywhere | เดสก์ท็อปเท่านั้น, Windows เท่านั้น (Solibri Anywhere ยุติให้บริการเมษายน 2026) |

**IFC Viewer Online ไม่มีข้อจำกัดเหล่านั้นเลย** ทำงานในเบราว์เซอร์ทั้งหมดผ่าน WebAssembly ไม่มีการอัปโหลด ไม่ต้องมีบัญชี และเปิดไฟล์ IFC ได้สูงสุด 1.5 GB ไฟล์จะไม่ถูกอัปโหลดเว้นแต่คุณเลือกเอง

---

## ทำอะไรได้บ้าง

| ความสามารถ | สิ่งที่คุณได้รับ |
|---|---|
| **IFC Health Check** | กฎการตรวจสอบ 45 ข้อ สตรีมแบบเรียลไทม์จาก Web Worker สรุปเป็น **Health Score (0–100)** ค่าเดียว |
| **buildingSMART IDS** | โหลดไฟล์ `.ids` แล้วตรวจสอบโมเดลกับ Information Delivery Specification — ครอบคลุมทุก facet ของ IDS 1.0 และผ่านการตรวจกับชุดทดสอบทางการของ buildingSMART ระบุผ่าน/ไม่ผ่านรายข้อกำหนด ส่งออกเป็น JSON/CSV/HTML/BCF ได้ |
| **ควบคุมการส่งมอบ** | [`/delivery/`](https://www.ifcvieweronline.eu/delivery/): ผู้รับกำหนดชุดข้อกำหนดแล้วส่งลิงก์ ผู้รับเหมาลากไฟล์ IFC เข้ามา ดูว่าต้องแก้อะไร และส่งรายงานกลับให้ผู้รับตรวจซ้ำได้ อนุมัติ / ปฏิเสธ และส่งออกเป็น CSV / PDF / BCF ทั้งหมดทำงานในเบราว์เซอร์ |
| **ตัวแก้ไข IDS แบบภาพ** | เขียนข้อกำหนด IDS 1.0 โดยไม่ต้องเขียน XML: ครบทุก facet, cardinality, ข้อจำกัดค่า, เทมเพลต, คำแนะนำที่เรียนรู้จากโมเดล และพรีวิวผ่าน/ไม่ผ่านแบบสดเทียบกับ IFC อ้างอิง ส่งออกเป็น `.ids` |
| **ตรวจสอบโมเดลรวม (federation)** | ในแผง Scene: แสดงสาขา, schema, หน่วย, ซอฟต์แวร์ต้นทาง และการอ้างอิงพิกัดของแต่ละไฟล์ สิ่งที่ไม่ตรงกับโมเดลอ้างอิง วิธีแก้ที่ต้นทาง และการจัดแนวชั่วคราวในคลิกเดียว |
| **ตรวจจับการชนกัน (Pro)** | ทดสอบการชนกันระหว่างสาขาใน worker พร้อมกฎยกเว้น เทมเพลตเมทริกซ์ และรายงานพร้อมภาพ |
| **โมเดลขนาดใหญ่** | เมื่อโมเดลหนักเกินไปสำหรับอุปกรณ์ จะมีข้อความสั้นๆ บอกว่าวัดอะไรได้และอะไรช่วยได้ทันที การโหลดแบบสตรีมสำหรับไฟล์ขนาดใหญ่อยู่ในช่วงทดลองใช้ก่อน (early access) |
| **โหมดแผนที่ 3D (GIS)** | วางโมเดลที่อ้างอิงพิกัดภูมิศาสตร์บนแผนที่ฐานจริง (OpenStreetMap / ภูมิประเทศ / ดาวเทียม) และภูมิประเทศ 3D (ตัวเลือก) ภายในฉาก 3D เดียวกัน ข้อมูลพิกัดถูกดึงจากไฟล์ IFC อัตโนมัติ และแผนที่ไม่อัปโหลดโมเดล เปิด/ปิดด้วย build flag (`VITE_FEATURE_GIS`) |
| **ตัวดู 3 มิติ** | เรนเดอร์ WebGL ผ่าน Three.js + `@thatopen/components` รองรับหลายโมเดลพร้อมการแปลงแยกอิสระ, SSAO, การเรนเดอร์ขอบ, bloom, แปลนพื้น 2 มิติ และการตัดหน้าตัดแบบเรียลไทม์ |
| **ตัวแก้ไขแบบไม่ทำลายข้อมูล** | แก้ค่าพร็อพเพอร์ตี ซ่อม GUID เปลี่ยนชื่อองค์ประกอบ ทุกการเปลี่ยนแปลงเป็น diff พร้อม undo/redo เต็มรูปแบบ ส่งออกไฟล์ IFC ที่แก้แล้ว — diff ถูกใช้ใน worker ไม่ต้องมีเซิร์ฟเวอร์ |
| **นำเข้า/ส่งออก BCF 2.1** | ไปยัง viewpoint ของ BCF ที่นำเข้ามา ส่งออกปัญหาการตรวจสอบเป็นไฟล์ zip BCF 2.1 สำหรับ Navisworks, BIMcollab และ CDE ใดก็ตามที่รองรับ BCF |
| **การถอดปริมาณ (takeoff)** | รวม `IfcElementQuantity` ทั้งโมเดล — พื้นที่ ปริมาตร ความยาว ตามคลาส IFC |
| **แคชเรขาคณิต OPFS** | เรขาคณิตที่แยกวิเคราะห์แล้วถูกแคชใน Origin Private File System ของเบราว์เซอร์ โหลดซ้ำเร็วขึ้นราว 10 เท่า และทำงานแบบออฟไลน์ได้ |
| **10 ภาษา** | EN · ES · FR · DE · PT · JA · CA · ZH · IT · TH |

**เวอร์ชัน IFC ที่รองรับ:** IFC2x3 · IFC4 · IFC4x1 · IFC4x3

---

## ดูการทำงานจริง

> คลิปทุกอันด้านล่างคือ **แอปจริง** ที่ทำงานในเบราว์เซอร์ — ไม่มีภาพจำลองหรือการตัดต่อ โมเดลที่ใช้คือไฟล์ IFC อ้างอิงแบบเปิด [Duplex Apartment](public/Ifc2x3_Duplex_Architecture.ifc) (7,131 องค์ประกอบ) ซึ่งประมวลผลและตรวจสอบ 100% ฝั่งไคลเอนต์

### นำทางในโมเดลและตรวจสอบคุณสมบัติ IFC

ท่องดูลำดับชั้นเชิงพื้นที่ทั้งหมด (โครงการ → ไซต์ → ชั้น → พื้นที่ → องค์ประกอบ) คลิกองค์ประกอบใดก็ได้เพื่อไฮไลต์ใน 3D และอ่าน property set, การจัดหมวดหมู่ และปริมาณ IFC ดิบของมัน

![การนำทางผังต้นไม้เชิงพื้นที่และการตรวจสอบคุณสมบัติ IFC](assets/feature-tree.gif)

### ไฮไลต์ทุกปัญหาใน 3D

เรียกใช้โปรไฟล์การตรวจสอบ แล้วสลับ **Overlay** เพื่อระบายองค์ประกอบที่ถูกตั้งค่าสถานะลงบนโมเดลโดยตรง — รายการปัญหาจึงกลายเป็นสิ่งที่คุณมองเห็นและไล่ดูได้จริง

![ปัญหาการตรวจสอบถูกไฮไลต์ในฉาก 3D](assets/feature-overlay.gif)

### ส่งออกโมเดลที่แก้ไขแล้ว

ส่งออกโมเดลใหม่เป็น **IFC** หรือ **GLB** หรือส่งปัญหาการตรวจสอบออกเป็นแพ็กเกจ **BCF 2.1** และรายงานที่แชร์ได้ — ทั้งหมดสร้างใน Web Worker โดยไม่อัปโหลดข้อมูลใด ๆ

![ส่งออกเป็น IFC, GLB และ BCF](assets/feature-export.gif)

---

## Health Score

ทุกโมเดลจะได้รับตัวเลขเดียวจาก **0 ถึง 100** — คะแนนแบบลอการิทึมที่ให้ผลตอบแทนลดลง คำนวณจากความรุนแรงถ่วงน้ำหนักของปัญหาทั้งหมดที่ตรวจพบ นี่คือตัวเลขเดียวที่คุณนำไปลงมือทำ อ้างอิง หรือแชร์กับเพื่อนร่วมงานได้

```mermaid
flowchart LR
    A[ไฟล์ IFC] --> B[รันกฎ 45 ข้อ<br/>ใน Web Worker]
    B --> C{พบปัญหา}
    C -->|ถ่วงน้ำหนักตามความรุนแรง| D[Health Score<br/>0 – 100]
    D --> E[ลิงก์แชร์<br/>ไม่ต้องอัปโหลด]
    D --> F[แก้ปัญหาที่พบบ่อย<br/>ในคลิกเดียว]
    F --> G[ส่งออก IFC ที่แก้แล้ว]
```

| ความรุนแรง | ตัวอย่าง |
|---|---|
| **ข้อผิดพลาด (Error)** | GUID ซ้ำ, aggregate เสียหาย, ไม่มี container เชิงพื้นที่ |
| **คำเตือน (Warning)** | ไม่มี property set, ไม่มีวัสดุ, ผิดหลักการตั้งชื่อ |
| **ข้อมูล (Info)** | ใช้ proxy มากเกินไป, ค่าพิกัดเลื่อน, ขนาดไฟล์ผิดปกติ, สคีมาล้าสมัย |

---

## ทำงานอย่างไร (สถาปัตยกรรม)

ไปป์ไลน์ทั้งหมดอยู่ในเบราว์เซอร์ ไฟล์ IFC ถูกแยกวิเคราะห์ใน Web Worker ผ่าน WebAssembly เรนเดอร์ด้วย Three.js และตรวจสอบใน worker ตัวที่สอง — **การเปิด ตรวจสอบ และส่งออกโมเดลไม่ได้อัปโหลดโมเดล**

```mermaid
flowchart TD
    subgraph BROWSER["เบราว์เซอร์ของคุณ — การเปิดและตรวจสอบเกิดขึ้นภายในขอบเขตนี้"]
        UI["UI React 18<br/>Tailwind · Radix · Zustand"]
        VIEWER["ตัวดู (Three.js)<br/>หลายโมเดล, post-processing"]
        CACHE[("แคช OPFS<br/>โหลดซ้ำเร็วขึ้น ~10 เท่า")]

        subgraph WORKERS["Web Workers (WebAssembly)"]
            PARSE["ifc-parser.worker<br/>IFC → fragments"]
            VALID["validator.worker<br/>45 กฎ + ต้นไม้เชิงพื้นที่"]
            EXPORT["export.worker<br/>ใช้ diff → IFC"]
            IDS["ids.worker<br/>ตรวจ IDS 1.0"]
            BCF["bcf-parser.worker<br/>นำเข้า BCF"]
            GEO["geo-extract / geo-terrain<br/>จีโอเรฟ + ภูมิประเทศ (โหมดแผนที่)"]
        end
    end

    FILE["ลากและวาง .ifc"] --> UI
    UI --> PARSE
    PARSE -->|fragments| VIEWER
    PARSE -->|fragments + ไบต์ ifc| CACHE
    UI --> VALID
    VALID -->|สตรีมปัญหา| UI
    VALID -->|Health Score| UI
    UI --> EXPORT
    EXPORT -->|.ifc ที่แก้แล้ว| DL["ดาวน์โหลด"]
```

worker อิสระหลายตัวช่วยให้ UI ตอบสนองลื่นไหล: การแยกวิเคราะห์ การตรวจสอบ และการส่งออก ล้วนทำงานนอก main thread สถานะถูกเก็บใน [Zustand](https://github.com/pmndrs/zustand) store ขนาดเล็กสิบเอ็ดตัว เรขาคณิตไม่เคยเข้าไปใน store (เก็บเฉพาะ ID ที่เสถียร) ดูไดอะแกรมการไหลของข้อมูลฉบับเต็มได้ที่ [`ARCHITECTURE.md`](ARCHITECTURE.md)

---

## ปัญหาการตรวจสอบหน้าตาเป็นอย่างไร

ตัวตรวจสอบอ่านเอนทิตี IFC STEP แบบดิบและสร้างปัญหาที่มีโครงสร้าง ตัวอย่างเช่น GUID ที่ซ้ำกันในไฟล์ต้นฉบับนี้:

```step
#42=  IFCWALL('3vB2Y...DUPLICATE',   #5, 'Basic Wall', $, ...);
#118= IFCWALLSTANDARDCASE('3vB2Y...DUPLICATE', #5, 'Wall', $, ...);
```

...จะสร้างปัญหาที่มีชนิด (typed) สตรีมไปยัง UI และรวมอยู่ในรายงานที่แชร์ได้:

```jsonc
{
  "ruleId": "RULE_DUPLICATE_GUID",
  "severity": "error",
  "globalId": "3vB2Y...DUPLICATE",
  "expressIds": [42, 118],
  "message": "GlobalId is shared by 2 elements",
  "ifcClass": "IfcWall"
}
```

การส่งออก BCF 2.1 ห่อหุ้มปัญหาเดียวกันไว้ในมาร์กอัปการประสานงานแบบเปิดที่ Navisworks และ BIMcollab เข้าใจ:

```xml
<Markup>
  <Topic Guid="..." TopicType="Issue" TopicStatus="Open">
    <Title>Duplicate GlobalId on IfcWall</Title>
    <Priority>High</Priority>
  </Topic>
</Markup>
```

ทุกข้อความของ worker ถูกตรวจสอบขณะรันด้วยสคีมา [Zod](https://zod.dev) (`src/lib/worker-schemas.ts`) ดังนั้นข้อมูลที่ผิดรูปแบบจะไม่มีวันไปถึง UI

---

## เทคโนโลยีที่ใช้

| เลเยอร์ | เทคโนโลยี |
|---|---|
| การแยกวิเคราะห์ IFC | [web-ifc](https://github.com/ThatOpen/engine_web-ifc) (WebAssembly) |
| การเรนเดอร์ 3 มิติ | [Three.js](https://threejs.org/) + [@thatopen/components](https://github.com/ThatOpen/engine_components) |
| UI | React 18 + Tailwind CSS + Radix UI |
| แอนิเมชัน | Framer Motion + GSAP |
| สถานะ | Zustand 5 (13 store: model, scene, validation, editor, ui, takeoff, toast, bcf, ids, geo, waiver, capture, presentation) |
| IDS | เอนจิน IDS 1.0 แบบ TS ล้วน + worker web-ifc เฉพาะ (`src/lib/ids/`, `ids.worker.ts`) |
| GIS / แผนที่ฐาน | [3d-tiles-renderer](https://github.com/NASA-AMMOS/3DTilesRendererJS) (ไทล์ภายในฉาก three.js) — เฉพาะโหมดแผนที่ |
| การตรวจสอบ | Web Worker — 45 กฎ สตรีมผ่าน `postMessage` |
| ความปลอดภัยขณะรัน | สคีมา Zod ที่ทุกขอบเขตของ worker |
| ลิสต์แบบ virtualized | @tanstack/react-virtual |
| i18n | i18next (10 ภาษา) |
| Analytics | PostHog (ฝั่งไคลเอนต์ ไม่มี PII) |
| Build | Vite 6 + TypeScript (strict) |
| เทสต์ | Vitest (jsdom) |
| Deploy | Cloudflare Pages (สแตติก ไม่มี backend) |

---

## เริ่มต้นใช้งาน

```bash
git clone https://github.com/j03rul4nd/ifc-viewer-online.git
cd ifc-viewer-online
npm install
npm run dev    # → http://localhost:3000
```

dev server ตั้งค่า `Cross-Origin-Opener-Policy: same-origin` และ `Cross-Origin-Embedder-Policy: require-corp` — จำเป็นสำหรับ `SharedArrayBuffer` (WASM แบบหลายเธรด)

**Build**

```bash
npm run build   # → dist/
```

> การ build จะรวม Three.js และ `@thatopen/*` แบบ inline เข้าไปใน worker chunk (ราว 5 MB ต่อตัว) สคริปต์ `build` ส่ง `--max-old-space-size=4096` ให้แล้ว หากยังเจอ heap OOM ให้ลอง `NODE_OPTIONS=--max-old-space-size=8192 npx vite build`

**เทสต์**

```bash
npm test        # vitest (jsdom)
```

---

## โครงสร้างโปรเจกต์

```
src/
  components/      # Landing, Viewer, ValidationPanel, Sidebar, ModelTree, ScenePanel, …
  workers/         # ifc-parser.worker.ts · validator.worker.ts · export.worker.ts
  stores/          # 13 Zustand store (model, scene, validation, editor, ui, takeoff, toast, bcf, ids, geo, waiver, capture, presentation)
  hooks/           # useModelSession, useValidationRunner, useElementFocus, …
  lib/             # viewer.ts · loader.ts · validator.ts · diffStore.ts · worker-schemas.ts
  locales/         # i18n — en/ es/ fr/ de/ pt/ ja/ ca/ zh/ it/ th/
  types/           # สคีมา Zod + ชนิด TypeScript (ValidationRules, EditDiff, …)
public/
  ifc-validator/           # หน้า landing เฉพาะกลุ่ม — /ifc-validator/
  ifc-viewer-mac/          # หน้า landing เฉพาะกลุ่ม — /ifc-viewer-mac/
  solibri-alternative/     # หน้า landing เฉพาะกลุ่ม — /solibri-alternative/
  tools/fix-duplicate-guids/
  es/                      # เชลล์สแตติกภาษาสเปน + /es/ifc-validador/
cf-worker/         # Cloudflare Worker — พร็อกซีเก็บอีเมลแบบ stateless (ไม่เคยเห็นโมเดล)
```

เอกสารอ้างอิงเชิงลึก: [`ARCHITECTURE.md`](ARCHITECTURE.md) · [`IFC_DOMAIN.md`](IFC_DOMAIN.md) · [`DECISIONS.md`](DECISIONS.md) · [`ROADMAP.md`](ROADMAP.md)

---

## กฎการตรวจสอบ 45 ข้อ

กฎทำงานใน `src/workers/validator.worker.ts` ควบคุมโดย `RulesConfig` จัดกลุ่มตามรุ่น:

<details>
<summary><b>หลัก — 18 กฎ</b> (ชื่อ, GUID, ชนิด, ลำดับชั้น)</summary>

`RULE_EMPTY_NAME` · `RULE_EMPTY_LONGNAME` · `RULE_DUPLICATE_NAME` · `RULE_NAMING_CONVENTION` · `RULE_MISSING_TYPE` · `RULE_DUPLICATE_GUID` · `RULE_MISSING_PROPERTY_SET` · `RULE_ORPHAN_ELEMENT` · `RULE_WRONG_CONTAINER` · `RULE_BROKEN_AGGREGATE` · `RULE_INVALID_GUID_FORMAT` · `RULE_SPATIAL_HIERARCHY` · `RULE_CIRCULAR_REFERENCE` · `RULE_EMPTY_PROPERTY_VALUE` · `RULE_MISSING_MATERIAL` · `RULE_ELEMENT_IN_BUILDING` · `RULE_INVALID_IFC_VERSION` · `RULE_ELEMENT_CLASH` (ปิดโดยค่าเริ่มต้น)

</details>

<details>
<summary><b>เชิงพื้นที่ &amp; ส่วนหัวไฟล์ — 11 กฎ</b> (โปรเจกต์/ไซต์/ชั้น, ISO 19650)</summary>

`RULE_MISSING_PROJECT` · `RULE_MISSING_BUILDING` · `RULE_MISSING_STOREY` · `RULE_EMPTY_STOREY` · `RULE_FILE_DESCRIPTION_MISSING` · `RULE_FILE_AUTHOR_MISSING` · `RULE_PROJECT_LONGNAME_MISSING` · `RULE_STOREY_ELEVATION_MISSING` · `RULE_ISO19650_PROJECT_INFO` · `RULE_ISO19650_AUTHOR_INFO` · `RULE_ISO19650_FILENAME`

</details>

<details>
<summary><b>LOD, การจำแนกประเภท &amp; MEP — 9 กฎ</b></summary>

`RULE_MISSING_CLASSIFICATION` · `RULE_LOD_PSET_MISSING` · `RULE_LOD_QUANTITY_MISSING` · `RULE_LOD_MATERIAL_LAYER_MISSING` · `RULE_MEP_SYSTEM_MISSING` · `RULE_CLASH_MEP_STRUCTURAL` · `RULE_PROXY_OVERUSE` · `RULE_COORDINATE_OFFSET` · `RULE_FILE_SIZE_ANOMALY`

</details>

<details>
<summary><b>เรขาคณิตและความถูกต้องของชั้น — 7 กฎ</b></summary>

`RULE_OPENING_WITHOUT_HOST` · `RULE_STOREY_ELEVATION_DUPLICATE` · `RULE_STOREY_ELEVATION_ORDER` · `RULE_UNIT_CONSISTENCY` · `RULE_SPACE_AREA_MISSING` · `RULE_CONNECTED_MEP` · `RULE_NO_GEOMETRY`

</details>

---

## การร่วมพัฒนา

ยินดีรับการมีส่วนร่วม — โดยเฉพาะกฎการตรวจสอบใหม่ การแปล และการแก้บั๊ก

**การเพิ่มกฎการตรวจสอบ** (`src/workers/validator.worker.ts`):

1. เพิ่ม ID ของกฎไปยัง `ValidationRules` ใน `src/types/index.ts`
2. เขียนฟังก์ชัน `async` — รับอินสแตนซ์ `IfcAPI`, `modelId` และตัวช่วย `SpatialIndex` แล้วคืนค่า `ValidationIssue[]`
3. เชื่อมต่อเข้ากับบล็อก dispatch `runAllRules`
4. เพิ่มสตริง i18n ไปยัง `RULE_TRANSLATIONS` ใน `src/types/index.ts`
5. ตั้งค่า `DEFAULT_RULES[RULE_ID] = true` (หรือ `false` หากเป็นแบบ opt-in)
6. อัปเดตจำนวนกฎในข้อความที่กล่าวถึง "45 กฎ" (`index.html`, `README*.md`, `src/seo/config.ts`, หน้า landing ใน `public/*`)

**การเพิ่มการแปล:** คัดลอก `src/locales/en/` ไปยังโฟลเดอร์ภาษาใหม่ แปลค่าใน JSON แล้วลงทะเบียนภาษาใน `src/i18n/config.ts` การแปล README นี้ก็ยินดีรับเช่นกัน — ใช้รูปแบบชื่อไฟล์ (`README.<lang>.md`) และเพิ่มลิงก์ในแถวภาษาด้านบน

**ก่อนเปิด PR:** รัน `npm test` และ `npx tsc -b`

---

## โรดแมป

ผลิตภัณฑ์นี้สมบูรณ์ในเชิงเทคนิคแล้ว (ตัวดูหลายโมเดล, ตัวตรวจสอบ 45 กฎ, ตัวแก้ไขแบบไม่ทำลายข้อมูล, BCF, 10 ภาษา) แผนต่อไป **ขับเคลื่อนด้วยการกระจาย (distribution-led)** ไม่ใช่ด้วยฟีเจอร์:

- **ตารางวิธีแก้ไข** — เนื้อหาแบบกำหนดแน่นอน "แก้สิ่งนี้ใน Revit / ArchiCAD / Tekla อย่างไร" ต่อกฎ เขียนใน i18n (ไม่มี AI ไม่มีเซิร์ฟเวอร์)
- **รายงานที่ crawl ได้** — ย้ายลิงก์แชร์จาก URL hash ไปเป็น edge route แบบ stateless เพื่อให้รายงานแสดงตัวอย่างได้บนโซเชียล/เสิร์ช (การแชร์รายงานไม่ได้อัปโหลดโมเดล)
- **buildingSMART IDS** — รองรับ IDS 1.0 ครบถ้วน ผ่านการตรวจกับชุดทดสอบทางการของ bSI โหลด `.ids` ใดก็ได้ รับผลผ่าน/ไม่ผ่านรายข้อกำหนด ส่งออกเป็น JSON/CSV/HTML/BCF
- **โหมดแผนที่ 3D / GIS** — โมเดลอ้างอิงพิกัดบนแผนที่ฐานจริง + ภูมิประเทศ 3D ภายในฉากเดิม (เปิด/ปิดด้วย flag)
- **แบ็กล็อกความเทียบเท่า Solibri** — เทมเพลตกฎ, information takeoff, การจัดกลุ่ม clash/พรีเซนเทชัน ดู [`ROADMAP.md`](ROADMAP.md)

ดูแผนฉบับเต็มและรายการที่เลื่อนออกไปอย่างชัดเจนได้ที่ [`ROADMAP.md`](ROADMAP.md)

---

## แพ็กเกจแบบชำระเงิน

ช่วงทดลองใช้ก่อน: ยังไม่เปิดเรียกเก็บเงิน ตัวดูแบบฟรียังคงฟรีตลอดไป

| แพ็กเกจ | ราคา | สิ่งที่เพิ่มเข้ามา |
|---|---|---|
| **รายงานครั้งเดียว** | 19 € | รายงานที่ตรวจสอบได้หนึ่งฉบับ ไม่ต้องสมัครสมาชิก |
| **Pro** | 29 €/เดือน (รายปี 24 €/เดือน) | สำหรับหนึ่งคน: ตรวจจับการชนกัน ใบรับรองพร้อมโลโก้ของคุณ ประมวลผลไฟล์ใหญ่บนเซิร์ฟเวอร์ (เร็ว ๆ นี้) โปรเจกต์บนคลาวด์ (เร็ว ๆ นี้) ลิงก์ส่วนตัว (เร็ว ๆ นี้) |
| **Project** | 149 €/เดือน (รายปี 119 €/เดือน) สำหรับทั้งบริษัท รวมทุกโปรเจกต์ 5 ที่นั่ง | จุดชนที่กำหนดผู้รับผิดชอบและวันครบกำหนดได้ จัดการปัญหาร่วมกัน (เร็ว ๆ นี้) ตรวจสอบทุกครั้งที่อัปโหลด (เร็ว ๆ นี้) มาตรฐานบริษัทร่วมกันสำหรับ EIR/IDS และการตั้งชื่อ (เร็ว ๆ นี้) พอร์ทัลส่งมอบ (เร็ว ๆ นี้) และบันทึกการตรวจสอบ (เร็ว ๆ นี้) |
| **Organization** | เริ่มต้น 490 €/เดือน | โปรเจกต์ทั้งพอร์ตโฟลิโอ |
| **API** | 99 €/เดือน + 0.05 € ต่อการตรวจ | API ตรวจสอบแบบโฮสต์สำหรับแพลตฟอร์มและ CDE |
| **Enterprise** | เริ่มต้น 12,000 €/ปี | SSO, DPA, SLA และการติดตั้งแบบแยก / on-premise |

รายละเอียดที่ [ifcvieweronline.eu/pricing/](https://www.ifcvieweronline.eu/pricing/)

---

## สัญญาอนุญาต — open core

| ส่วนประกอบ | สัญญาอนุญาต |
|---|---|
| ตัวดู IFC (การเรนเดอร์ Three.js, การผสาน WASM) | **MIT** |
| ตัวตรวจสอบ (45 กฎ, Web Worker) | **MIT** |
| เอนจิน IDS 1.0 + worker | **MIT** |
| GIS / โหมดแผนที่ 3D | **MIT** |
| ตัวแก้ไขแบบไม่ทำลายข้อมูล (diff, undo/redo, ส่งออก IFC) | **MIT** |
| store, hook, utility, i18n | **MIT** |
| Cloudflare Worker (backend เก็บอีเมล) | กรรมสิทธิ์ |
| อนาคต: cloud storage, sharing API, auth, รายงาน PDF | กรรมสิทธิ์ |

**ตัวดูและตัวตรวจสอบหลักเป็น MIT ตลอดไป** fork ได้ โฮสต์เองได้ ใช้เชิงพาณิชย์ได้ โครงสร้างพื้นฐานคลาวด์สำหรับฟีเจอร์แบบเสียเงินในอนาคตเป็นกรรมสิทธิ์ และไม่สามารถจำลองได้จาก repo นี้เพียงอย่างเดียว

---

## ผู้เขียน

[Joel Benitez](https://github.com/j03rul4nd)

หากโปรเจกต์นี้ช่วยประหยัดเวลาของคุณ การกด ⭐ จะช่วยให้ชาว BIM คนอื่นค้นพบมันได้ง่ายขึ้น

---

<div align="center">

*สร้างด้วย [@thatopen/components](https://github.com/ThatOpen/engine_components), [web-ifc](https://github.com/ThatOpen/engine_web-ifc) และ [Three.js](https://threejs.org/)*

</div>
