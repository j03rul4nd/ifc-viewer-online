// The names that this app gives to a discipline, in its ten languages: a project
// made in Spanish says "Arquitectura", and on a German screen it is
// "Architektur". One that somebody wrote in their own words stays as it is.

const WORDS: Readonly<Record<string, string>> = {
  A: 'Architecture|Arquitectura|Architektur|Architettura|Arquitetura|意匠|建筑|สถาปัตยกรรม',
  S: 'Structure|Estructura|Tragwerk|Strutture|Estrutura|構造|结构|โครงสร้าง',
  M: 'Air conditioning|Climatización|Climatització|CVC|Heizung und Lüftung|Climatizzazione|Climatização|空調|暖通|ปรับอากาศ',
  E: 'Electrical|Electricidad|Electricitat|Électricité|Elektro|Impianti elettrici|Elétrica|電気|电气|ไฟฟ้า',
  P: 'Plumbing|Fontanería|Lampisteria|Plomberie|Sanitär|Idraulica|Hidráulica|衛生|给排水|สุขาภิบาล',
  F: 'Fire protection|Protección contra incendios|Protecció contra incendis|Protection incendie|Brandschutz|Antincendio|Proteção contra incêndio|消防|ป้องกันอัคคีภัย',
  C: 'Civil works|Obra civil|VRD|Tiefbau|Opere civili|土木|市政|งานโยธา',
  L: 'Landscape|Paisajismo|Paisatgisme|Paysage|Freianlagen|Paesaggio|Paisagismo|外構|景观|ภูมิทัศน์',
}
const BY = new Map(Object.entries(WORDS).flatMap(([code, l]) => l.split('|').map((w) => [w.toLowerCase(), code] as const)))
/** Its code ('A', 'S'…), or '' when it is not one of ours. */
export const disciplineCode = (word: string | undefined): string => BY.get((word ?? '').trim().toLowerCase()) ?? ''
