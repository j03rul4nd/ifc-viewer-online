# T-381 — Performance struggle notice + streamed-loading early access

## What shipped
- `src/lib/perf/perf-thresholds.ts` — constants + pure logic: FPS < 20 median over 10 s of interaction, load > 45 s, heap > 80 %, long tasks >= 50 % of interaction, WebGL context lost, memory-class open failure (oom/wasm-abort/oob/array-length/unreachable/gpu-lost). Grace 10 s; opt-out key `ifc.perfNotice.optOut`.
- `src/lib/perf/perf-monitor.ts` — rAF sampled only while the user drags/zooms the canvas (+1 s tail); passive longtask observer; heap read per 1 s bucket; context-loss listener; load timing from LoadManager hooks.
- `src/components/pricing/PerfStruggleNotice.tsx` — bottom card (not a modal): what we measured, free tips (Cats tab, section box), early-access email (`perf_struggle:<trigger>`, lead surface `perf_struggle`), "don't show again".
- App wiring: full viewer only (feedbackAllowed surface rules), once per session, never over another modal; LargeFileDoor counts as the session's prompt.
- Analytics: `perf_struggle_detected` (always, once per trigger), `perf_notice_shown|dismissed|cta_clicked`.
- Copy x10: notice, LargeFileDoor, pre-load memory warning, server-processing door, pro.json big_files, /pricing Pro line (pages regenerated).

## Verified
- tsc 0; vitest perf/notice/parity/analytics/pricing green (pricing pages regenerated); build OK.
- Browser (vite preview, Oriental Pearl 21 MB, CDP CPU throttle 20x): desktop 1366 notice after ~18 s at ~4 FPS; mobile 390 px after ~17 s at ~5 FPS, no horizontal scroll. Shots in `T-381-shots/`.

## Notes
- FPS is rAF rate during interaction (main-thread proxy, not GPU frame time).
- Heap only on Chromium; deviceMemory absent on Safari (sent as null).
