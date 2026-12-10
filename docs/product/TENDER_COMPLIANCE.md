# Tender Compliance — design

**Status:** design (2026-12-10). Roadmap phase 3 in `PRODUCT_STRATEGY.md` §6. Decision: D-39.

## 1. The job

A tender or contract (EIR, BEP, specifications, employer's requirements) says
what the models must contain and how they must be delivered. Today the BIM
coordinator reads 40–200 pages, copies the requirements into a spreadsheet by
hand, and when the client asks "show me that requirement 4.3.2 is met" they
answer with screenshots. Nothing links the clause, the check that proves it and
the model revision it was proven on.

Tender Compliance is that link: a **register of requirement records**, each
pointing back to its source (document, page, clause) and forward to its
evidence (a gate result, an IDS result, a file name check, or a person's
sign-off). Requirements that a machine can verify compile to the checks we
already run; everything else stays a tracked manual item. Nothing is called
"compliant" unless evidence says so.

## 2. What already exists (reuse, do not rebuild)

| Piece | Where | Role here |
|---|---|---|
| EIR profile → IDS compiler, Excel import/export, lint | `src/lib/eir/` | Compiles model-data requirements (properties, classes, classification, values) |
| IDS engine + results per specification | `src/lib/ids/` | Evidence for model-data requirements |
| ISO 19650 naming rule | `src/lib/requirements/iso-naming.ts` | Evidence for naming requirements |
| Quality Gate checks, policy, result fingerprint | `src/lib/quality-gate/` | Evidence for score, rule, clash requirements; the record cites the result fingerprint |
| Package link / package JSON (`#r=`, carries IDS, naming, score, gate) | `src/lib/requirements/requirements-link.ts`, `src/lib/delivery/package.ts` | How compiled requirements reach the supplier |
| Delivery control + history per model | `/delivery/`, `quality-gate/history.ts` | Where evidence is produced, per revision |
| Managed requirements with versions (dark) | `managed-requirements.ts`, ifc-cloud-api | Later: the register stored per organisation |

No second validation engine and no second requirements format for the
supplier: the register **compiles into the existing package**.

## 3. Data model (plain JSON, structured-clone safe)

```ts
interface RequirementRegister {
  format: 'ifc-requirement-register'; version: 1
  id: string; title: string            // "Hospital Norte — EIR rev C"
  sources: SourceDoc[]                 // the documents requirements come from
  records: RequirementRecord[]
  updatedAt: string
}

interface SourceDoc {
  id: string; name: string             // "EIR_HospitalNorte_revC.pdf"
  sha256?: string                      // when the file was opened here: pins the exact revision
  revision?: string
}

interface RequirementRecord {
  id: string                           // stable, e.g. "R-014"
  ref?: string                         // clause as written: "4.3.2"
  source?: { doc: string; page?: number; quote?: string }   // quote ≤ 400 chars
  text: string                         // the requirement in the coordinator's words
  category: 'model_data' | 'naming' | 'quality' | 'coordination' | 'delivery' | 'document' | 'other'
  method: VerificationMethod
  owner?: string                       // discipline or company, free text
  due?: string                         // ISO date or milestone label
  status: 'open' | 'in_progress' | 'met' | 'not_met' | 'waived' | 'not_applicable'
  statusReason?: string                // required for waived / not_applicable
  evidence: Evidence[]
  origin: 'manual' | 'imported' | 'proposed'   // 'proposed' = suggested, not yet accepted by a person
}

type VerificationMethod =
  | { kind: 'ids'; rule: EirRule }                 // compiles via eir-compiler
  | { kind: 'naming' }                             // the package naming rule
  | { kind: 'gate'; check: GateCheck }             // min_score, rule_max, clash_max…
  | { kind: 'manual' }                             // a person signs it off
  | { kind: 'document' }                           // a deliverable that is not a model (BEP, schedule)

interface Evidence {
  at: string
  kind: 'ids' | 'naming' | 'gate' | 'signoff' | 'file'
  fileName?: string; fileSha256?: string           // the model revision it was proven on
  gateFingerprint?: string                         // GateResult.fingerprint
  passed: boolean | null                           // null = could not be measured
  detail?: string                                  // "12/12 doors have FireRating"
  by?: string                                      // for signoff
}
```

**Status rules (pure, tested):**

- A machine-verifiable record (`ids`, `naming`, `gate`) moves to `met` / `not_met`
  only from evidence, never by hand. A person can override only to `waived` or
  `not_applicable`, with a reason — the same rule as gate waivers.
- `manual` and `document` records are met by a `signoff` evidence (who, when, note).
- Evidence on file A says nothing about file B: the status shown is "met on
  `<file>` (sha `ab12…`)", and a newer revision of the same model (`modelKey`
  from `history.ts`) resets it to `open` until checked again.
- `proposed` records never count in totals and never compile until accepted.

## 4. Compile: register → package

`compileRegister(register): { payload: RequirementsPayload; map: Map<recordId, target> }`

- `ids` records → one `EirProfile` → `compileEirToIds` → IDS XML in the package
  (`x`). Each record's rule id becomes the IDS specification identifier, so IDS
  results map back to records without guessing.
- `naming` → the package naming rule (`n`).
- `gate` records → checks of the package gate (`g`), check id = record id.
- `manual` / `document` → not compiled; they stay in the register only.

The supplier sees nothing new: they open the same `#r=` link and get the same
check. The receiver's register reads the results back by id.

## 5. Evidence: results → records (pure)

`applyEvidence(register, { report, ids, gate }): RequirementRegister`

- IDS result per specification id → the matching record's evidence.
- Naming result → the naming record.
- Gate result per check id → the matching record (fingerprint kept).
- Runs when a file is checked in `/delivery/` with a package compiled from the
  register; the register is updated locally and the history keeps every revision.

## 6. Getting requirements in

In order of cost and trust:

1. **By hand**, one record at a time, with source doc/page/clause.
2. **Excel** — extend the existing EIR sheet with columns `ref`, `source`,
   `page`, `category`, `method`, `owner`, `due`, `status`. Existing EIR sheets
   still import (missing columns = defaults).
3. **From an IDS or an EIR profile** — each specification becomes an `ids` record
   (reuses `eir-import`).
4. **From the PDF, locally** — pdf.js extracts text in the browser; a rule-based
   splitter finds numbered clauses with modal verbs (shall / must / deberá /
   doit / muss…, ×10 languages) and offers them as `proposed` records with the
   page and quote filled in. No AI, nothing uploaded.
5. **AI proposals (optional, opt-in)** — only after an explicit consent dialog
   naming the provider and what is sent (the selected pages' text, never the
   model). Output is `proposed` records with a suggested method; a person
   accepts each one. Never auto-approved, never on by default, works without it
   (`feedback_ai_optional_with_quotas`).

## 7. Outputs

- **Compliance matrix** (HTML/PDF with logo, XLSX): record, source, method,
  owner, status, evidence (file + sha + date), reason for waivers. Footer says
  what it is: evidence that checks ran on named files, not a certificate (D-38).
- **BCF** for `not_met` records that point at elements (from IDS failures).
- **Register file** `.register.json` to share or archive; it round-trips.

## 8. Plans and privacy

- Everything above runs in the browser; documents and models never leave the
  device (except opt-in AI, §6.5). Zero infra spend.
- Free: create/import a register, compile to a package, see statuses.
  Pro: the matrix report with logo, XLSX/PDF export, PDF clause extraction.
  Team (server, dark until the first payment): register stored per
  organisation, versions, shared with the project, audit trail.
- No claim of legal or contractual compliance anywhere in the UI or reports.

## 9. Slices

| Slice | Scope | Done when |
|---|---|---|
| TC-1 | `src/lib/tender/`: types, sanitize, status rules, `compileRegister`, `applyEvidence`, register file round-trip. Pure, tested | Tests cover every status transition and the compile ↔ evidence id mapping |
| TC-2 | Register panel in `/delivery/` (Requirements tab): list, add/edit records, source fields, method picker reusing the EIR rule editor; compile into the current package | A register with ids + naming + gate + manual records produces a working `#r=` link |
| TC-3 | Evidence loop: checking a file updates the register; per-record "met on file X"; revision reset | Demo package shows records going open → met / not_met from real checks |
| TC-4 | Excel columns + IDS/EIR import into the register; compliance matrix HTML/PDF/XLSX | Matrix of the demo opens in Excel and prints |
| TC-5 | PDF clause extraction (local, rule-based) → proposed records | A sample EIR PDF yields proposed records with page + quote |
| TC-6 | Opt-in AI proposals | Behind consent; off by default |

## 10. Open questions (hypotheses to test with pilots)

- Do coordinators want the register per **project** or per **package**? Design
  assumes one register compiles to one package; several packages per register
  would need a package filter on each record.
- Is the matrix (TC-4) the thing a client actually asks for? If yes, it is the
  paid hook and should ship before TC-5.
- Which tender documents are most common in our market (Spanish public tenders
  with BIM clauses vs. UK EIR/BEP)? Drives the clause splitter's patterns.
