// The words of the ISO 19650 file name checker. Checked against secondary
// sources on 2026-12-23 (theenghub.co.uk, bimleed.com, ddxtransformation.com):
// the annex itself is sold by BSI, so the page never claims to carry its lists.
export const ISO_LANGS = ['en', 'es'] as const
export type IsoLang = (typeof ISO_LANGS)[number]
export const ISO_SLUG: Record<IsoLang, string> = { en: 'iso-19650-file-name-checker', es: 'es/comprobador-nombres-iso-19650' }

export interface IsoCopy {
  title: string; desc: string; nav: string; badge: string; h1: [string, string]; lead: string
  edition: string; e18: string; e21: string; input: string; hint: string; build: string; buildSub: string; copy: string; copied: string
  fields18: string[]; fields21: string[]
  js: Record<string, string>
  rulesTitle: string; rulesSub: string; head: string[]; rules: string[][]
  notTitle: string; not: string[]
  mistakesTitle: string; mistakes: [string, string][]
  faqTitle: string; faq: [string, string][]; endTitle: string; endBody: string; endCta: string; related: string; home: string; article: string; checklist: string; validator: string
}
export const ISO_COPY: Record<IsoLang, IsoCopy> = {
  en: {
    title: 'ISO 19650 File Name Checker and Generator, Free', nav: 'ISO 19650 file name checker',
    desc: 'Paste your BIM file names and see which field is wrong in each one. Checks the 2018 and 2021 UK annex formats and builds a correct name. Free, no account.',
    badge: 'Free · No account · Nothing is sent', h1: ['ISO 19650 file name checker', 'Paste your names and see which field is wrong'],
    lead: 'One name per line, or the whole list copied from your CDE. The check runs on this page: the names are not sent anywhere.',
    edition: 'Format your project uses', e18: '2018 annex: two-character type (M3, DR)', e21: '2021 revision: one-letter form (M, D)',
    input: 'File names, one per line', hint: 'With or without the extension.',
    build: 'Build a name', buildSub: 'Fill in the seven fields.', copy: 'Copy', copied: 'Copied',
    fields18: ['Project', 'Originator', 'Volume / system', 'Level / location', 'Type', 'Role', 'Number'],
    fields21: ['Project', 'Originator', 'Functional breakdown', 'Spatial breakdown', 'Form', 'Discipline', 'Number'],
    js: {
      ok: 'Correct structure', summaryOk: '{n} checked. All have the right structure.', summaryBad: '{bad} of {n} need a change.',
      count: 'Fields found: {n}. It needs 7, separated by hyphens.', empty: 'The field “{f}” is empty.', chars: '“{v}” in {f}: only letters and digits.',
      lower: 'Use capital letters.', len: '“{v}” in {f}: {want} characters expected.', num: '“{v}” in {f}: only digits.', len1: '“{v}” in {f}: one letter expected in this format.',
      status: '“{v}” looks like a status or revision code. Keep it in the CDE, not in the name.', dup: 'This name is repeated in the list.', space: 'It has spaces.',
    },
    rulesTitle: 'What it checks', rulesSub: 'Lengths are the ones recommended with the 2018 annex. The 2021 revision removed them, so in that format only the structure and the one-letter codes are checked.',
    head: ['Field', '2018 annex', '2021 revision'],
    rules: [['Project', '2 to 6 characters', 'Letters and digits'], ['Originator', '3 to 6 characters', 'Letters and digits'], ['Volume / system', '1 or 2 characters', 'Functional breakdown: letters and digits'], ['Level / location', '2 characters', 'Spatial breakdown: letters and digits'], ['Type', '2 characters: M3, DR, SP…', 'Form: one letter'], ['Role', '1 or 2 characters', 'Discipline: one letter'], ['Number', '4 to 6 digits', 'Digits']],
    notTitle: 'What it cannot know', not: ['Each project agrees its own codes. The checker tells you that a name has the right shape. It cannot tell you that Z1 exists in your project, or that ARQ is the code of your company.', 'For that, compare the list with the information standard of the project. Its code tables are the ones that count.'],
    mistakesTitle: 'Names that fail most often', mistakes: [
      ['TWR-ARQ-Z1-03-M3-A-0001-S2-P03', 'Status and revision are in the name, so every issue becomes a different file.'],
      ['TWR-ARQ-Z1-3-M3-A-0001', 'The level has one character. Written as 03, the list also sorts in the right order.'],
      ['TWR_ARQ_Z1_03_M3_A_0001', 'Underscores instead of hyphens: a program reads it as one single field.'],
      ['TWR-ARQ-03-M3-A-0001', 'One field is missing. If there is no volume, write the code your project uses for “not applicable”, usually XX.']],
    faqTitle: 'Questions', faq: [
      ['Which format does my project use?', 'Look in the project’s information standard. If the type has two characters, such as M3 or DR, it follows the 2018 annex. If it has one letter, it follows the 2021 revision.'],
      ['Does ISO 19650 require these seven fields?', 'The standard asks for a unique ID based on an agreed convention. The seven fields come from the UK National Annex, which many projects outside the UK also use.'],
      ['Can it check the names of files already in my CDE?', 'Yes: export or copy the list of names and paste it here. The files themselves are not needed.']],
    endTitle: 'The name is right. And the model?', endBody: 'Open the IFC and check what is inside: GUIDs, storeys, properties and classification. It is free and the file stays on your computer.', endCta: 'Check an IFC model',
    related: 'Related', home: 'Free IFC viewer', article: 'ISO 19650 naming convention explained', checklist: 'ISO 19650 checklist for IFC deliveries', validator: 'IFC validator',
  },
  es: {
    title: 'Comprobador de nombres de archivo ISO 19650, gratis', nav: 'Comprobador de nombres ISO 19650',
    desc: 'Pega los nombres de tus archivos BIM y mira qué campo falla en cada uno. Admite los formatos de 2018 y 2021 y te genera un nombre correcto. Gratis y sin cuenta.',
    badge: 'Gratis · Sin cuenta · No se envía nada', h1: ['Comprobador de nombres ISO 19650', 'Pega tus nombres y mira qué campo falla'],
    lead: 'Un nombre por línea, o la lista entera copiada de tu CDE. La comprobación se hace en esta página: los nombres no se envían a ningún sitio.',
    edition: 'Formato que usa tu proyecto', e18: 'Anexo de 2018: tipo de dos caracteres (M3, DR)', e21: 'Revisión de 2021: forma de una letra (M, D)',
    input: 'Nombres de archivo, uno por línea', hint: 'Con extensión o sin ella.',
    build: 'Crea un nombre', buildSub: 'Rellena los siete campos.', copy: 'Copiar', copied: 'Copiado',
    fields18: ['Proyecto', 'Originador', 'Volumen / sistema', 'Nivel / ubicación', 'Tipo', 'Rol', 'Número'],
    fields21: ['Proyecto', 'Originador', 'Desglose funcional', 'Desglose espacial', 'Forma', 'Disciplina', 'Número'],
    js: {
      ok: 'Estructura correcta', summaryOk: '{n} comprobados. Todos tienen la estructura correcta.', summaryBad: '{bad} de {n} necesitan un cambio.',
      count: 'Campos encontrados: {n}. Necesita 7, separados por guiones.', empty: 'El campo «{f}» está vacío.', chars: '«{v}» en {f}: solo letras y números.',
      lower: 'Usa mayúsculas.', len: '«{v}» en {f}: se esperan {want} caracteres.', num: '«{v}» en {f}: solo números.', len1: '«{v}» en {f}: en este formato se espera una sola letra.',
      status: '«{v}» parece un código de estado o de revisión. Va en el CDE, no en el nombre.', dup: 'Este nombre está repetido en la lista.', space: 'Tiene espacios.',
    },
    rulesTitle: 'Qué comprueba', rulesSub: 'Las longitudes son las recomendadas con el anexo de 2018. La revisión de 2021 las eliminó, así que en ese formato solo se comprueban la estructura y los códigos de una letra.',
    head: ['Campo', 'Anexo de 2018', 'Revisión de 2021'],
    rules: [['Proyecto', 'De 2 a 6 caracteres', 'Letras y números'], ['Originador', 'De 3 a 6 caracteres', 'Letras y números'], ['Volumen / sistema', '1 o 2 caracteres', 'Desglose funcional: letras y números'], ['Nivel / ubicación', '2 caracteres', 'Desglose espacial: letras y números'], ['Tipo', '2 caracteres: M3, DR, SP…', 'Forma: una letra'], ['Rol', '1 o 2 caracteres', 'Disciplina: una letra'], ['Número', 'De 4 a 6 cifras', 'Cifras']],
    notTitle: 'Lo que no puede saber', not: ['Cada proyecto acuerda sus códigos. El comprobador te dice si un nombre tiene la forma correcta. No puede saber si Z1 existe en tu proyecto ni si ARQ es el código de tu empresa.', 'Para eso, compara la lista con el estándar de información del proyecto. Sus tablas de códigos son las que valen.'],
    mistakesTitle: 'Los nombres que más fallan', mistakes: [
      ['TWR-ARQ-Z1-03-M3-A-0001-S2-P03', 'El estado y la revisión están en el nombre, así que cada emisión se convierte en un archivo distinto.'],
      ['TWR-ARQ-Z1-3-M3-A-0001', 'El nivel tiene un solo carácter. Si escribes 03, además la lista se ordena bien.'],
      ['TWR_ARQ_Z1_03_M3_A_0001', 'Lleva guiones bajos: un programa lo lee como un único campo.'],
      ['TWR-ARQ-03-M3-A-0001', 'Falta un campo. Si no hay volumen, escribe el código de tu proyecto para «no aplica», que suele ser XX.']],
    faqTitle: 'Preguntas', faq: [
      ['¿Qué formato usa mi proyecto?', 'Míralo en el estándar de información del proyecto. Si el tipo tiene dos caracteres, como M3 o DR, sigue el anexo de 2018. Si tiene una letra, sigue la revisión de 2021.'],
      ['¿La ISO 19650 obliga a usar estos siete campos?', 'La norma pide un identificador único basado en una convención acordada. Los siete campos vienen del Anexo Nacional del Reino Unido, que también usan muchos proyectos de otros países.'],
      ['¿Puedo comprobar los nombres que ya están en mi CDE?', 'Sí: exporta o copia la lista de nombres y pégala aquí. No hacen falta los archivos.']],
    endTitle: 'El nombre está bien. ¿Y el modelo?', endBody: 'Abre el IFC y comprueba lo que lleva dentro: GUID, plantas, propiedades y clasificación. Es gratis y el archivo no sale de tu ordenador.', endCta: 'Comprobar un modelo IFC',
    related: 'Relacionado', home: 'Visor IFC gratis', article: 'La nomenclatura ISO 19650 explicada', checklist: 'Lista de comprobación ISO 19650 para entregas IFC', validator: 'Validador IFC',
  },
}
