// For the tests of the pages: how each language said that the paid plans were still to open. They are open.
/**
 * Sentences from before the sale: "not open yet", "on sale from January", the
 * waitlist, "until then". The offer's closing day (31 January 2027) is not one.
 */
export const NOT_YET: Record<string, RegExp> = {
  en: /not (yet )?(open|on sale)|not on sale|isn't open|on sale (from|in)|billing (opens|starts)|(plan|billing|payments?) opens|early[ -]access|waitlist|until then|\breserv|january/i,
  es: /no están? (abiert|a la venta)|aún no (está|a la venta)|\ba la venta\b|cobro (abre|empieza)|abra (el cobro|tu plan|este plan)|acceso anticipado|lista de espera|hasta entonces|reserv|enero/i,
  de: /noch nicht (geöffnet|erhältlich|käuflich|im Verkauf)|erhältlich ab|abrechnung (startet|öffnet)|abgerechnet wird ab|Plan startet|early[ -]access|warteliste|bis dahin|reservier|januar/i,
  fr: /pas encore (ouvert|en vente)|en vente|ouverture de (la facturation|votre offre|cette offre)|facturation commence|accès anticipé|liste d.attente|d.ici là|réserv|janvier/i,
  pt: /ainda não (estão|está|à venda)|à venda|(faturação|plano) abrir|cobrança começa|acesso antecipado|lista de espera|até lá|reserv|janeiro/i,
  it: /non (sono )?ancora (apert|in vendita)|in vendita|apertura della fatturazione|fatturazione parte|apre (il tuo|questo) piano|accesso anticipato|lista d.attesa|fino ad allora|prenot|gennaio/i,
  ca: /encara no (estan|està oberta|a la venda)|\ba la venda\b|(obri|comença) el (cobrament|teu pla)|cobrament comença|accés anticipat|llista d.espera|fins aleshores|reserv|gener/i,
  zh: /尚未(开放|开售)|开售|开始收费|方案开放时|抢先体验|候补|在此之前|预订|1 ?月/,
  ja: /まだ(販売|開始)|販売開始|発売|課金(開始|は)|プラン開始時|アーリーアクセス|ウェイ(ティング|ト)リスト|それまで|予約|1 ?月/,
  th: /ยังไม่เปิด|เริ่มขาย|เปิดขาย|เปิดเก็บเงิน|เริ่มเรียกเก็บเงิน|แพ็กเกจของคุณเปิด|ก่อนเปิดตัว|ก่อนใคร|รายชื่อรอ|จอง|มกราคม/,
}
