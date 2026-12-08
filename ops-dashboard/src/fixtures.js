// Deterministic fake data: same output every run.
export function fixtureSnapshot(now = new Date('2026-12-08T12:00:00Z')) {
  const weekly = [];
  for (let i = 7; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 7 * 86400000);
    const base = 900 + (7 - i) * 60;
    weekly.push({ week: d.toISOString().slice(0, 10), counts: [base, Math.round(base * 0.31), Math.round(base * 0.12), Math.round(base * 0.1), 4 + (7 - i)] });
  }
  return {
    at: now.toISOString(),
    sources: {
      posthog: { status: 'ok', counts: [4200, 1310, 505, 420, 38], weekly, eventsThisMonth: 182000, emailsBySource: [{ source: 'validation_founder', count: 21 }, { source: 'pricing', count: 9 }, { source: 'landing_footer', count: 8 }] },
      leads: { status: 'ok', leads: 41, waitlist: 27 },
      kv: { status: 'ok', kvWritesToday: 560, spendWritesToday: 260 },
      clerk: { status: 'ok', users: 133, mau: 61 },
      neon: { status: 'not_configured' },
      host: { status: 'ok', totalMb: 7820, availableMb: 3150, workerPaused: false },
    },
  };
}
