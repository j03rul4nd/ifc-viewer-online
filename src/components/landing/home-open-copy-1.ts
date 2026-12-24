// Copy of the four «open an IFC» sections: English, Spanish. The rest is in home-open-copy-2.ts.
import type { OpenCopy } from './home-open'

export const OPEN_COPY_1: Record<'en' | 'es', OpenCopy> = {
  en: {
    use: {
      title: 'Open, look around, read, measure',
      lead: 'Drag an IFC file onto this page and the model opens in 3D. Then you can look around, read properties, measure and add more files.',
      free: 'Viewing, measuring, sections, floor plans, checking and export to IFC or GLB are free, with no time limit. What runs in your browser stays free. Paid plans add what needs our servers, such as storage in the EU and links for your client.',
      pricing: 'Compare plans and prices',
      clip: {
        alt: 'Screen recording: an IFC file is dropped on the page, the apartment building appears in 3D and a click on a wall shows its properties, with a running clock',
        caption: 'One take, not sped up: from dropping a 12.9 MB file to reading the properties of a wall.',
      },
      items: {
        section: { title: 'Move around and cut a section', body: 'Orbit, zoom or walk through the model. A section plane cuts it at any height or angle, so you can see inside.', alt: 'IFC model of an apartment building cut by a horizontal section plane, with the rooms of one floor visible and the section panel open' },
        measure: { title: 'Measure on the model', body: 'Click two points for a distance. Areas, angles and heights work the same way, and each result stays on the model with its label.', alt: 'Distances measured on the facade of an IFC apartment building, labelled in metres in the 3D view' },
        together: { title: 'Open several files together', body: 'Load architecture, structure and services at once. Each file keeps its own tree, and you can hide the ones you do not need.', alt: 'Architecture, structure and services of a hotel open together as three IFC files, listed in the tree beside the 3D view' },
      },
    },
    programs: {
      title: 'Open an IFC exported from your program',
      intro: 'The viewer opens .ifc and .ifczip files. It reads IFC2x3, IFC4 and IFC4.3. Choose your program to see how to export.',
      steps: {
        revit: ['Go to File > Export > IFC.', 'Choose the folder, the file name and a setup. The setup decides the IFC version.', 'Click Export.'],
        archicad: ['Go to File > Save as.', 'Under “Save as type”, choose .ifc, or .ifcZIP for a smaller file.', 'Choose a translator and click Save.'],
        tekla: ['Go to File > Export > IFC.', 'Type a file name and choose the version: IFC2x3, IFC4 or IFC4.3.', 'Click Export.'],
        civil3d: ['Install the IFC 4.3 Extension for Civil 3D and open your drawing.', 'Go to Add-ins > IFC Infrastructure > Export to IFC.', 'Choose the folder and click Save.'],
        allplan: ['Go to File > Export and click Export IFC Data.', 'Select the drawing files. They must belong to a building structure.', 'Choose an exchange profile for IFC 2x3, IFC 4 or IFC 4.3, and a file name ending in .ifc.'],
      },
      then: 'Then drag the file onto this page, or click “Open an IFC file”.',
      help: 'Export help',
      which: { q: 'Which program opens an IFC file?', a: 'You do not need to install one. The viewer runs in Chrome, Edge, Firefox and Safari, on Windows and macOS, without an account. If someone sent you an .ifc and you have no BIM software, drag it onto this page.', link: 'See more example models' },
      what: { q: 'What is an IFC file?', a: 'IFC (Industry Foundation Classes, ISO 16739) is the open format for exchanging BIM models. It stores the geometry and, for each element, its class, storey and properties.', link: 'Validate an IFC online' },
    },
    samples: {
      title: 'No file at hand? Open one of ours',
      body: 'Four IFC models, one click each. The size is that of the IFC.',
      items: {
        steel: { name: 'Steel hall', body: 'Columns, beams, bracing and bolts. A sample we made.' },
        vela: { name: 'Hotel Vela, Barcelona', body: 'Architecture, structure and services in three files. Our own approximate model.' },
        vienna: { name: 'Apartment building, Vienna', body: 'A complete test model by TU Wien. CC BY 4.0.' },
        cras: { name: 'CRAS laboratories, Porto', body: 'An as-built model of university labs, by Abreu et al. CC BY 4.0.' },
      },
      open: 'Open in the viewer',
    },
    speed: {
      title: 'How long an IFC takes to open',
      body: 'We timed five files on an ordinary laptop, from dropping the file to seeing the whole model.',
      head: ['File', 'Size', 'Elements', 'Seconds'],
      how: 'How we measured',
      machine: 'Lenovo IdeaPad laptop with AMD Ryzen 5 5600H, 16 GB of memory and integrated Radeon graphics. Windows 10, Chrome 159, with other programs open. Median of six runs on the live site, 24 December 2026.',
      method: 'Nothing was cached, so the time includes loading the viewer itself. We opened copies without the prepared geometry that makes our own samples faster. The time depends on your computer and on the model, so yours may take more or less.',
      limits: 'A file can be up to 1.5 GB. Above about 200 MB, use a computer with plenty of memory. Phones and tablets open IFC files too, but they handle less: tap “Open an IFC file” and pick the file.',
    },
  },
  es: {
    use: {
      title: 'Abre, recorre, consulta y mide',
      lead: 'Arrastra un archivo IFC a esta página y el modelo se abre en 3D. Después puedes recorrerlo, leer propiedades, medir y añadir más archivos.',
      free: 'Ver, medir, seccionar, sacar plantas, comprobar el modelo y exportar a IFC o GLB es gratis y sin límite de tiempo. Lo que funciona en tu navegador seguirá siendo gratis. Los planes de pago añaden lo que necesita nuestros servidores, como almacenamiento en la UE y enlaces para tu cliente.',
      pricing: 'Comparar planes y precios',
      clip: {
        alt: 'Grabación de pantalla: se suelta un archivo IFC en la página, el edificio aparece en 3D y un clic en un muro muestra sus propiedades, con un cronómetro en marcha',
        caption: 'Una sola toma, sin acelerar: desde que se suelta un archivo de 12,9 MB hasta leer las propiedades de un muro.',
      },
      items: {
        section: { title: 'Muévete y corta una sección', body: 'Gira, acércate o camina por el modelo. Un plano de sección lo corta a cualquier altura o ángulo para que veas el interior.', alt: 'Modelo IFC de un edificio de viviendas cortado por un plano horizontal, con las estancias de una planta a la vista y el panel de secciones abierto' },
        measure: { title: 'Mide sobre el modelo', body: 'Haz clic en dos puntos y tienes la distancia. Las áreas, los ángulos y las alturas funcionan igual, y cada medida se queda en el modelo con su etiqueta.', alt: 'Distancias medidas en la fachada de un edificio de viviendas IFC, con su etiqueta en metros en la vista 3D' },
        together: { title: 'Abre varios archivos a la vez', body: 'Carga arquitectura, estructura e instalaciones juntas. Cada archivo conserva su árbol y puedes ocultar los que no necesites.', alt: 'Arquitectura, estructura e instalaciones de un hotel abiertas a la vez en tres archivos IFC, con su lista en el árbol junto a la vista 3D' },
      },
    },
    programs: {
      title: 'Abre un IFC exportado desde tu programa',
      intro: 'El visor IFC abre archivos .ifc y .ifczip. Lee IFC2x3, IFC4 e IFC4.3. Elige tu programa y verás cómo exportar.',
      steps: {
        revit: ['Ve a Archivo > Exportar > IFC.', 'Elige la carpeta, el nombre del archivo y una configuración, que es la que decide la versión de IFC.', 'Haz clic en Exportar.'],
        archicad: ['Ve a Archivo > Guardar como.', 'En «Guardar como tipo», elige .ifc, o .ifcZIP si quieres un archivo más pequeño.', 'Elige un traductor y guarda.'],
        tekla: ['Ve a Archivo > Exportar > IFC.', 'Escribe el nombre del archivo y elige la versión: IFC2x3, IFC4 o IFC4.3.', 'Haz clic en Exportar.'],
        civil3d: ['Instala la extensión IFC 4.3 para Civil 3D y abre tu dibujo.', 'Ve a Complementos > Infraestructura IFC > Exportar a IFC.', 'Elige la carpeta y haz clic en Guardar.'],
        allplan: ['Ve a Archivo > Exportar y haz clic en Exportar datos IFC.', 'Selecciona los archivos de dibujo. Tienen que estar asignados a una estructura de obra.', 'Elige un perfil de intercambio para IFC 2x3, IFC 4 o IFC 4.3 y un nombre de archivo que acabe en .ifc.'],
      },
      then: 'Después, arrastra el archivo a esta página o pulsa «Abrir un archivo IFC».',
      help: 'Ayuda de exportación',
      which: { q: '¿Con qué programa se abre un archivo IFC?', a: 'Con ninguno que haya que instalar. El visor funciona en Chrome, Edge, Firefox y Safari, en Windows y en macOS, sin cuenta. Si te han mandado un .ifc y no tienes ningún programa BIM, arrástralo a esta página.', link: 'Ver más modelos de ejemplo' },
      what: { q: '¿Qué es un archivo IFC?', a: 'IFC (Industry Foundation Classes, ISO 16739) es el formato abierto de intercambio de modelos BIM. Guarda la geometría y, de cada elemento, su clase, su planta y sus propiedades.', link: 'Validar un IFC online' },
    },
    samples: {
      title: '¿No tienes un archivo a mano? Abre uno de los nuestros',
      body: 'Cuatro modelos IFC, a un clic. El tamaño es el del archivo IFC.',
      items: {
        steel: { name: 'Nave de acero', body: 'Pilares, vigas, arriostramientos y tornillos. Es un ejemplo hecho por nosotros.' },
        vela: { name: 'Hotel Vela, Barcelona', body: 'Arquitectura, estructura e instalaciones en tres archivos. Es un modelo nuestro y aproximado.' },
        vienna: { name: 'Edificio de viviendas, Viena', body: 'Un modelo de prueba completo de la TU Wien. CC BY 4.0.' },
        cras: { name: 'Laboratorios CRAS, Oporto', body: 'Modelo as-built de unos laboratorios universitarios, de Abreu et al. CC BY 4.0.' },
      },
      open: 'Abrir en el visor',
    },
    speed: {
      title: 'Cuánto tarda en abrirse un IFC',
      body: 'Hemos cronometrado cinco archivos en un portátil normal, desde que se suelta el archivo hasta que se ve el modelo entero.',
      head: ['Archivo', 'Tamaño', 'Elementos', 'Segundos'],
      how: 'Cómo lo medimos',
      machine: 'Portátil Lenovo IdeaPad con AMD Ryzen 5 5600H, 16 GB de memoria y gráfica Radeon integrada. Windows 10, Chrome 159 y otros programas abiertos. Mediana de seis pruebas en la web publicada, 24 de diciembre de 2026.',
      method: 'No había nada en caché, así que el tiempo incluye cargar el propio visor. Abrimos copias sin la geometría preparada que acelera nuestros ejemplos. El tiempo depende del ordenador y del modelo, así que el tuyo puede tardar más o menos.',
      limits: 'Cada archivo puede tener hasta 1,5 GB. A partir de unos 200 MB conviene un ordenador con bastante memoria. La tablet y el móvil también abren archivos IFC, pero aguantan menos: pulsa «Abrir un archivo IFC» y elige el archivo.',
    },
  },
}
