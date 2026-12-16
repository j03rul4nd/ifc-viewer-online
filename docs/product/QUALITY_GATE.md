# Quality Gate

Code: `src/lib/quality-gate/gate.ts` (pure, tested in `gate.test.ts`). Decision: D-38.

## Model

- **Policy** (`GatePolicy`): id, integer `version` bumped on every edit, list of checks.
  Check kinds: `min_score`, `ids_pass`, `naming`, `rule_max` (validator rule
  failures ≤ max, e.g. `RULE_DUPLICATE_GUID`), `clash_max` (open clashes after
  exclusions). Each check has a severity: `blocking`, `observation` or `review`.
- **Evidence** (`GateEvidence`): the delivery `SubmissionReport`
  (`src/lib/delivery/submission.ts`) plus optional clash counts and a
  processing error. The gate never re-runs checks; it judges what ran.
- **Waiver** (`GateWaiver`): check id, non-empty reason, who, when, optional
  expiry. A waived failure counts as an observation.

## Outcome precedence

1. `processing_error` — no report, a crash, or an invalid policy.
2. `rejected` — any blocking check failed (and is not waived).
3. `pending_review` — a review check failed, or any check had no evidence.
   Missing evidence never approves silently.
4. `approved_with_observations` — only observation failures or waivers.
5. `approved`.

## Evidence binding

The result carries the file sha256, the policy id/version/fingerprint
(sha-256 of its canonical JSON) and the evaluation time, then a fingerprint of
the whole result (`verifyGateResult` detects edits). Like the delivery report,
this proves the result was not edited and which bytes/policy it refers to; it
does not prove who ran it (that is the signed certificate) and it is **not a
certification of compliance**.

## Next (see PRODUCT_STRATEGY §6)

QG-2, QG-3 and QG-4 done (panel, branded report, BCF, local history with regressions against the previous revision). QG-5 done: turning on the clash check in the policy makes each checked file get an in-file scan (duplicated elements; structure against pipes, ducts and cables in the same file), stored per policy id + file sha256. No scan means "missing", never "pass". Clashes between separate models stay in the viewer clash panel.
