// The words that other programs write for a status and a priority. The ones that
// say the same as ours in the languages of an office are understood; of any
// other one its own word is shown beside ours, and never only ours.

import type { Priority, Status } from '../issues/model'

/** Small letters, without accents, and one space between words. */
const plain = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\s_-]+/g, ' ').trim()
const table = <T extends string>(l: ReadonlyArray<readonly [T, string]>): ReadonlyMap<string, T> => new Map(l.flatMap(([k, words]) => words.split(',').map((w) => [plain(w), k] as const)))

/** They say the same as ours: en, de, es, ca, fr, it, pt. */
const SAME_STATUS = table<Status>([
  ['open', 'open,new,active,to do,offen,neu,aktiv,abierto,abierta,nuevo,nueva,obert,oberta,nou,nova,ouvert,ouverte,nouveau,nouvelle,aperto,aperta,nuovo,nuova,aberto,aberta,novo'],
  ['in_progress', 'in progress,in bearbeitung,in arbeit,en curso,en proceso,en curs,en proces,en cours,in corso,in lavorazione,em curso,em andamento'],
  ['resolved', 'resolved,gelöst,behoben,erledigt,resuelto,resuelta,solucionado,solucionada,resolt,resolta,solucionat,solucionada,résolu,résolue,risolto,risolta,resolvido,resolvida'],
  ['closed', 'closed,geschlossen,abgeschlossen,cerrado,cerrada,tancat,tancada,fermé,fermée,clos,close,clôturé,clôturée,chiuso,chiusa,fechado,fechada'],
])
/** Understood, and they say something more than ours. A solution that was refused has to be done. */
const NEAR_STATUS = table<Status>([
  ['open', 'unresolved,not resolved,ungelöst,sin resolver,sense resoldre,non résolu,non résolue,non risolto,não resolvido,reopened,re opened,wieder geöffnet,wiedereröffnet,reabierto,reabierta,reobert,reoberta,rouvert,rouverte,réouvert,réouverte,riaperto,riaperta,reaberto,reaberta'],
  ['open', 'rejected,abgelehnt,zurückgewiesen,rechazado,rechazada,rebutjat,rebutjada,refusé,refusée,rejeté,rejetée,rifiutato,rifiutata,respinto,respinta,rejeitado,rejeitada,recusado,recusada'],
])
const SAME_PRIORITY = table<Priority>([
  ['critical', 'critical,kritisch,crítico,crítica,crític,critique,critico,critica'],
  ['high', 'high,hoch,alto,alta,alt,élevé,élevée,haut,haute,elevato,elevata,elevado,elevada'],
  ['normal', 'normal,medium,mittel,medio,media,mitjà,mitjana,moyen,moyenne,normale,médio,média'],
  ['low', 'low,niedrig,gering,bajo,baja,baix,baixa,bas,basse,faible,basso,bassa,baixo'],
])
const NEAR_PRIORITY = table<Priority>([['critical', 'dringend,urgente,urgent,bloquant,bloccante,bloqueante'], ['high', 'major,important,wichtig,importante'], ['low', 'minor,menor,mineur,mineure,minore']])

export const statusOfWord = (s: string | undefined): Status | undefined => { const t = plain(s ?? ''); return SAME_STATUS.get(t) ?? NEAR_STATUS.get(t) }
export const priorityOfWord = (s: string | undefined): Priority | undefined => { const t = plain(s ?? ''); return SAME_PRIORITY.get(t) ?? NEAR_PRIORITY.get(t) }

/** As they came, when they say something else than ours. */
export interface Theirs { status?: string; priority?: string }
export function theirsOf(status: string | undefined, priority: string | undefined): Theirs | undefined {
  const out: Theirs = { ...(status?.trim() && !SAME_STATUS.has(plain(status)) ? { status: status.trim().slice(0, 80) } : {}), ...(priority?.trim() && !SAME_PRIORITY.has(plain(priority)) ? { priority: priority.trim().slice(0, 80) } : {}) }
  return out.status || out.priority ? out : undefined
}
