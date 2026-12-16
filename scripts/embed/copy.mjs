// ─── Embed builder: words, ten languages ─────────────────────────────────────
// Title ≤ 60 and description ≤ 160 characters of search listing (the test
// measures them). {host} and {status} are filled in by the page.
// `K` names each value in order, so a language with a missing one fails loudly.

const K = `title desc h1 lede
source sourceHint samples s1 s2 s3 s4
layout article articleD minimal minimalD client clientD kiosk kioskD full fullD
more validate panel click turntable wheel view v0 iso top front back left right height name
load desktop tablet phone open codeFor copy copied
hint checking ok okScene okTour fixed invalid blocked cors http page mixed needUrl openModel
whereH whereP html wordpress react component notion sharepoint powerbi link use
hostH hostP hostYes own github dropbox bucket hostNo corsH corsP
faqH q1 a1 q2 a2 q3 a3 q4 a4 q5 a5
relH relGuide relSdk relInt relWp relEx tabLink`.split(/\s+/)

const RAW = {
en: `Embed an IFC Viewer in Your Website: Free iframe Builder
Paste a link to your IFC file and get the code to embed an interactive 3D model in WordPress, SharePoint, Power BI, Notion or any web page. Free, no upload.
Embed an IFC model in any web page
Paste the link to your model, see it as your visitors will, and copy the code. The file stays where it is: each visitor’s browser opens it from there.
Link to your model
An .ifc file, a .scene.json, or any link from the viewer’s Share menu: a tour, a map view, a digital twin.
Or try one of these
Small house
Hotel, curved tower
Office tower
City scene
Layout
Article
A clean figure for a page people scroll
Minimal
The model and the basic tools
Client
A presentation, without technical tools
Kiosk
Only the model, for a screen or a fair
Full
Every tool of the viewer
More options
Check the model on opening
Open with the results panel
Load only when the visitor clicks
Turn slowly until touched
Scroll the page, zoom with Ctrl
First view
Automatic
Corner
Top
Front
Back
Left
Right
Height (px)
Description for screen readers
Load the preview
Desktop
Tablet
Phone
Open in a new tab
Copy the code for
Copy
Copied
The file needs a public https link that other websites may read.
Checking the link…
Your visitors can open this file
The scene is ready to embed
The tour is ready to embed
{host} page link turned into a direct file link. Your visitors can open it
This is not a link we can read. It should start with https://
{host} does not let other websites read its files. Put the model on your own site, GitHub or a storage bucket.
We could not read this file. Either the link is wrong or its server does not let other websites read it (CORS). See “Where to host the file” below.
The server answered with error {status}. Check that the link is public.
This link opens a web page, not the file itself. Look for the direct download link.
The link starts with http:// and browsers block it inside a secure page. Use https://
Paste a link to your model to get the code.
Open the 3D model
Where you can embed it
The same model works in all of these. Pick one and the builder gives you its code.
Paste the code where the model should appear in your page’s HTML.
With the free Bimo IFC Viewer plugin, paste this shortcode. Without it, add a Custom HTML block and use the HTML code.
Save it as a component and place it wherever you need it. Works the same in Next.js.
A tag that also gives you events and data from the model. See the SDK documentation.
Type /embed, choose Embed and paste this link.
Edit the page, add the Embed web part and paste the code. If it is blocked, a site collection administrator adds www.ifcvieweronline.eu under Site settings → HTML Field Security.
In a dashboard of the Power BI service: Edit → Add a tile → Web content, and paste the code. Your administrator may have turned this tile off.
Send it by email or chat, or put it behind a button.
Use this code
Where to host the file
Your visitor’s browser downloads the model straight from its address, so the server has to allow it. The builder checks this as you paste.
These work
Your own website, once the header below is set
A public GitHub repository (we turn the page link into the file link)
Dropbox, with a public link
Amazon S3, Cloudflare R2 or Azure Blob, with a CORS rule
These do not: Google Drive, OneDrive, SharePoint and WeTransfer keep other websites from reading their files.
Allow other websites to read your models
Add this to your server. It makes the files readable from any website, so use it only for models you want to be public.
Questions
Is it free?
Yes. The builder and the embedded viewer are free, without an account.
Is my model uploaded to your servers?
No. The visitor’s browser downloads it from your address and opens it there. We do not receive the file.
Can I embed several models together?
Yes. Paste their links separated by commas: architecture, structure and services open in one scene.
How do I update the model?
Replace the file at the same address. The code on your page does not change.
Can I embed a guided tour?
Yes. Record the tour in the viewer, copy its share link and paste it here.
Keep reading
Guide: embed an IFC viewer step by step
JavaScript SDK
All integrations
WordPress plugin
Example models
Link only`,
es: `Insertar un visor IFC en tu web: generador de iframe gratis
Pega el enlace de tu archivo IFC y obtén el código para insertar un modelo 3D interactivo en WordPress, SharePoint, Power BI, Notion o cualquier web. Gratis.
Inserta un modelo IFC en cualquier web
Pega el enlace de tu modelo, míralo como lo verán tus visitas y copia el código. El archivo se queda donde está: el navegador de cada visita lo abre desde ahí.
Enlace a tu modelo
Un archivo .ifc, un .scene.json o cualquier enlace del menú Compartir del visor: un tour, una vista en el mapa, un gemelo digital.
O prueba uno de estos
Casa pequeña
Hotel, torre curva
Torre de oficinas
Escena urbana
Diseño
Artículo
Una figura limpia para una página con scroll
Mínimo
El modelo y las herramientas básicas
Cliente
Una presentación, sin herramientas técnicas
Quiosco
Solo el modelo, para una pantalla o una feria
Completo
Todas las herramientas del visor
Más opciones
Revisar el modelo al abrir
Abrir con el panel de resultados
Cargar solo cuando la visita haga clic
Girar despacio hasta que lo toquen
La rueda mueve la página; zoom con Ctrl
Primera vista
Automática
Esquina
Planta
Frente
Detrás
Izquierda
Derecha
Altura (px)
Descripción para lectores de pantalla
Cargar la vista previa
Escritorio
Tableta
Móvil
Abrir en otra pestaña
Copiar el código para
Copiar
Copiado
El archivo necesita un enlace https público que otras webs puedan leer.
Comprobando el enlace…
Tus visitas pueden abrir este archivo
La escena está lista para insertar
El tour está listo para insertar
Enlace de {host} convertido en enlace directo al archivo. Tus visitas pueden abrirlo
No podemos leer este enlace. Debe empezar por https://
{host} no deja que otras webs lean sus archivos. Pon el modelo en tu propia web, en GitHub o en un bucket.
No hemos podido leer este archivo. O el enlace está mal, o su servidor no deja que otras webs lo lean (CORS). Mira «Dónde alojar el archivo» más abajo.
El servidor ha respondido con el error {status}. Comprueba que el enlace sea público.
Este enlace abre una página web, no el archivo. Busca el enlace de descarga directa.
El enlace empieza por http:// y los navegadores lo bloquean dentro de una página segura. Usa https://
Pega el enlace de tu modelo para obtener el código.
Abrir el modelo 3D
Dónde puedes insertarlo
El mismo modelo funciona en todos estos sitios. Elige uno y el generador te da su código.
Pega el código en el HTML de tu página, donde quieras que aparezca el modelo.
Con el plugin gratuito Bimo IFC Viewer, pega este shortcode. Sin él, añade un bloque HTML personalizado y usa el código HTML.
Guárdalo como componente y colócalo donde lo necesites. En Next.js funciona igual.
Una etiqueta que además te da eventos y datos del modelo. Mira la documentación del SDK.
Escribe /embed, elige Embed y pega este enlace.
Edita la página, añade el elemento web Insertar y pega el código. Si sale bloqueado, un administrador de la colección de sitios añade www.ifcvieweronline.eu en Configuración del sitio → Seguridad de campos HTML.
En un panel del servicio Power BI: Editar → Agregar un icono → Contenido web, y pega el código. Puede que tu administrador haya desactivado este icono.
Envíalo por correo o chat, o ponlo detrás de un botón.
Usar este código
Dónde alojar el archivo
El navegador de tu visita descarga el modelo directamente de su dirección, así que el servidor tiene que permitirlo. El generador lo comprueba en cuanto pegas el enlace.
Estos funcionan
Tu propia web, con la cabecera de abajo
Un repositorio público de GitHub (convertimos el enlace de la página en el del archivo)
Dropbox, con un enlace público
Amazon S3, Cloudflare R2 o Azure Blob, con una regla CORS
Estos no: Google Drive, OneDrive, SharePoint y WeTransfer impiden que otras webs lean sus archivos.
Permite que otras webs lean tus modelos
Añade esto a tu servidor. Cualquier web podrá leer los archivos, así que úsalo solo con modelos que quieras hacer públicos.
Preguntas
¿Es gratis?
Sí. El generador y el visor insertado son gratis y no piden cuenta.
¿Se sube mi modelo a vuestros servidores?
No. El navegador de la visita lo descarga de tu dirección y lo abre ahí mismo. Nosotros no recibimos el archivo.
¿Puedo insertar varios modelos juntos?
Sí. Pega sus enlaces separados por comas: arquitectura, estructura e instalaciones se abren en una sola escena.
¿Cómo actualizo el modelo?
Sustituye el archivo en la misma dirección. El código de tu página no cambia.
¿Puedo insertar un tour guiado?
Sí. Graba el tour en el visor, copia su enlace para compartir y pégalo aquí.
Sigue leyendo
Guía: insertar un visor IFC paso a paso
SDK de JavaScript
Todas las integraciones
Plugin de WordPress
Modelos de ejemplo
Solo el enlace`,
ca: `Incrustar un visor IFC al teu web: generador d’iframe gratis
Enganxa l’enllaç del teu fitxer IFC i obtén el codi per incrustar un model 3D interactiu a WordPress, SharePoint, Power BI, Notion o qualsevol web. Gratis.
Incrusta un model IFC a qualsevol web
Enganxa l’enllaç del model, mira’l com el veuran les teves visites i copia el codi. El fitxer es queda on és: el navegador de cada visita l’obre des d’allà.
Enllaç al teu model
Un fitxer .ifc, un .scene.json o qualsevol enllaç del menú Comparteix del visor: un tour, una vista al mapa, un bessó digital.
O prova’n un d’aquests
Casa petita
Hotel, torre corba
Torre d’oficines
Escena urbana
Disseny
Article
Una figura neta per a una pàgina amb scroll
Mínim
El model i les eines bàsiques
Client
Una presentació, sense eines tècniques
Quiosc
Només el model, per a una pantalla o una fira
Complet
Totes les eines del visor
Més opcions
Revisar el model en obrir-lo
Obrir amb el tauler de resultats
Carregar només quan la visita hi faci clic
Girar a poc a poc fins que el toquin
La roda mou la pàgina; zoom amb Ctrl
Primera vista
Automàtica
Cantonada
Planta
Davant
Darrere
Esquerra
Dreta
Alçada (px)
Descripció per a lectors de pantalla
Carregar la vista prèvia
Escriptori
Tauleta
Mòbil
Obrir en una altra pestanya
Copiar el codi per a
Copiar
Copiat
El fitxer necessita un enllaç https públic que altres webs puguin llegir.
Comprovant l’enllaç…
Les teves visites poden obrir aquest fitxer
L’escena és a punt per incrustar
El tour és a punt per incrustar
Enllaç de {host} convertit en enllaç directe al fitxer. Les teves visites el poden obrir
No podem llegir aquest enllaç. Ha de començar per https://
{host} no deixa que altres webs llegeixin els seus fitxers. Posa el model al teu web, a GitHub o en un bucket.
No hem pogut llegir aquest fitxer. O l’enllaç està malament, o el seu servidor no deixa que altres webs el llegeixin (CORS). Mira «On allotjar el fitxer» més avall.
El servidor ha respost amb l’error {status}. Comprova que l’enllaç sigui públic.
Aquest enllaç obre una pàgina web, no el fitxer. Busca l’enllaç de baixada directa.
L’enllaç comença per http:// i els navegadors el bloquegen dins d’una pàgina segura. Fes servir https://
Enganxa l’enllaç del teu model per obtenir el codi.
Obrir el model 3D
On el pots incrustar
El mateix model funciona a tots aquests llocs. Tria’n un i el generador et dona el seu codi.
Enganxa el codi a l’HTML de la teva pàgina, on vulguis que aparegui el model.
Amb el plugin gratuït Bimo IFC Viewer, enganxa aquest shortcode. Sense el plugin, afegeix un bloc HTML personalitzat i fes servir el codi HTML.
Desa’l com a component i col·loca’l on el necessitis. A Next.js funciona igual.
Una etiqueta que a més et dona esdeveniments i dades del model. Mira la documentació de l’SDK.
Escriu /embed, tria Embed i enganxa aquest enllaç.
Edita la pàgina, afegeix l’element web Insereix i enganxa el codi. Si surt bloquejat, un administrador de la col·lecció de llocs afegeix www.ifcvieweronline.eu a Configuració del lloc → Seguretat de camps HTML.
En un tauler del servei Power BI: Edita → Afegeix una icona → Contingut web, i enganxa el codi. Pot ser que l’administrador hagi desactivat aquesta icona.
Envia’l per correu o xat, o posa’l darrere d’un botó.
Fer servir aquest codi
On allotjar el fitxer
El navegador de la visita baixa el model directament de la seva adreça, així que el servidor ho ha de permetre. El generador ho comprova així que enganxes l’enllaç.
Aquests funcionen
El teu propi web, amb la capçalera de sota
Un repositori públic de GitHub (convertim l’enllaç de la pàgina en el del fitxer)
Dropbox, amb un enllaç públic
Amazon S3, Cloudflare R2 o Azure Blob, amb una regla CORS
Aquests no: Google Drive, OneDrive, SharePoint i WeTransfer impedeixen que altres webs llegeixin els seus fitxers.
Permet que altres webs llegeixin els teus models
Afegeix això al teu servidor. Qualsevol web podrà llegir els fitxers, així que fes-ho només amb models que vulguis fer públics.
Preguntes
És gratis?
Sí. El generador i el visor incrustat són gratis i no demanen compte.
Es puja el meu model als vostres servidors?
No. El navegador de la visita el baixa de la teva adreça i l’obre allà mateix. Nosaltres no rebem el fitxer.
Puc incrustar diversos models junts?
Sí. Enganxa els enllaços separats per comes: arquitectura, estructura i instal·lacions s’obren en una sola escena.
Com actualitzo el model?
Substitueix el fitxer a la mateixa adreça. El codi de la teva pàgina no canvia.
Puc incrustar un tour guiat?
Sí. Grava el tour al visor, copia l’enllaç per compartir i enganxa’l aquí.
Continua llegint
Guia: incrustar un visor IFC pas a pas
SDK de JavaScript
Totes les integracions
Plugin de WordPress
Models d’exemple
Només l’enllaç`,
de: `IFC-Viewer in die Website einbetten: iframe-Generator
Link zur IFC-Datei einfügen und Code erhalten: interaktives 3D-Modell in WordPress, SharePoint, Power BI, Notion oder jeder Webseite. Kostenlos, ohne Upload.
Ein IFC-Modell in jede Webseite einbetten
Link zum Modell einfügen, so ansehen wie Ihre Besucher, Code kopieren. Die Datei bleibt, wo sie ist: Der Browser jedes Besuchers öffnet sie von dort.
Link zu Ihrem Modell
Eine .ifc-Datei, eine .scene.json oder ein beliebiger Link aus dem Teilen-Menü des Viewers: Tour, Kartenansicht, digitaler Zwilling.
Oder probieren Sie eines davon
Kleines Haus
Hotel, gebogener Turm
Büroturm
Stadtszene
Layout
Artikel
Eine ruhige Abbildung für Seiten zum Scrollen
Minimal
Das Modell und die Grundwerkzeuge
Kunde
Eine Präsentation ohne technische Werkzeuge
Kiosk
Nur das Modell, für Bildschirm oder Messe
Voll
Alle Werkzeuge des Viewers
Weitere Optionen
Modell beim Öffnen prüfen
Mit Ergebnisbereich öffnen
Erst laden, wenn der Besucher klickt
Langsam drehen, bis jemand es berührt
Mausrad scrollt die Seite, Zoom mit Strg
Erste Ansicht
Automatisch
Ecke
Oben
Vorne
Hinten
Links
Rechts
Höhe (px)
Beschreibung für Screenreader
Vorschau laden
Desktop
Tablet
Telefon
In neuem Tab öffnen
Code kopieren für
Kopieren
Kopiert
Die Datei braucht einen öffentlichen https-Link, den andere Websites lesen dürfen.
Link wird geprüft…
Ihre Besucher können diese Datei öffnen
Die Szene kann eingebettet werden
Die Tour kann eingebettet werden
Seitenlink von {host} in einen direkten Dateilink umgewandelt. Ihre Besucher können die Datei öffnen
Diesen Link können wir nicht lesen. Er sollte mit https:// beginnen
{host} lässt andere Websites seine Dateien nicht lesen. Legen Sie das Modell auf Ihre eigene Website, GitHub oder in einen Bucket.
Wir konnten diese Datei nicht lesen. Entweder stimmt der Link nicht oder der Server lässt andere Websites sie nicht lesen (CORS). Siehe „Wo die Datei liegen kann“ weiter unten.
Der Server meldet Fehler {status}. Prüfen Sie, ob der Link öffentlich ist.
Dieser Link öffnet eine Webseite, nicht die Datei. Suchen Sie den direkten Download-Link.
Der Link beginnt mit http:// und wird in einer sicheren Seite blockiert. Verwenden Sie https://
Fügen Sie einen Link zum Modell ein, um den Code zu erhalten.
3D-Modell öffnen
Wo Sie es einbetten können
Dasselbe Modell funktioniert überall hier. Wählen Sie ein Ziel, der Generator liefert den passenden Code.
Fügen Sie den Code im HTML Ihrer Seite dort ein, wo das Modell erscheinen soll.
Mit dem kostenlosen Plugin Bimo IFC Viewer fügen Sie diesen Shortcode ein. Ohne Plugin: Block „Individuelles HTML“ mit dem HTML-Code.
Als Komponente speichern und einsetzen, wo Sie sie brauchen. In Next.js funktioniert es genauso.
Ein Tag, der auch Ereignisse und Daten des Modells liefert. Siehe SDK-Dokumentation.
Geben Sie /embed ein, wählen Sie Embed und fügen Sie diesen Link ein.
Seite bearbeiten, Webpart „Einbetten“ hinzufügen und den Code einfügen. Wird er blockiert, trägt ein Websitesammlungsadministrator www.ifcvieweronline.eu unter Websiteeinstellungen → HTML-Feldsicherheit ein.
In einem Dashboard des Power BI-Diensts: Bearbeiten → Kachel hinzufügen → Webinhalt, dann den Code einfügen. Ihr Administrator kann diese Kachel deaktiviert haben.
Per E-Mail oder Chat senden oder hinter eine Schaltfläche legen.
Diesen Code verwenden
Wo die Datei liegen kann
Der Browser des Besuchers lädt das Modell direkt von seiner Adresse, der Server muss das also erlauben. Der Generator prüft es beim Einfügen.
Das funktioniert
Ihre eigene Website mit dem Header unten
Ein öffentliches GitHub-Repository (wir machen aus dem Seitenlink den Dateilink)
Dropbox mit öffentlichem Link
Amazon S3, Cloudflare R2 oder Azure Blob mit CORS-Regel
Das nicht: Google Drive, OneDrive, SharePoint und WeTransfer lassen andere Websites ihre Dateien nicht lesen.
Anderen Websites erlauben, Ihre Modelle zu lesen
Ergänzen Sie dies auf Ihrem Server. Danach kann jede Website die Dateien lesen; nutzen Sie es nur für Modelle, die öffentlich sein sollen.
Fragen
Ist das kostenlos?
Ja. Generator und eingebetteter Viewer sind kostenlos und brauchen kein Konto.
Wird mein Modell auf Ihre Server hochgeladen?
Nein. Der Browser des Besuchers lädt es von Ihrer Adresse und öffnet es dort. Wir erhalten die Datei nicht.
Kann ich mehrere Modelle zusammen einbetten?
Ja. Fügen Sie die Links durch Kommas getrennt ein: Architektur, Tragwerk und TGA öffnen sich in einer Szene.
Wie aktualisiere ich das Modell?
Ersetzen Sie die Datei unter derselben Adresse. Der Code auf Ihrer Seite bleibt gleich.
Kann ich eine geführte Tour einbetten?
Ja. Tour im Viewer aufnehmen, Link zum Teilen kopieren und hier einfügen.
Weiterlesen
Anleitung: IFC-Viewer Schritt für Schritt einbetten
JavaScript-SDK
Alle Integrationen
WordPress-Plugin
Beispielmodelle
Nur der Link`,
fr: `Intégrer une visionneuse IFC à votre site : iframe gratuit
Collez le lien de votre fichier IFC et obtenez le code pour intégrer une maquette 3D interactive dans WordPress, SharePoint, Power BI, Notion ou tout site web.
Intégrez une maquette IFC dans n’importe quelle page
Collez le lien de votre maquette, voyez-la comme vos visiteurs et copiez le code. Le fichier reste où il est : le navigateur de chaque visiteur l’ouvre de là.
Lien vers votre maquette
Un fichier .ifc, un .scene.json ou tout lien du menu Partager de la visionneuse : visite, vue sur la carte, jumeau numérique.
Ou essayez l’une de celles-ci
Petite maison
Hôtel, tour courbe
Tour de bureaux
Scène urbaine
Présentation
Article
Une figure sobre pour une page qui défile
Minimal
La maquette et les outils de base
Client
Une présentation, sans outils techniques
Kiosque
La maquette seule, pour un écran ou un salon
Complet
Tous les outils de la visionneuse
Plus d’options
Contrôler la maquette à l’ouverture
Ouvrir avec le panneau des résultats
Ne charger qu’au clic du visiteur
Tourner lentement jusqu’au premier geste
La molette défile la page ; zoom avec Ctrl
Première vue
Automatique
Angle
Dessus
Face
Arrière
Gauche
Droite
Hauteur (px)
Description pour lecteurs d’écran
Charger l’aperçu
Ordinateur
Tablette
Téléphone
Ouvrir dans un nouvel onglet
Copier le code pour
Copier
Copié
Le fichier a besoin d’un lien https public que d’autres sites peuvent lire.
Vérification du lien…
Vos visiteurs peuvent ouvrir ce fichier
La scène est prête à être intégrée
La visite est prête à être intégrée
Lien de page {host} converti en lien direct vers le fichier. Vos visiteurs peuvent l’ouvrir
Nous ne pouvons pas lire ce lien. Il doit commencer par https://
{host} ne laisse pas d’autres sites lire ses fichiers. Placez la maquette sur votre site, GitHub ou un bucket.
Nous n’avons pas pu lire ce fichier. Soit le lien est erroné, soit son serveur ne laisse pas d’autres sites le lire (CORS). Voir « Où héberger le fichier » plus bas.
Le serveur a répondu par l’erreur {status}. Vérifiez que le lien est public.
Ce lien ouvre une page web, pas le fichier. Cherchez le lien de téléchargement direct.
Le lien commence par http:// et les navigateurs le bloquent dans une page sécurisée. Utilisez https://
Collez un lien vers votre maquette pour obtenir le code.
Ouvrir la maquette 3D
Où l’intégrer
La même maquette fonctionne partout ici. Choisissez, et le générateur vous donne le code adapté.
Collez le code dans le HTML de votre page, là où la maquette doit apparaître.
Avec l’extension gratuite Bimo IFC Viewer, collez ce shortcode. Sans elle, ajoutez un bloc HTML personnalisé et utilisez le code HTML.
Enregistrez-le comme composant et placez-le où vous voulez. Même chose dans Next.js.
Une balise qui donne aussi les événements et les données de la maquette. Voir la documentation du SDK.
Tapez /embed, choisissez Embed et collez ce lien.
Modifiez la page, ajoutez le composant WebPart Incorporer et collez le code. S’il est bloqué, un administrateur de la collection de sites ajoute www.ifcvieweronline.eu dans Paramètres du site → Sécurité des champs HTML.
Dans un tableau de bord du service Power BI : Modifier → Ajouter une vignette → Contenu web, puis collez le code. Votre administrateur a pu désactiver cette vignette.
Envoyez-le par e-mail ou messagerie, ou placez-le derrière un bouton.
Utiliser ce code
Où héberger le fichier
Le navigateur du visiteur télécharge la maquette directement à son adresse : le serveur doit l’autoriser. Le générateur le vérifie dès que vous collez le lien.
Ceux-ci fonctionnent
Votre propre site, avec l’en-tête ci-dessous
Un dépôt GitHub public (nous convertissons le lien de page en lien de fichier)
Dropbox, avec un lien public
Amazon S3, Cloudflare R2 ou Azure Blob, avec une règle CORS
Ceux-ci non : Google Drive, OneDrive, SharePoint et WeTransfer empêchent les autres sites de lire leurs fichiers.
Autoriser les autres sites à lire vos maquettes
Ajoutez ceci à votre serveur. Tout site pourra lire ces fichiers : réservez-le aux maquettes que vous voulez publiques.
Questions
Est-ce gratuit ?
Oui. Le générateur et la visionneuse intégrée sont gratuits, sans compte.
Ma maquette est-elle envoyée sur vos serveurs ?
Non. Le navigateur du visiteur la télécharge depuis votre adresse et l’ouvre sur place. Nous ne recevons pas le fichier.
Puis-je intégrer plusieurs maquettes ensemble ?
Oui. Collez leurs liens séparés par des virgules : architecture, structure et réseaux s’ouvrent dans une seule scène.
Comment mettre à jour la maquette ?
Remplacez le fichier à la même adresse. Le code de votre page ne change pas.
Puis-je intégrer une visite guidée ?
Oui. Enregistrez la visite dans la visionneuse, copiez son lien de partage et collez-le ici.
À lire ensuite
Guide : intégrer une visionneuse IFC pas à pas
SDK JavaScript
Toutes les intégrations
Extension WordPress
Maquettes d’exemple
Lien seul`,
pt: `Incorporar um visualizador IFC no seu site: iframe grátis
Cole o link do seu ficheiro IFC e obtenha o código para incorporar um modelo 3D interativo no WordPress, SharePoint, Power BI, Notion ou em qualquer site.
Incorpore um modelo IFC em qualquer página
Cole o link do modelo, veja-o como os seus visitantes e copie o código. O ficheiro fica onde está: o navegador de cada visitante abre-o a partir daí.
Link do seu modelo
Um ficheiro .ifc, um .scene.json ou qualquer link do menu Partilhar do visualizador: um tour, uma vista no mapa, um gémeo digital.
Ou experimente um destes
Casa pequena
Hotel, torre curva
Torre de escritórios
Cena urbana
Disposição
Artigo
Uma figura limpa para uma página com scroll
Mínimo
O modelo e as ferramentas básicas
Cliente
Uma apresentação, sem ferramentas técnicas
Quiosque
Só o modelo, para um ecrã ou uma feira
Completo
Todas as ferramentas do visualizador
Mais opções
Verificar o modelo ao abrir
Abrir com o painel de resultados
Carregar só quando o visitante clicar
Rodar devagar até alguém tocar
A roda move a página; zoom com Ctrl
Primeira vista
Automática
Canto
Topo
Frente
Trás
Esquerda
Direita
Altura (px)
Descrição para leitores de ecrã
Carregar a pré-visualização
Computador
Tablet
Telemóvel
Abrir noutro separador
Copiar o código para
Copiar
Copiado
O ficheiro precisa de um link https público que outros sites possam ler.
A verificar o link…
Os seus visitantes podem abrir este ficheiro
A cena está pronta a incorporar
O tour está pronto a incorporar
Link de página do {host} convertido em link direto do ficheiro. Os seus visitantes podem abri-lo
Não conseguimos ler este link. Deve começar por https://
{host} não deixa outros sites lerem os seus ficheiros. Ponha o modelo no seu site, no GitHub ou num bucket.
Não conseguimos ler este ficheiro. Ou o link está errado, ou o servidor não deixa outros sites lerem-no (CORS). Veja «Onde alojar o ficheiro» mais abaixo.
O servidor respondeu com o erro {status}. Confirme que o link é público.
Este link abre uma página web, não o ficheiro. Procure o link de transferência direta.
O link começa por http:// e os navegadores bloqueiam-no numa página segura. Use https://
Cole o link do seu modelo para obter o código.
Abrir o modelo 3D
Onde o pode incorporar
O mesmo modelo funciona em todos estes sítios. Escolha um e o gerador dá-lhe o código certo.
Cole o código no HTML da sua página, onde o modelo deve aparecer.
Com o plugin gratuito Bimo IFC Viewer, cole este shortcode. Sem ele, adicione um bloco HTML personalizado e use o código HTML.
Guarde-o como componente e coloque-o onde precisar. No Next.js funciona da mesma forma.
Uma etiqueta que também lhe dá eventos e dados do modelo. Veja a documentação do SDK.
Escreva /embed, escolha Embed e cole este link.
Edite a página, adicione a peça Web Incorporar e cole o código. Se ficar bloqueado, um administrador da coleção de sites adiciona www.ifcvieweronline.eu em Definições do Site → Segurança de Campos HTML.
Num dashboard do serviço Power BI: Editar → Adicionar um mosaico → Conteúdo Web, e cole o código. O seu administrador pode ter desativado este mosaico.
Envie-o por e-mail ou chat, ou ponha-o atrás de um botão.
Usar este código
Onde alojar o ficheiro
O navegador do visitante transfere o modelo diretamente do seu endereço, por isso o servidor tem de o permitir. O gerador verifica isto assim que cola o link.
Estes funcionam
O seu próprio site, com o cabeçalho abaixo
Um repositório público do GitHub (convertemos o link da página no do ficheiro)
Dropbox, com um link público
Amazon S3, Cloudflare R2 ou Azure Blob, com uma regra CORS
Estes não: Google Drive, OneDrive, SharePoint e WeTransfer impedem outros sites de ler os seus ficheiros.
Permitir que outros sites leiam os seus modelos
Adicione isto ao seu servidor. Qualquer site poderá ler os ficheiros, por isso use-o só com modelos que queira públicos.
Perguntas
É grátis?
Sim. O gerador e o visualizador incorporado são grátis e não pedem conta.
O meu modelo é enviado para os vossos servidores?
Não. O navegador do visitante transfere-o do seu endereço e abre-o aí mesmo. Nós não recebemos o ficheiro.
Posso incorporar vários modelos juntos?
Sim. Cole os links separados por vírgulas: arquitetura, estrutura e instalações abrem numa só cena.
Como atualizo o modelo?
Substitua o ficheiro no mesmo endereço. O código da sua página não muda.
Posso incorporar um tour guiado?
Sim. Grave o tour no visualizador, copie o link de partilha e cole-o aqui.
Continuar a ler
Guia: incorporar um visualizador IFC passo a passo
SDK de JavaScript
Todas as integrações
Plugin do WordPress
Modelos de exemplo
Só o link`,
it: `Incorporare un viewer IFC nel tuo sito: iframe gratis
Incolla il link del tuo file IFC e ottieni il codice per incorporare un modello 3D interattivo in WordPress, SharePoint, Power BI, Notion o qualsiasi sito.
Incorpora un modello IFC in qualsiasi pagina
Incolla il link del modello, guardalo come lo vedranno i visitatori e copia il codice. Il file resta dov’è: il browser di ogni visitatore lo apre da lì.
Link al tuo modello
Un file .ifc, un .scene.json o qualsiasi link del menu Condividi del viewer: un tour, una vista sulla mappa, un gemello digitale.
Oppure prova uno di questi
Casa piccola
Hotel, torre curva
Torre di uffici
Scena urbana
Layout
Articolo
Una figura pulita per una pagina da scorrere
Minimo
Il modello e gli strumenti di base
Cliente
Una presentazione, senza strumenti tecnici
Chiosco
Solo il modello, per uno schermo o una fiera
Completo
Tutti gli strumenti del viewer
Altre opzioni
Controllare il modello all’apertura
Aprire con il pannello dei risultati
Caricare solo quando il visitatore fa clic
Ruotare piano finché qualcuno lo tocca
La rotella scorre la pagina; zoom con Ctrl
Prima vista
Automatica
Angolo
Alto
Fronte
Retro
Sinistra
Destra
Altezza (px)
Descrizione per gli screen reader
Carica l’anteprima
Desktop
Tablet
Telefono
Apri in un’altra scheda
Copia il codice per
Copia
Copiato
Il file ha bisogno di un link https pubblico che altri siti possano leggere.
Controllo del link…
I tuoi visitatori possono aprire questo file
La scena è pronta da incorporare
Il tour è pronto da incorporare
Link alla pagina di {host} convertito in link diretto al file. I tuoi visitatori possono aprirlo
Non riusciamo a leggere questo link. Deve iniziare con https://
{host} non permette ad altri siti di leggere i suoi file. Metti il modello sul tuo sito, su GitHub o in un bucket.
Non siamo riusciti a leggere questo file. O il link è sbagliato, o il suo server non permette ad altri siti di leggerlo (CORS). Vedi «Dove ospitare il file» più sotto.
Il server ha risposto con l’errore {status}. Controlla che il link sia pubblico.
Questo link apre una pagina web, non il file. Cerca il link di download diretto.
Il link inizia con http:// e i browser lo bloccano in una pagina sicura. Usa https://
Incolla un link al tuo modello per ottenere il codice.
Apri il modello 3D
Dove puoi incorporarlo
Lo stesso modello funziona in tutti questi posti. Scegline uno e il generatore ti dà il codice giusto.
Incolla il codice nell’HTML della pagina, dove deve comparire il modello.
Con il plugin gratuito Bimo IFC Viewer, incolla questo shortcode. Senza plugin, aggiungi un blocco HTML personalizzato e usa il codice HTML.
Salvalo come componente e mettilo dove ti serve. In Next.js funziona allo stesso modo.
Un tag che ti dà anche eventi e dati del modello. Vedi la documentazione dell’SDK.
Scrivi /embed, scegli Embed e incolla questo link.
Modifica la pagina, aggiungi la web part Incorpora e incolla il codice. Se viene bloccato, un amministratore della raccolta siti aggiunge www.ifcvieweronline.eu in Impostazioni sito → Sicurezza campi HTML.
In una dashboard del servizio Power BI: Modifica → Aggiungi un riquadro → Contenuto Web, poi incolla il codice. L’amministratore potrebbe aver disattivato questo riquadro.
Invialo per e-mail o chat, o mettilo dietro un pulsante.
Usa questo codice
Dove ospitare il file
Il browser del visitatore scarica il modello direttamente dal suo indirizzo, quindi il server deve permetterlo. Il generatore lo controlla appena incolli il link.
Questi funzionano
Il tuo sito, con l’intestazione qui sotto
Un repository GitHub pubblico (convertiamo il link della pagina in quello del file)
Dropbox, con un link pubblico
Amazon S3, Cloudflare R2 o Azure Blob, con una regola CORS
Questi no: Google Drive, OneDrive, SharePoint e WeTransfer impediscono ad altri siti di leggere i loro file.
Permetti ad altri siti di leggere i tuoi modelli
Aggiungi questo al tuo server. Qualsiasi sito potrà leggere i file, quindi usalo solo per modelli che vuoi pubblici.
Domande
È gratis?
Sì. Il generatore e il viewer incorporato sono gratis e senza account.
Il mio modello viene caricato sui vostri server?
No. Il browser del visitatore lo scarica dal tuo indirizzo e lo apre lì. Noi non riceviamo il file.
Posso incorporare più modelli insieme?
Sì. Incolla i link separati da virgole: architettura, struttura e impianti si aprono in un’unica scena.
Come aggiorno il modello?
Sostituisci il file allo stesso indirizzo. Il codice della pagina non cambia.
Posso incorporare un tour guidato?
Sì. Registra il tour nel viewer, copia il link di condivisione e incollalo qui.
Continua a leggere
Guida: incorporare un viewer IFC passo per passo
SDK JavaScript
Tutte le integrazioni
Plugin WordPress
Modelli di esempio
Solo il link`,
zh: `在网站中嵌入 IFC 查看器：免费 iframe 生成器
粘贴 IFC 文件链接，即可获得嵌入代码，在 WordPress、SharePoint、Power BI、Notion 或任何网页中展示可交互的 3D 模型。免费，无需上传。
在任何网页中嵌入 IFC 模型
粘贴模型链接，按访问者的视角预览，然后复制代码。文件仍在原处：每位访问者的浏览器直接从那里打开。
模型链接
.ifc 文件、.scene.json，或查看器“分享”菜单中的任何链接：导览、地图视图、数字孪生。
或试试这些
小住宅
酒店，弧形塔楼
办公塔楼
城市场景
布局
文章
适合滚动页面的简洁插图
精简
模型和基本工具
客户
演示用，不含技术工具
展台
只显示模型，适合大屏或展会
完整
查看器的全部工具
更多选项
打开时检查模型
打开时显示结果面板
访问者点击后才加载
缓慢旋转，直到有人触碰
滚轮滚动页面，按 Ctrl 缩放
初始视图
自动
角度
顶部
正面
背面
左侧
右侧
高度（px）
供屏幕阅读器使用的说明
加载预览
桌面
平板
手机
在新标签页打开
复制代码，用于
复制
已复制
文件需要一个公开的 https 链接，并允许其他网站读取。
正在检查链接…
访问者可以打开此文件
场景可以嵌入了
导览可以嵌入了
已将 {host} 页面链接转换为文件直链，访问者可以打开
无法识别此链接，应以 https:// 开头
{host} 不允许其他网站读取其文件。请将模型放在自己的网站、GitHub 或存储桶中。
无法读取此文件。可能是链接有误，也可能是服务器不允许其他网站读取（CORS）。请看下方“文件放在哪里”。
服务器返回错误 {status}。请确认链接是公开的。
此链接打开的是网页，不是文件本身。请查找直接下载链接。
链接以 http:// 开头，会被安全页面拦截。请使用 https://
粘贴模型链接即可获得代码。
打开 3D 模型
可以嵌入到哪里
同一个模型适用于以下所有平台。选择一个，生成器会给出对应的代码。
将代码粘贴到网页 HTML 中要显示模型的位置。
安装免费插件 Bimo IFC Viewer 后粘贴此短代码。没有插件时，添加“自定义 HTML”区块并使用 HTML 代码。
保存为组件，放到需要的地方。在 Next.js 中同样适用。
一个标签，还能提供模型的事件和数据。请看 SDK 文档。
输入 /embed，选择 Embed，然后粘贴此链接。
编辑页面，添加“嵌入”Web 部件并粘贴代码。如果被阻止，请网站集管理员在“网站设置 → HTML 字段安全性”中添加 www.ifcvieweronline.eu。
在 Power BI 服务的仪表板中：编辑 → 添加磁贴 → Web 内容，然后粘贴代码。管理员可能已停用此磁贴。
通过邮件或聊天发送，或放在按钮后面。
使用此代码
文件放在哪里
访问者的浏览器直接从文件地址下载模型，因此服务器必须允许。粘贴链接时生成器会自动检查。
以下可用
自己的网站，并设置下方的响应头
公开的 GitHub 仓库（我们会把页面链接转换为文件链接）
Dropbox 公开链接
Amazon S3、Cloudflare R2 或 Azure Blob，并配置 CORS 规则
以下不可用：Google Drive、OneDrive、SharePoint 和 WeTransfer 不允许其他网站读取其文件。
允许其他网站读取你的模型
将以下内容添加到服务器。之后任何网站都能读取这些文件，因此只用于你愿意公开的模型。
常见问题
免费吗？
是的。生成器和嵌入的查看器都免费，无需账号。
我的模型会上传到你们的服务器吗？
不会。访问者的浏览器从你的地址下载并在本地打开。我们不会收到文件。
可以同时嵌入多个模型吗？
可以。用逗号分隔多个链接：建筑、结构和机电会在同一场景中打开。
如何更新模型？
在同一地址替换文件即可。页面上的代码不变。
可以嵌入导览吗？
可以。在查看器中录制导览，复制分享链接并粘贴到这里。
延伸阅读
指南：一步步嵌入 IFC 查看器
JavaScript SDK
全部集成
WordPress 插件
示例模型
仅链接`,
ja: `IFCビューアをサイトに埋め込む：無料iframe作成ツール
IFC ファイルのリンクを貼るだけで、WordPress、SharePoint、Power BI、Notion などのページに 3D モデルを埋め込むコードを作成。無料、アップロード不要。
IFC モデルをどんなページにも埋め込む
モデルのリンクを貼り、訪問者と同じ見え方を確認して、コードをコピーします。ファイルは元の場所のまま、訪問者のブラウザーがそこから開きます。
モデルのリンク
.ifc ファイル、.scene.json、またはビューアの「共有」メニューのリンク（ツアー、地図表示、デジタルツイン）。
サンプルで試す
小さな住宅
ホテル、曲面タワー
オフィスタワー
都市シーン
レイアウト
記事
スクロールするページ向けのすっきりした図
ミニマル
モデルと基本ツール
クライアント
技術ツールのないプレゼン用
キオスク
モデルのみ。画面展示や展示会向け
フル
ビューアのすべてのツール
その他のオプション
開いたときにモデルをチェック
結果パネルを開いた状態で表示
訪問者がクリックしたら読み込む
触れるまでゆっくり回転
ホイールはページ移動、Ctrl でズーム
最初のビュー
自動
斜め
上
正面
背面
左
右
高さ（px）
スクリーンリーダー用の説明
プレビューを読み込む
デスクトップ
タブレット
スマホ
新しいタブで開く
コードのコピー先
コピー
コピーしました
ほかのサイトから読み取れる公開 https リンクが必要です。
リンクを確認中…
訪問者はこのファイルを開けます
シーンを埋め込めます
ツアーを埋め込めます
{host} のページリンクをファイルの直リンクに変換しました。訪問者は開けます
このリンクは読み取れません。https:// で始まる必要があります
{host} はほかのサイトからのファイル読み取りを許可していません。自社サイト、GitHub、ストレージバケットに置いてください。
このファイルを読み取れませんでした。リンクが間違っているか、サーバーがほかのサイトからの読み取りを許可していません（CORS）。下の「ファイルの置き場所」をご覧ください。
サーバーがエラー {status} を返しました。リンクが公開されているか確認してください。
このリンクはファイルではなくウェブページを開きます。直接ダウンロードのリンクを探してください。
http:// のリンクは安全なページ内でブロックされます。https:// を使ってください
モデルのリンクを貼るとコードが表示されます。
3D モデルを開く
埋め込める場所
同じモデルが以下のすべてで使えます。選ぶと、それに合ったコードが表示されます。
ページの HTML で、モデルを表示したい場所にコードを貼り付けます。
無料プラグイン Bimo IFC Viewer があれば、このショートコードを貼り付けます。ない場合はカスタム HTML ブロックに HTML コードを入れます。
コンポーネントとして保存し、必要な場所に置きます。Next.js でも同じです。
モデルのイベントやデータも受け取れるタグです。SDK のドキュメントをご覧ください。
/embed と入力して Embed を選び、このリンクを貼り付けます。
ページを編集し、「埋め込み」Web パーツを追加してコードを貼り付けます。ブロックされる場合は、サイトコレクション管理者が「サイトの設定 → HTML フィールドのセキュリティ」に www.ifcvieweronline.eu を追加します。
Power BI サービスのダッシュボードで、編集 → タイルの追加 → Web コンテンツを選び、コードを貼り付けます。管理者がこのタイルを無効にしている場合があります。
メールやチャットで送るか、ボタンのリンク先にします。
このコードを使う
ファイルの置き場所
訪問者のブラウザーがモデルを直接ダウンロードするため、サーバー側の許可が必要です。リンクを貼ると自動で確認します。
使える場所
自社サイト（下のヘッダーを設定）
公開 GitHub リポジトリ（ページのリンクをファイルのリンクに変換します）
Dropbox の公開リンク
Amazon S3、Cloudflare R2、Azure Blob（CORS ルールを設定）
使えない場所：Google Drive、OneDrive、SharePoint、WeTransfer は、ほかのサイトからの読み取りを許可していません。
ほかのサイトにモデルの読み取りを許可する
サーバーに次を追加します。どのサイトからも読めるようになるため、公開してよいモデルだけに使ってください。
よくある質問
無料ですか？
はい。作成ツールも埋め込んだビューアも無料で、アカウントは不要です。
モデルはサーバーにアップロードされますか？
いいえ。訪問者のブラウザーが元のアドレスからダウンロードし、その場で開きます。当社はファイルを受け取りません。
複数のモデルをまとめて埋め込めますか？
はい。リンクをカンマで区切って貼ると、意匠・構造・設備が一つのシーンで開きます。
モデルを更新するには？
同じアドレスのファイルを差し替えます。ページのコードは変わりません。
ガイドツアーを埋め込めますか？
はい。ビューアでツアーを記録し、共有リンクをコピーしてここに貼ります。
関連ページ
ガイド：IFC ビューアの埋め込み手順
JavaScript SDK
すべての連携
WordPress プラグイン
サンプルモデル
リンクのみ`,
th: `ฝังตัวดู IFC ในเว็บไซต์ของคุณ: สร้าง iframe ฟรี
วางลิงก์ไฟล์ IFC แล้วรับโค้ดสำหรับฝังโมเดล 3 มิติแบบโต้ตอบใน WordPress, SharePoint, Power BI, Notion หรือเว็บใดก็ได้ ฟรี ไม่ต้องอัปโหลด
ฝังโมเดล IFC ในหน้าเว็บใดก็ได้
วางลิงก์โมเดล ดูแบบเดียวกับที่ผู้เข้าชมเห็น แล้วคัดลอกโค้ด ไฟล์ยังอยู่ที่เดิม เบราว์เซอร์ของผู้เข้าชมแต่ละคนเปิดจากที่นั่น
ลิงก์ไปยังโมเดล
ไฟล์ .ifc, .scene.json หรือลิงก์ใดก็ได้จากเมนูแชร์ของตัวดู เช่น ทัวร์ มุมมองแผนที่ ดิจิทัลทวิน
หรือลองตัวอย่างเหล่านี้
บ้านหลังเล็ก
โรงแรมทรงโค้ง
อาคารสำนักงานสูง
ฉากเมือง
เลย์เอาต์
บทความ
ภาพประกอบเรียบง่ายสำหรับหน้าที่เลื่อนอ่าน
เรียบง่าย
โมเดลและเครื่องมือพื้นฐาน
ลูกค้า
งานนำเสนอ ไม่มีเครื่องมือเทคนิค
คีออสก์
เฉพาะโมเดล สำหรับจอหรืองานแสดงสินค้า
เต็มรูปแบบ
เครื่องมือทั้งหมดของตัวดู
ตัวเลือกเพิ่มเติม
ตรวจโมเดลเมื่อเปิด
เปิดพร้อมแผงผลลัพธ์
โหลดเมื่อผู้เข้าชมคลิกเท่านั้น
หมุนช้า ๆ จนกว่าจะมีคนแตะ
ล้อเมาส์เลื่อนหน้าเว็บ ซูมด้วย Ctrl
มุมมองแรก
อัตโนมัติ
มุมเฉียง
ด้านบน
ด้านหน้า
ด้านหลัง
ซ้าย
ขวา
ความสูง (px)
คำอธิบายสำหรับโปรแกรมอ่านหน้าจอ
โหลดตัวอย่าง
เดสก์ท็อป
แท็บเล็ต
โทรศัพท์
เปิดในแท็บใหม่
คัดลอกโค้ดสำหรับ
คัดลอก
คัดลอกแล้ว
ไฟล์ต้องมีลิงก์ https สาธารณะที่เว็บไซต์อื่นอ่านได้
กำลังตรวจลิงก์…
ผู้เข้าชมเปิดไฟล์นี้ได้
ฉากพร้อมฝังแล้ว
ทัวร์พร้อมฝังแล้ว
แปลงลิงก์หน้า {host} เป็นลิงก์ไฟล์โดยตรงแล้ว ผู้เข้าชมเปิดได้
อ่านลิงก์นี้ไม่ได้ ควรขึ้นต้นด้วย https://
{host} ไม่อนุญาตให้เว็บไซต์อื่นอ่านไฟล์ วางโมเดลบนเว็บไซต์ของคุณ GitHub หรือที่เก็บไฟล์บนคลาวด์แทน
อ่านไฟล์นี้ไม่ได้ ลิงก์อาจผิด หรือเซิร์ฟเวอร์ไม่อนุญาตให้เว็บไซต์อื่นอ่าน (CORS) ดู “วางไฟล์ไว้ที่ไหน” ด้านล่าง
เซิร์ฟเวอร์ตอบกลับด้วยข้อผิดพลาด {status} ตรวจว่าลิงก์เป็นสาธารณะ
ลิงก์นี้เปิดหน้าเว็บ ไม่ใช่ตัวไฟล์ หาลิงก์ดาวน์โหลดโดยตรง
ลิงก์ขึ้นต้นด้วย http:// และเบราว์เซอร์จะบล็อกในหน้าที่ปลอดภัย ใช้ https://
วางลิงก์โมเดลเพื่อรับโค้ด
เปิดโมเดล 3 มิติ
ฝังได้ที่ไหนบ้าง
โมเดลเดียวกันใช้ได้กับทุกที่ต่อไปนี้ เลือกหนึ่งที่แล้วตัวสร้างจะให้โค้ดที่ตรงกัน
วางโค้ดใน HTML ของหน้าเว็บตรงจุดที่ต้องการแสดงโมเดล
ถ้ามีปลั๊กอินฟรี Bimo IFC Viewer ให้วางชอร์ตโค้ดนี้ ถ้าไม่มี ให้เพิ่มบล็อก HTML แบบกำหนดเองแล้วใช้โค้ด HTML
บันทึกเป็นคอมโพเนนต์แล้ววางตรงที่ต้องการ ใช้กับ Next.js ได้เหมือนกัน
แท็กที่ให้ทั้งเหตุการณ์และข้อมูลจากโมเดล ดูเอกสาร SDK
พิมพ์ /embed เลือก Embed แล้ววางลิงก์นี้
แก้ไขหน้า เพิ่ม web part แบบฝัง แล้ววางโค้ด หากถูกบล็อก ให้ผู้ดูแลไซต์คอลเลกชันเพิ่ม www.ifcvieweronline.eu ใน Site settings → HTML Field Security
ในแดชบอร์ดของบริการ Power BI: Edit → Add a tile → Web content แล้ววางโค้ด ผู้ดูแลระบบอาจปิดไทล์นี้ไว้
ส่งทางอีเมลหรือแชต หรือใส่ไว้หลังปุ่ม
ใช้โค้ดนี้
วางไฟล์ไว้ที่ไหน
เบราว์เซอร์ของผู้เข้าชมดาวน์โหลดโมเดลจากที่อยู่โดยตรง เซิร์ฟเวอร์จึงต้องอนุญาต ตัวสร้างจะตรวจให้เมื่อคุณวางลิงก์
ที่ใช้ได้
เว็บไซต์ของคุณเอง เมื่อตั้งค่าเฮดเดอร์ด้านล่าง
ที่เก็บ GitHub สาธารณะ (เราแปลงลิงก์หน้าเป็นลิงก์ไฟล์ให้)
Dropbox ที่เป็นลิงก์สาธารณะ
Amazon S3, Cloudflare R2 หรือ Azure Blob ที่มีกฎ CORS
ที่ใช้ไม่ได้: Google Drive, OneDrive, SharePoint และ WeTransfer ไม่ให้เว็บไซต์อื่นอ่านไฟล์
อนุญาตให้เว็บไซต์อื่นอ่านโมเดลของคุณ
เพิ่มสิ่งนี้ในเซิร์ฟเวอร์ หลังจากนั้นเว็บไซต์ใดก็อ่านไฟล์ได้ จึงควรใช้เฉพาะโมเดลที่ต้องการเผยแพร่
คำถาม
ฟรีหรือไม่?
ฟรี ทั้งตัวสร้างและตัวดูที่ฝังไว้ ไม่ต้องมีบัญชี
โมเดลของฉันถูกอัปโหลดไปยังเซิร์ฟเวอร์ของคุณหรือไม่?
ไม่ เบราว์เซอร์ของผู้เข้าชมดาวน์โหลดจากที่อยู่ของคุณและเปิดที่นั่น เราไม่ได้รับไฟล์
ฝังหลายโมเดลพร้อมกันได้หรือไม่?
ได้ วางลิงก์คั่นด้วยจุลภาค งานสถาปัตยกรรม โครงสร้าง และงานระบบจะเปิดในฉากเดียว
อัปเดตโมเดลอย่างไร?
แทนที่ไฟล์ที่ที่อยู่เดิม โค้ดในหน้าเว็บไม่เปลี่ยน
ฝังทัวร์นำชมได้หรือไม่?
ได้ บันทึกทัวร์ในตัวดู คัดลอกลิงก์แชร์แล้ววางที่นี่
อ่านต่อ
คู่มือ: ฝังตัวดู IFC ทีละขั้นตอน
JavaScript SDK
การเชื่อมต่อทั้งหมด
ปลั๊กอิน WordPress
โมเดลตัวอย่าง
ลิงก์เท่านั้น`,
}

export const COPY = Object.fromEntries(Object.entries(RAW).map(([lang, text]) => {
  const lines = text.split('\n')
  if (lines.length !== K.length) throw new Error(`embed copy ${lang}: ${lines.length} lines, expected ${K.length}`)
  return [lang, Object.fromEntries(K.map((k, i) => [k, lines[i]]))]
}))
