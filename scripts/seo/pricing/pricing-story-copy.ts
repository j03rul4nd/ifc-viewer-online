// ─── Pricing page story ×10 (T-436): hero → 3 scenes → plans → comparison → objections → close ──
// Placeholders: {e} models with errors, {t} models checked (PostHog, Nov 2026), {s} Solibri a year,
// {r} certified pack once, {p} Pro a month. All filled with numbers formatted for the language.

import type { PricingLang } from '../../../src/lib/pricing/pricing-paths'

/** Real figure: web validations with errors / total (PostHog, November 2026). */
export const MODELS_WITH_ERRORS = 2759
export const MODELS_CHECKED = 6985

export interface StoryScene { name: string; title: string; body: string; alt?: string }
export interface StoryCopy {
  h1: string
  lead: string
  validationStat: string
  cta: string
  toPlans: string
  scenesH2: string
  scenes: [StoryScene, StoryScene, StoryScene]
  cmpH2: string
  cmpCols: [string, string, string]
  cmpRows: Record<'time' | 'price' | 'privacy', { label: string; cells: [string, string, string] }>
  cmpNote: string
  faqH2: string
  faq: { q: string; a: string }[]
  closeH2: string
  closeNote: string
}

const en: StoryCopy = {
  h1: 'From your first IFC to the final handover',
  lead: 'Check a model for free, send your client a report or keep track of every version on your own or with your team.',
  validationStat: 'About 4 in 10 models checked on this site had errors ({e} of {t}, November 2026). Find yours before your client does.',
  cta: 'Check your model for free',
  toPlans: 'See the plans',
  scenesH2: 'From a rejected model to a certified delivery',
  scenes: [
    { name: '1 · Check', title: 'What they would send it back for', body: 'Open the IFC and see the Health Score and the issues that would get the model rejected, in plain words.', alt: 'Real capture: Health Score and validation issues of an IFC model in the viewer' },
    { name: '2 · Fix', title: 'Fix them all at once', body: 'Fix issues one by one for free in the browser, or all at once with the one-off report.', alt: 'Real capture: validation panel of an IFC model with errors, the offer to fix everything with a certificate and the list of issues' },
    { name: '3 · Send certified', title: 'Corrected IFC + report with your logo + verifiable link', body: 'Hand over the corrected file with a report your client can check from a link.', alt: 'Real capture: delivery report verdict “Meets the delivery requirements” with its first checks passed' },
  ],
  cmpH2: 'Compared with the usual options',
  cmpCols: ['By hand in Revit', 'Solibri', 'IFC Viewer Online'],
  cmpRows: {
    time: { label: 'Time', cells: ['Hours per model, checking element by element', 'Fast once installed and learned', 'Minutes in the browser, nothing to install'] },
    price: { label: 'Price', cells: ['Your Revit licence plus your hours', 'From {s} a year', 'Free to check · {r} once · Pro {p} a month'] },
    privacy: { label: 'Privacy', cells: ['Stays on your computer', 'Stays on your computer (desktop app)', 'The free check runs in your browser: the IFC does not leave your device'] },
  },
  cmpNote: 'Solibri price from its public price list. Times are indicative and depend on the model.',
  faqH2: 'Before you pay',
  faq: [
    { q: 'Is my file uploaded?', a: 'No. The free check and the report run in your browser: the IFC does not leave your device to be checked. A paid report keeps only what you hand over (the report, the fixed file and the link) for 12 months; the original IFC is never stored.' },
    { q: 'What happens in January?', a: 'Paid plans go on sale in January 2027. Until then everything free keeps working, and you can reserve the one-off report without paying anything.' },
    { q: 'Is there a founding discount?', a: 'Yes: {d}% off the first year, on yearly billing only, for Pro and Project. {f} places, and the offer closes on 31 January 2027. After the first year the normal price applies.' },
    { q: 'Can I cancel?', a: 'Yes, any time, from your account. There is no minimum term on the monthly plan.' },
    { q: 'What if I do not need it every month?', a: 'Buy one report for {r}, once, with no subscription.' },
  ],
  closeH2: 'Find out today if your model would come back',
  closeNote: 'Founding customers: {d}% off the first year on yearly billing, {f} places · on sale from January 2027.',
}

const es: StoryCopy = {
  h1: 'Tus proyectos BIM, de la primera versión a la entrega final',
  lead: 'Revisa un modelo gratis, entrega un informe al cliente o lleva el historial de tus proyectos por tu cuenta o en equipo.',
  validationStat: 'Cerca de 4 de cada 10 modelos revisados en esta web tenían errores ({e} de {t}, noviembre de 2026). Encuentra los tuyos antes que tu cliente.',
  cta: 'Revisa tu modelo gratis',
  toPlans: 'Ver los planes',
  scenesH2: 'De un modelo devuelto a una entrega certificada',
  scenes: [
    { name: '1 · Validar', title: 'Lo que haría que te lo devolvieran', body: 'Abre el IFC y ve el Health Score y los problemas que harían que te rechazaran el modelo, en lenguaje claro.', alt: 'Captura real: Health Score e incidencias de validación de un modelo IFC en el visor' },
    { name: '2 · Arreglar', title: 'Arréglalos todos de golpe', body: 'Corrige uno a uno gratis en el navegador, o todos de golpe con el informe puntual.', alt: 'Captura real: panel de validación de un modelo IFC con errores, la oferta de arreglarlo todo con certificado y la lista de problemas' },
    { name: '3 · Enviar certificado', title: 'IFC corregido + informe con tu logo + enlace verificable', body: 'Entrega el archivo corregido con un informe que tu cliente puede comprobar desde un enlace.', alt: 'Captura real: veredicto del informe de entrega «Cumple los requisitos de entrega» con sus primeras comprobaciones superadas' },
  ],
  cmpH2: 'Frente a las opciones de siempre',
  cmpCols: ['A mano en Revit', 'Solibri', 'IFC Viewer Online'],
  cmpRows: {
    time: { label: 'Tiempo', cells: ['Horas por modelo, revisando elemento a elemento', 'Rápido una vez instalado y aprendido', 'Minutos en el navegador, sin instalar nada'] },
    price: { label: 'Precio', cells: ['Tu licencia de Revit más tus horas', 'Desde {s} al año', 'Revisar gratis · {r} una vez · Pro {p} al mes'] },
    privacy: { label: 'Privacidad', cells: ['Se queda en tu ordenador', 'Se queda en tu ordenador (aplicación de escritorio)', 'La revisión gratuita va en tu navegador: el IFC no sale de tu dispositivo'] },
  },
  cmpNote: 'Precio de Solibri según su tarifa pública. Los tiempos son orientativos y dependen del modelo.',
  faqH2: 'Antes de pagar',
  faq: [
    { q: '¿Se sube mi archivo?', a: 'No. La revisión gratuita y el informe se hacen en tu navegador: el IFC no sale de tu equipo para revisarse. Un informe de pago guarda solo lo que entregas (el informe, el archivo corregido y el enlace) durante 12 meses; el IFC original nunca se guarda.' },
    { q: '¿Qué pasa en enero?', a: 'Los planes de pago salen a la venta en enero de 2027. Hasta entonces todo lo gratuito sigue funcionando y puedes reservar el informe puntual sin pagar nada.' },
    { q: '¿Hay descuento de fundador?', a: 'Sí: un {d} % de descuento el primer año, solo con pago anual, en Pro y Proyecto. {f} plazas, y la oferta se cierra el 31 de enero de 2027. Después del primer año se aplica el precio normal.' },
    { q: '¿Puedo cancelar?', a: 'Sí, cuando quieras, desde tu cuenta. El plan mensual no tiene permanencia.' },
    { q: '¿Y si no lo necesito cada mes?', a: 'Compra un informe puntual por {r}, una sola vez, sin suscripción.' },
  ],
  closeH2: 'Descubre hoy si te devolverían el modelo',
  closeNote: 'Clientes fundadores: {d} % de descuento el primer año con pago anual, {f} plazas · a la venta desde enero de 2027.',
}

const de: StoryCopy = {
  h1: 'Vom ersten IFC-Modell bis zur Übergabe',
  lead: 'Prüfen Sie ein Modell kostenlos, versenden Sie einen Bericht oder verfolgen Sie alle Versionen allein oder im Team.',
  validationStat: 'Rund 4 von 10 auf dieser Website geprüften Modellen hatten Fehler ({e} von {t}, November 2026). Finden Sie Ihre, bevor es Ihr Auftraggeber tut.',
  cta: 'Modell kostenlos prüfen',
  toPlans: 'Pläne ansehen',
  scenesH2: 'Vom zurückgewiesenen Modell zur zertifizierten Lieferung',
  scenes: [
    { name: '1 · Prüfen', title: 'Woran es zurückgeschickt würde', body: 'Öffnen Sie die IFC und sehen Sie den Health Score und die Probleme, die zur Ablehnung führen würden, in klaren Worten.', alt: 'Echter Screenshot: Health Score und Prüfergebnisse eines IFC-Modells im Viewer' },
    { name: '2 · Beheben', title: 'Alle auf einmal beheben', body: 'Beheben Sie Probleme kostenlos einzeln im Browser oder alle auf einmal mit dem Zertifikatspaket.', alt: 'Echter Screenshot: Prüfbereich eines IFC-Modells mit Fehlern, das Angebot, alles mit Zertifikat zu beheben, und die Liste der Probleme' },
    { name: '3 · Zertifiziert senden', title: 'Korrigierte IFC + Bericht mit Ihrem Logo + prüfbarer Link', body: 'Übergeben Sie die korrigierte Datei mit einem Bericht, den Ihr Auftraggeber über einen Link prüfen kann.', alt: 'Echter Screenshot: Urteil des Lieferberichts „Erfüllt die Lieferanforderungen“ mit den ersten bestandenen Prüfungen' },
  ],
  cmpH2: 'Im Vergleich zu den üblichen Wegen',
  cmpCols: ['Von Hand in Revit', 'Solibri', 'IFC Viewer Online'],
  cmpRows: {
    time: { label: 'Zeit', cells: ['Stunden pro Modell, Element für Element', 'Schnell, sobald installiert und erlernt', 'Minuten im Browser, nichts zu installieren'] },
    price: { label: 'Preis', cells: ['Ihre Revit-Lizenz plus Ihre Stunden', 'Ab {s} pro Jahr', 'Prüfen kostenlos · {r} einmalig · Pro {p} pro Monat'] },
    privacy: { label: 'Datenschutz', cells: ['Bleibt auf Ihrem Rechner', 'Bleibt auf Ihrem Rechner (Desktop-App)', 'Die kostenlose Prüfung läuft im Browser: die IFC verlässt Ihr Gerät nicht'] },
  },
  cmpNote: 'Solibri-Preis laut öffentlicher Preisliste. Zeiten sind Richtwerte und hängen vom Modell ab.',
  faqH2: 'Bevor Sie zahlen',
  faq: [
    { q: 'Wird meine Datei hochgeladen?', a: 'Nein. Die kostenlose Prüfung und der Bericht laufen in Ihrem Browser: Das IFC verlässt Ihr Gerät für die Prüfung nicht. Ein bezahlter Bericht speichert nur, was Sie übergeben (Bericht, korrigierte Datei und Link), für 12 Monate; das Original-IFC wird nie gespeichert.' },
    { q: 'Was passiert im Januar?', a: 'Die kostenpflichtigen Pläne sind ab Januar 2027 erhältlich. Bis dahin funktioniert alles Kostenlose weiter, und Sie können das Zertifikatspaket ohne Zahlung reservieren.' },
    { q: 'Gibt es einen Gründerrabatt?', a: 'Ja: {d} % Rabatt im ersten Jahr, nur bei jährlicher Zahlung, für Pro und Projekt. {f} Plätze; das Angebot endet am 31. Januar 2027. Nach dem ersten Jahr gilt der normale Preis.' },
    { q: 'Kann ich kündigen?', a: 'Ja, jederzeit in Ihrem Konto. Der Monatsplan hat keine Mindestlaufzeit.' },
    { q: 'Und wenn ich es nicht jeden Monat brauche?', a: 'Kaufen Sie ein Zertifikatspaket für {r}, einmalig, ohne Abo.' },
  ],
  closeH2: 'Finden Sie heute heraus, ob Ihr Modell zurückkäme',
  closeNote: 'Gründerkunden: {d} % Rabatt im ersten Jahr bei jährlicher Zahlung, {f} Plätze · erhältlich ab Januar 2027.',
}

const fr: StoryCopy = {
  h1: 'Vos projets BIM, de la première version à la livraison',
  lead: 'Vérifiez une maquette gratuitement, envoyez un rapport au client ou suivez les versions en solo ou en équipe.',
  validationStat: 'Environ 4 modèles sur 10 vérifiés sur ce site avaient des erreurs ({e} sur {t}, novembre 2026). Trouvez les vôtres avant votre client.',
  cta: 'Vérifier mon modèle gratuitement',
  toPlans: 'Voir les offres',
  scenesH2: 'D’un modèle renvoyé à une livraison certifiée',
  scenes: [
    { name: '1 · Vérifier', title: 'Ce qui le ferait revenir', body: 'Ouvrez l’IFC et voyez le Health Score et les problèmes qui feraient rejeter le modèle, en termes clairs.', alt: 'Capture réelle : Health Score et anomalies de validation d’un modèle IFC dans la visionneuse' },
    { name: '2 · Corriger', title: 'Tout corriger d’un coup', body: 'Corrigez un par un gratuitement dans le navigateur, ou tout d’un coup avec le pack certifié.', alt: 'Capture réelle : panneau de validation d’un modèle IFC avec erreurs, l’offre de tout corriger avec certificat et la liste des problèmes' },
    { name: '3 · Envoyer certifié', title: 'IFC corrigé + rapport à votre logo + lien vérifiable', body: 'Remettez le fichier corrigé avec un rapport que votre client peut vérifier depuis un lien.', alt: 'Capture réelle : verdict du rapport de livraison « Respecte les exigences de livraison » avec ses premiers contrôles réussis' },
  ],
  cmpH2: 'Face aux solutions habituelles',
  cmpCols: ['À la main dans Revit', 'Solibri', 'IFC Viewer Online'],
  cmpRows: {
    time: { label: 'Temps', cells: ['Des heures par modèle, élément par élément', 'Rapide une fois installé et maîtrisé', 'Quelques minutes dans le navigateur, rien à installer'] },
    price: { label: 'Prix', cells: ['Votre licence Revit plus vos heures', 'À partir de {s} par an', 'Vérification gratuite · {r} une fois · Pro {p} par mois'] },
    privacy: { label: 'Confidentialité', cells: ['Reste sur votre ordinateur', 'Reste sur votre ordinateur (application de bureau)', 'La vérification gratuite se fait dans le navigateur : l’IFC ne quitte pas votre appareil'] },
  },
  cmpNote: 'Prix de Solibri selon son tarif public. Les temps sont indicatifs et dépendent du modèle.',
  faqH2: 'Avant de payer',
  faq: [
    { q: 'Mon fichier est-il envoyé ?', a: 'Non. La vérification gratuite et le rapport se font dans votre navigateur : l’IFC ne quitte pas votre appareil pour être vérifié. Un rapport payant conserve seulement ce que vous remettez (le rapport, le fichier corrigé et le lien) pendant 12 mois ; l’IFC original n’est jamais stocké.' },
    { q: 'Que se passe-t-il en janvier ?', a: 'Les offres payantes sont en vente à partir de janvier 2027. D’ici là, tout le gratuit continue de fonctionner et vous pouvez réserver le pack certifié sans rien payer.' },
    { q: 'Y a-t-il une remise fondateur ?', a: 'Oui : {d} % de remise la première année, en paiement annuel uniquement, pour Pro et Projet. {f} places, et l’offre se termine le 31 janvier 2027. Après la première année, le prix normal s’applique.' },
    { q: 'Puis-je résilier ?', a: 'Oui, à tout moment, depuis votre compte. L’offre mensuelle est sans engagement.' },
    { q: 'Et si je n’en ai pas besoin tous les mois ?', a: 'Achetez un pack certifié pour {r}, une seule fois, sans abonnement.' },
  ],
  closeH2: 'Sachez dès aujourd’hui si on vous renverrait le modèle',
  closeNote: 'Clients fondateurs : {d} % de remise la première année en paiement annuel, {f} places · en vente dès janvier 2027.',
}

const pt: StoryCopy = {
  h1: 'Os seus projetos BIM, da primeira versão à entrega final',
  lead: 'Verifique um modelo grátis, envie um relatório ao cliente ou acompanhe as versões a título individual ou em equipa.',
  validationStat: 'Cerca de 4 em cada 10 modelos verificados neste site tinham erros ({e} de {t}, novembro de 2026). Encontre os seus antes do seu cliente.',
  cta: 'Verifique o seu modelo grátis',
  toPlans: 'Ver os planos',
  scenesH2: 'De um modelo devolvido a uma entrega certificada',
  scenes: [
    { name: '1 · Validar', title: 'O que faria com que o devolvessem', body: 'Abra o IFC e veja o Health Score e os problemas que fariam rejeitar o modelo, em linguagem clara.', alt: 'Captura real: Health Score e problemas de validação de um modelo IFC no visualizador' },
    { name: '2 · Corrigir', title: 'Corrija todos de uma vez', body: 'Corrija um a um grátis no navegador, ou todos de uma vez com o pacote certificado.', alt: 'Captura real: painel de validação de um modelo IFC com erros, a oferta de corrigir tudo com certificado e a lista de problemas' },
    { name: '3 · Enviar certificado', title: 'IFC corrigido + relatório com o seu logótipo + link verificável', body: 'Entregue o ficheiro corrigido com um relatório que o seu cliente pode verificar a partir de um link.', alt: 'Captura real: veredicto do relatório de entrega «Cumpre os requisitos de entrega» com as primeiras verificações aprovadas' },
  ],
  cmpH2: 'Face às opções de sempre',
  cmpCols: ['À mão no Revit', 'Solibri', 'IFC Viewer Online'],
  cmpRows: {
    time: { label: 'Tempo', cells: ['Horas por modelo, elemento a elemento', 'Rápido depois de instalado e aprendido', 'Minutos no navegador, sem instalar nada'] },
    price: { label: 'Preço', cells: ['A sua licença do Revit mais as suas horas', 'Desde {s} por ano', 'Verificar grátis · {r} uma vez · Pro {p} por mês'] },
    privacy: { label: 'Privacidade', cells: ['Fica no seu computador', 'Fica no seu computador (aplicação de secretária)', 'A verificação grátis corre no navegador: o IFC não sai do seu dispositivo'] },
  },
  cmpNote: 'Preço do Solibri segundo a sua tabela pública. Os tempos são indicativos e dependem do modelo.',
  faqH2: 'Antes de pagar',
  faq: [
    { q: 'O meu ficheiro é carregado?', a: 'Não. A verificação gratuita e o relatório são feitos no seu navegador: o IFC não sai do seu dispositivo para ser verificado. Um relatório pago guarda só o que você entrega (o relatório, o arquivo corrigido e o link) durante 12 meses; o IFC original nunca é guardado.' },
    { q: 'O que acontece em janeiro?', a: 'Os planos pagos ficam à venda em janeiro de 2027. Até lá, tudo o que é grátis continua a funcionar e pode reservar o pacote certificado sem pagar nada.' },
    { q: 'Há desconto de fundador?', a: 'Sim: {d}% de desconto no primeiro ano, só com pagamento anual, no Pro e no Projeto. {f} vagas, e a oferta termina em 31 de janeiro de 2027. Depois do primeiro ano aplica-se o preço normal.' },
    { q: 'Posso cancelar?', a: 'Sim, quando quiser, na sua conta. O plano mensal não tem fidelização.' },
    { q: 'E se não precisar todos os meses?', a: 'Compre um pacote certificado por {r}, uma só vez, sem subscrição.' },
  ],
  closeH2: 'Descubra hoje se o seu modelo seria devolvido',
  closeNote: 'Clientes fundadores: {d}% de desconto no primeiro ano com pagamento anual, {f} vagas · à venda a partir de janeiro de 2027.',
}

const it: StoryCopy = {
  h1: 'I tuoi progetti BIM, dalla prima versione alla consegna finale',
  lead: 'Verifica un modello gratis, invia un report al cliente o segui le versioni da solo o in gruppo.',
  validationStat: 'Circa 4 modelli su 10 verificati su questo sito avevano errori ({e} su {t}, novembre 2026). Trova i tuoi prima del tuo cliente.',
  cta: 'Verifica il tuo modello gratis',
  toPlans: 'Vedi i piani',
  scenesH2: 'Da un modello respinto a una consegna certificata',
  scenes: [
    { name: '1 · Verificare', title: 'Cosa te lo farebbe rimandare', body: 'Apri l’IFC e vedi l’Health Score e i problemi che farebbero respingere il modello, in parole semplici.', alt: 'Cattura reale: Health Score e problemi di validazione di un modello IFC nel visualizzatore' },
    { name: '2 · Correggere', title: 'Correggili tutti in una volta', body: 'Correggi uno per uno gratis nel browser, o tutti in una volta con il pacchetto certificato.', alt: 'Cattura reale: pannello di validazione di un modello IFC con errori, l’offerta di correggere tutto con certificato e l’elenco dei problemi' },
    { name: '3 · Inviare certificato', title: 'IFC corretto + report con il tuo logo + link verificabile', body: 'Consegna il file corretto con un report che il cliente può verificare da un link.', alt: 'Cattura reale: verdetto del report di consegna «Rispetta i requisiti di consegna» con i primi controlli superati' },
  ],
  cmpH2: 'Rispetto alle soluzioni di sempre',
  cmpCols: ['A mano in Revit', 'Solibri', 'IFC Viewer Online'],
  cmpRows: {
    time: { label: 'Tempo', cells: ['Ore per modello, elemento per elemento', 'Veloce una volta installato e imparato', 'Minuti nel browser, niente da installare'] },
    price: { label: 'Prezzo', cells: ['La tua licenza Revit più le tue ore', 'Da {s} all’anno', 'Verifica gratis · {r} una volta · Pro {p} al mese'] },
    privacy: { label: 'Privacy', cells: ['Resta sul tuo computer', 'Resta sul tuo computer (app desktop)', 'La verifica gratuita avviene nel browser: l’IFC non lascia il tuo dispositivo'] },
  },
  cmpNote: 'Prezzo di Solibri dal listino pubblico. I tempi sono indicativi e dipendono dal modello.',
  faqH2: 'Prima di pagare',
  faq: [
    { q: 'Il mio file viene caricato?', a: 'No. La verifica gratuita e il report si fanno nel tuo browser: l’IFC non lascia il tuo dispositivo per essere verificato. Un report a pagamento conserva solo ciò che consegni (il report, il file corretto e il link) per 12 mesi; l’IFC originale non viene mai conservato.' },
    { q: 'Cosa succede a gennaio?', a: 'I piani a pagamento sono in vendita da gennaio 2027. Fino ad allora tutto ciò che è gratuito continua a funzionare e puoi prenotare il pacchetto certificato senza pagare nulla.' },
    { q: 'C’è uno sconto fondatori?', a: 'Sì: {d}% di sconto il primo anno, solo con pagamento annuale, per Pro e Progetto. {f} posti, e l’offerta chiude il 31 gennaio 2027. Dopo il primo anno si applica il prezzo normale.' },
    { q: 'Posso disdire?', a: 'Sì, quando vuoi, dal tuo account. Il piano mensile non ha vincoli di durata.' },
    { q: 'E se non mi serve ogni mese?', a: 'Acquista un pacchetto certificato a {r}, una sola volta, senza abbonamento.' },
  ],
  closeH2: 'Scopri oggi se il tuo modello tornerebbe indietro',
  closeNote: 'Clienti fondatori: {d}% di sconto il primo anno con pagamento annuale, {f} posti · in vendita da gennaio 2027.',
}

const ca: StoryCopy = {
  h1: 'Els teus projectes BIM, de la primera versió al lliurament final',
  lead: 'Revisa un model de franc, lliura un informe al client o segueix l’historial dels projectes pel teu compte o en equip.',
  validationStat: 'Prop de 4 de cada 10 models revisats en aquest web tenien errors ({e} de {t}, novembre de 2026). Troba els teus abans que el teu client.',
  cta: 'Revisa el teu model de franc',
  toPlans: 'Veure els plans',
  scenesH2: 'D’un model retornat a un lliurament certificat',
  scenes: [
    { name: '1 · Validar', title: 'El que faria que te’l tornessin', body: 'Obre l’IFC i veu el Health Score i els problemes que farien que et rebutgessin el model, en llenguatge clar.', alt: 'Captura real: Health Score i incidències de validació d’un model IFC al visor' },
    { name: '2 · Arreglar', title: 'Arregla’ls tots de cop', body: 'Corregeix-los un a un de franc al navegador, o tots de cop amb el paquet certificat.', alt: 'Captura real: panell de validació d’un model IFC amb errors, l’oferta d’arreglar-ho tot amb certificat i la llista de problemes' },
    { name: '3 · Enviar certificat', title: 'IFC corregit + informe amb el teu logotip + enllaç verificable', body: 'Lliura el fitxer corregit amb un informe que el teu client pot comprovar des d’un enllaç.', alt: 'Captura real: veredicte de l’informe de lliurament «Compleix els requisits de lliurament» amb les primeres comprovacions superades' },
  ],
  cmpH2: 'Davant de les opcions de sempre',
  cmpCols: ['A mà a Revit', 'Solibri', 'IFC Viewer Online'],
  cmpRows: {
    time: { label: 'Temps', cells: ['Hores per model, element a element', 'Ràpid un cop instal·lat i après', 'Minuts al navegador, sense instal·lar res'] },
    price: { label: 'Preu', cells: ['La teva llicència de Revit més les teves hores', 'Des de {s} l’any', 'Revisar de franc · {r} un cop · Pro {p} al mes'] },
    privacy: { label: 'Privadesa', cells: ['Es queda al teu ordinador', 'Es queda al teu ordinador (aplicació d’escriptori)', 'La revisió gratuïta va al navegador: l’IFC no surt del teu dispositiu'] },
  },
  cmpNote: 'Preu de Solibri segons la tarifa pública. Els temps són orientatius i depenen del model.',
  faqH2: 'Abans de pagar',
  faq: [
    { q: 'Es puja el meu fitxer?', a: 'No. La revisió gratuïta i l’informe es fan al teu navegador: l’IFC no surt del teu equip per revisar-se. Un informe de pagament desa només el que lliures (l’informe, el fitxer corregit i l’enllaç) durant 12 mesos; l’IFC original no es desa mai.' },
    { q: 'Què passa al gener?', a: 'Els plans de pagament surten a la venda el gener de 2027. Fins aleshores tot el que és gratuït continua funcionant i pots reservar el paquet certificat sense pagar res.' },
    { q: 'Hi ha descompte de fundador?', a: 'Sí: un {d} % de descompte el primer any, només amb pagament anual, a Pro i Projecte. {f} places, i l’oferta es tanca el 31 de gener de 2027. Després del primer any s’aplica el preu normal.' },
    { q: 'Puc cancel·lar?', a: 'Sí, quan vulguis, des del teu compte. El pla mensual no té permanència.' },
    { q: 'I si no el necessito cada mes?', a: 'Compra un paquet certificat per {r}, un sol cop, sense subscripció.' },
  ],
  closeH2: 'Descobreix avui si et tornarien el model',
  closeNote: 'Clients fundadors: {d} % de descompte el primer any amb pagament anual, {f} places · a la venda des del gener de 2027.',
}

const zh: StoryCopy = {
  h1: '从第一个版本到最终交付，管理你的 BIM 项目',
  lead: '免费检查模型，向客户提交报告，或独自及与团队一起跟踪项目的每个版本。',
  validationStat: '本站检查过的模型中约有十分之四存在错误（2026 年 11 月，{t} 个中有 {e} 个）。在客户发现之前先找到问题。',
  cta: '免费检查您的模型',
  toPlans: '查看方案',
  scenesH2: '从被退回的模型到经认证的交付',
  scenes: [
    { name: '1 · 检查', title: '会导致模型被退回的问题', body: '打开 IFC，即可看到健康评分以及会导致模型被拒收的问题，用通俗的语言说明。', alt: '真实截图：查看器中 IFC 模型的健康评分和校验问题' },
    { name: '2 · 修复', title: '一次性全部修复', body: '在浏览器中免费逐个修复，或使用认证包一次性全部修复。', alt: '真实截图：含错误的 IFC 模型的校验面板，带证书一次性全部修复的选项以及问题列表' },
    { name: '3 · 认证后发送', title: '修正后的 IFC + 带您标志的报告 + 可验证链接', body: '交付修正后的文件和一份客户可通过链接核验的报告。', alt: '真实截图：交付报告结论“满足交付要求”及前几项已通过的检查' },
  ],
  cmpH2: '与常见做法对比',
  cmpCols: ['在 Revit 中手动处理', 'Solibri', 'IFC Viewer Online'],
  cmpRows: {
    time: { label: '时间', cells: ['每个模型数小时，逐个构件检查', '安装并学会后速度快', '在浏览器中几分钟，无需安装'] },
    price: { label: '价格', cells: ['Revit 许可费加上您的工时', '每年 {s} 起', '免费检查 · 一次性 {r} · Pro 每月 {p}'] },
    privacy: { label: '隐私', cells: ['留在您的电脑上', '留在您的电脑上（桌面应用）', '免费检查在浏览器中运行：IFC 不会离开您的设备'] },
  },
  cmpNote: 'Solibri 价格来自其公开价目表。时间仅供参考，取决于模型。',
  faqH2: '付款之前',
  faq: [
    { q: '我的文件会被上传吗？', a: '不会。免费检查和报告都在您的浏览器中完成：IFC 不会为了检查而离开您的设备。付费报告只保存您交付的内容（报告、修正后的文件和链接）12 个月；原始 IFC 从不保存。' },
    { q: '一月份会发生什么？', a: '付费方案将于 2027 年 1 月开售。在此之前，所有免费功能照常可用，您也可以免费预订认证包。' },
    { q: '有创始优惠吗？', a: '有：Pro 和项目方案仅限年付，第一年享 {d}% 折扣。名额 {f} 个，优惠于 2027 年 1 月 31 日截止。第一年之后恢复正常价格。' },
    { q: '可以取消吗？', a: '可以，随时在您的账户中取消。月付方案没有最短期限。' },
    { q: '如果我不是每个月都需要呢？', a: '一次性购买一个认证包，价格 {r}，无需订阅。' },
  ],
  closeH2: '今天就看看您的模型会不会被退回',
  closeNote: '创始客户：年付第一年 {d}% 折扣，名额 {f} 个 · 2027 年 1 月开售。',
}

const ja: StoryCopy = {
  h1: 'BIM プロジェクトの初版から最終納品まで',
  lead: 'モデルの無料チェック、顧客への報告書の提出、個人やチームでのバージョン管理ができます。',
  validationStat: 'このサイトでチェックされたモデルの約 10 件に 4 件にエラーがありました（2026 年 11 月、{t} 件中 {e} 件）。クライアントより先に見つけましょう。',
  cta: '無料でモデルをチェック',
  toPlans: 'プランを見る',
  scenesH2: '差し戻されたモデルから、認証付きの納品へ',
  scenes: [
    { name: '1 · チェック', title: '差し戻しの原因になる問題', body: 'IFC を開くと、ヘルススコアと、モデルが却下される原因になる問題がわかりやすく表示されます。', alt: '実際の画面：ビューアーでの IFC モデルのヘルススコアと検証結果' },
    { name: '2 · 修正', title: 'まとめて一度に修正', body: 'ブラウザーで 1 つずつ無料で修正するか、認証パックでまとめて修正できます。', alt: '実際の画面：エラーのある IFC モデルの検証パネル、証明書付きで一括修正する提案と問題の一覧' },
    { name: '3 · 認証付きで送る', title: '修正済み IFC + 自社ロゴ入りレポート + 検証可能なリンク', body: '修正済みファイルと、クライアントがリンクから確認できるレポートを納品します。', alt: '実際の画面：納品レポートの判定「納品要件を満たしています」と合格した最初のチェック' },
  ],
  cmpH2: 'よくある方法との比較',
  cmpCols: ['Revit で手作業', 'Solibri', 'IFC Viewer Online'],
  cmpRows: {
    time: { label: '時間', cells: ['1 モデルあたり数時間、要素ごとに確認', 'インストールして習得すれば速い', 'ブラウザーで数分、インストール不要'] },
    price: { label: '価格', cells: ['Revit のライセンス費と作業時間', '年 {s} から', 'チェック無料 · 1 回 {r} · Pro 月 {p}'] },
    privacy: { label: 'プライバシー', cells: ['お使いの PC に残ります', 'お使いの PC に残ります（デスクトップアプリ）', '無料チェックはブラウザー内で実行：IFC はデバイスから出ません'] },
  },
  cmpNote: 'Solibri の価格は公開価格表によります。時間は目安で、モデルによって異なります。',
  faqH2: 'お支払いの前に',
  faq: [
    { q: 'ファイルはアップロードされますか？', a: 'いいえ。無料チェックとレポートはブラウザで行われ、IFC がチェックのために端末から出ることはありません。有料レポートが保管するのは納品するもの（レポート、修正済みファイル、リンク）だけで、期間は 12 か月。元の IFC は保存しません。' },
    { q: '1 月には何が起きますか？', a: '有料プランは 2027 年 1 月に販売を開始します。それまでは無料機能はすべてそのまま使え、認証パックは支払いなしで予約できます。' },
    { q: '創業者割引はありますか？', a: 'はい：Pro とプロジェクトの年払いに限り、初年度 {d}% オフ。枠は {f} 社、2027 年 1 月 31 日で締め切ります。2 年目以降は通常価格です。' },
    { q: '解約できますか？', a: 'はい、いつでもアカウントから解約できます。月額プランに最低契約期間はありません。' },
    { q: '毎月は必要ない場合は？', a: '認証パックを {r} で 1 回だけ購入できます。サブスクリプションは不要です。' },
  ],
  closeH2: 'モデルが差し戻されるかどうか、今日確かめましょう',
  closeNote: '創業者顧客：年払いで初年度 {d}% オフ、{f} 社限定 · 2027 年 1 月販売開始。',
}

const th: StoryCopy = {
  h1: 'ดูแลโครงการ BIM ตั้งแต่รุ่นแรกจนถึงส่งมอบงาน',
  lead: 'ตรวจโมเดลฟรี ส่งรายงานให้ลูกค้า หรือติดตามประวัติแต่ละรุ่นด้วยตัวเองหรือร่วมกับทีม',
  validationStat: 'ประมาณ 4 ใน 10 ของโมเดลที่ตรวจบนเว็บไซต์นี้มีข้อผิดพลาด ({e} จาก {t}, พฤศจิกายน 2026) หาข้อผิดพลาดของคุณก่อนลูกค้าจะเจอ',
  cta: 'ตรวจโมเดลของคุณฟรี',
  toPlans: 'ดูแผน',
  scenesH2: 'จากโมเดลที่ถูกตีกลับ สู่การส่งมอบที่ได้รับการรับรอง',
  scenes: [
    { name: '1 · ตรวจสอบ', title: 'ปัญหาที่ทำให้โมเดลถูกตีกลับ', body: 'เปิดไฟล์ IFC แล้วดู Health Score และปัญหาที่จะทำให้โมเดลถูกปฏิเสธ ด้วยภาษาที่เข้าใจง่าย', alt: 'ภาพหน้าจอจริง: Health Score และปัญหาการตรวจสอบของโมเดล IFC ในโปรแกรมดู' },
    { name: '2 · แก้ไข', title: 'แก้ทั้งหมดในครั้งเดียว', body: 'แก้ทีละรายการฟรีในเบราว์เซอร์ หรือแก้ทั้งหมดในครั้งเดียวด้วยแพ็กรับรอง', alt: 'ภาพหน้าจอจริง: แผงตรวจสอบของโมเดล IFC ที่มีข้อผิดพลาด ข้อเสนอแก้ไขทั้งหมดพร้อมใบรับรอง และรายการปัญหา' },
    { name: '3 · ส่งแบบรับรอง', title: 'IFC ที่แก้แล้ว + รายงานพร้อมโลโก้ของคุณ + ลิงก์ที่ตรวจสอบได้', body: 'ส่งมอบไฟล์ที่แก้แล้วพร้อมรายงานที่ลูกค้าตรวจสอบได้จากลิงก์', alt: 'ภาพหน้าจอจริง: ผลสรุปรายงานการส่งมอบ “ผ่านข้อกำหนดการส่งมอบ” พร้อมการตรวจข้อแรก ๆ ที่ผ่าน' },
  ],
  cmpH2: 'เทียบกับวิธีที่ใช้กันทั่วไป',
  cmpCols: ['แก้เองใน Revit', 'Solibri', 'IFC Viewer Online'],
  cmpRows: {
    time: { label: 'เวลา', cells: ['หลายชั่วโมงต่อโมเดล ตรวจทีละองค์ประกอบ', 'เร็วเมื่อติดตั้งและเรียนรู้แล้ว', 'ไม่กี่นาทีในเบราว์เซอร์ ไม่ต้องติดตั้ง'] },
    price: { label: 'ราคา', cells: ['ค่าไลเซนส์ Revit บวกเวลาของคุณ', 'เริ่มต้น {s} ต่อปี', 'ตรวจฟรี · {r} ครั้งเดียว · Pro {p} ต่อเดือน'] },
    privacy: { label: 'ความเป็นส่วนตัว', cells: ['อยู่บนคอมพิวเตอร์ของคุณ', 'อยู่บนคอมพิวเตอร์ของคุณ (แอปเดสก์ท็อป)', 'การตรวจฟรีทำงานในเบราว์เซอร์: IFC ไม่ออกจากอุปกรณ์ของคุณ'] },
  },
  cmpNote: 'ราคา Solibri ตามรายการราคาสาธารณะ เวลาเป็นค่าประมาณและขึ้นอยู่กับโมเดล',
  faqH2: 'ก่อนชำระเงิน',
  faq: [
    { q: 'ไฟล์ของฉันถูกอัปโหลดไหม', a: 'ไม่ การตรวจฟรีและรายงานทำในเบราว์เซอร์ของคุณ: IFC ไม่ออกจากอุปกรณ์เพื่อการตรวจ รายงานแบบชำระเงินเก็บเฉพาะสิ่งที่คุณส่งมอบ (รายงาน ไฟล์ที่แก้แล้ว และลิงก์) เป็นเวลา 12 เดือน ไม่เคยเก็บ IFC ต้นฉบับ' },
    { q: 'เดือนมกราคมจะเกิดอะไรขึ้น', a: 'แผนแบบชำระเงินเริ่มขายในเดือนมกราคม 2027 ก่อนหน้านั้นทุกอย่างที่ฟรียังใช้งานได้ และคุณจองแพ็กรับรองได้โดยไม่ต้องจ่าย' },
    { q: 'มีส่วนลดผู้ก่อตั้งไหม', a: 'มี: ส่วนลด {d}% ในปีแรก เฉพาะการชำระรายปี สำหรับ Pro และโครงการ มี {f} ที่ และข้อเสนอปิดวันที่ 31 มกราคม 2027 หลังปีแรกใช้ราคาปกติ' },
    { q: 'ยกเลิกได้ไหม', a: 'ได้ ทุกเมื่อจากบัญชีของคุณ แผนรายเดือนไม่มีระยะสัญญาขั้นต่ำ' },
    { q: 'ถ้าไม่ได้ใช้ทุกเดือนล่ะ', a: 'ซื้อแพ็กรับรองหนึ่งชุดในราคา {r} ครั้งเดียว ไม่ต้องสมัครสมาชิก' },
  ],
  closeH2: 'รู้วันนี้ว่าโมเดลของคุณจะถูกตีกลับหรือไม่',
  closeNote: 'ลูกค้าผู้ก่อตั้ง: ส่วนลด {d}% ในปีแรกเมื่อชำระรายปี มี {f} ที่ · เริ่มขายมกราคม 2027',
}

export const STORY: Record<PricingLang, StoryCopy> = { en, es, de, fr, pt, it, ca, zh, ja, th }
