// Words of the bar that shares, cites, prints and hands an article to an AI, keyed by the
// article's language, plus the headings its static page and Markdown file share with it.

export interface ArticleToolsCopy {
  label: string; share: string; cite: string; pdf: string; ai: string
  link: string; summary: string; email: string
  copy: string; copied: string; failed: string
  markdown: string; openMarkdown: string
  aiHint: string; ask: (assistant: string) => string; prompt: (url: string) => string
  reuse: string; reuseText: string; faq: string; sourceLine: string; readNext: string
}

const COPY: Record<string, ArticleToolsCopy> = {
  en: { label: 'Article tools', share: 'Share', cite: 'Cite', pdf: 'Save as PDF', ai: 'Use with AI',
    link: 'Copy link', summary: 'Copy summary and link', email: 'Email', copy: 'Copy', copied: 'Copied', failed: 'The browser blocked copying. Select the text and copy it.',
    markdown: 'Copy as Markdown', openMarkdown: 'Open the .md file', aiHint: 'The assistant opens with a question about this article already written.', ask: (a) => `Ask ${a}`,
    prompt: (u) => `Read ${u} and give me its three practical conclusions. Explain the IFC and BIM terms I may not know. Then answer my questions, quoting the section you use.`,
    reuse: 'Use this article in your work', reuseText: 'Quote it in a project defence, a tender or a class: the reference is ready to paste, and the PDF keeps the sources and the address.',
    faq: 'Frequently asked questions', sourceLine: 'Source', readNext: 'Read next' },
  es: { label: 'Herramientas del artículo', share: 'Compartir', cite: 'Citar', pdf: 'Guardar en PDF', ai: 'Usar con IA',
    link: 'Copiar enlace', summary: 'Copiar resumen y enlace', email: 'Correo', copy: 'Copiar', copied: 'Copiado', failed: 'El navegador ha bloqueado la copia. Selecciona el texto y cópialo.',
    markdown: 'Copiar en Markdown', openMarkdown: 'Abrir el archivo .md', aiHint: 'El asistente se abre con una pregunta sobre este artículo ya escrita.', ask: (a) => `Preguntar a ${a}`,
    prompt: (u) => `Lee ${u} y dame sus tres conclusiones prácticas. Explica los términos de IFC y BIM que quizá no conozca. Después responde a mis preguntas citando el apartado que uses.`,
    reuse: 'Usa este artículo en tu trabajo', reuseText: 'Cítalo en la defensa de un proyecto, en una licitación o en clase: la referencia está lista para pegar y el PDF conserva las fuentes y la dirección.',
    faq: 'Preguntas frecuentes', sourceLine: 'Fuente', readNext: 'Sigue leyendo' },
  de: { label: 'Artikel-Werkzeuge', share: 'Teilen', cite: 'Zitieren', pdf: 'Als PDF sichern', ai: 'Mit KI nutzen',
    link: 'Link kopieren', summary: 'Zusammenfassung und Link kopieren', email: 'E-Mail', copy: 'Kopieren', copied: 'Kopiert', failed: 'Der Browser hat das Kopieren blockiert. Markieren Sie den Text und kopieren Sie ihn.',
    markdown: 'Als Markdown kopieren', openMarkdown: '.md-Datei öffnen', aiHint: 'Der Assistent öffnet sich mit einer fertigen Frage zu diesem Artikel.', ask: (a) => `${a} fragen`,
    prompt: (u) => `Lies ${u} und nenne mir die drei praktischen Schlussfolgerungen. Erkläre IFC- und BIM-Begriffe, die ich vielleicht nicht kenne. Beantworte danach meine Fragen und zitiere den verwendeten Abschnitt.`,
    reuse: 'Diesen Artikel in Ihrer Arbeit verwenden', reuseText: 'Für Projektpräsentation, Ausschreibung oder Unterricht: Die Quellenangabe ist fertig zum Einfügen, und das PDF behält Quellen und Adresse.',
    faq: 'Häufige Fragen', sourceLine: 'Quelle', readNext: 'Weiterlesen' },
  fr: { label: 'Outils de l’article', share: 'Partager', cite: 'Citer', pdf: 'Enregistrer en PDF', ai: 'Utiliser avec une IA',
    link: 'Copier le lien', summary: 'Copier le résumé et le lien', email: 'E-mail', copy: 'Copier', copied: 'Copié', failed: 'Le navigateur a bloqué la copie. Sélectionnez le texte et copiez-le.',
    markdown: 'Copier en Markdown', openMarkdown: 'Ouvrir le fichier .md', aiHint: 'L’assistant s’ouvre avec une question déjà rédigée sur cet article.', ask: (a) => `Demander à ${a}`,
    prompt: (u) => `Lis ${u} et donne-moi ses trois conclusions pratiques. Explique les termes IFC et BIM que je ne connais peut-être pas. Réponds ensuite à mes questions en citant la section utilisée.`,
    reuse: 'Utilisez cet article dans votre travail', reuseText: 'Pour une soutenance de projet, un appel d’offres ou un cours : la référence est prête à coller et le PDF conserve les sources et l’adresse.',
    faq: 'Questions fréquentes', sourceLine: 'Source', readNext: 'À lire ensuite' },
  pt: { label: 'Ferramentas do artigo', share: 'Partilhar', cite: 'Citar', pdf: 'Guardar em PDF', ai: 'Usar com IA',
    link: 'Copiar ligação', summary: 'Copiar resumo e ligação', email: 'E-mail', copy: 'Copiar', copied: 'Copiado', failed: 'O navegador bloqueou a cópia. Selecione o texto e copie-o.',
    markdown: 'Copiar em Markdown', openMarkdown: 'Abrir o ficheiro .md', aiHint: 'O assistente abre com uma pergunta sobre este artigo já escrita.', ask: (a) => `Perguntar ao ${a}`,
    prompt: (u) => `Lê ${u} e dá-me as três conclusões práticas. Explica os termos de IFC e BIM que eu possa não conhecer. Depois responde às minhas perguntas, citando a secção que usares.`,
    reuse: 'Use este artigo no seu trabalho', reuseText: 'Cite-o na defesa de um projeto, num concurso ou numa aula: a referência está pronta a colar e o PDF mantém as fontes e o endereço.',
    faq: 'Perguntas frequentes', sourceLine: 'Fonte', readNext: 'Continue a ler' },
  it: { label: 'Strumenti dell’articolo', share: 'Condividi', cite: 'Cita', pdf: 'Salva in PDF', ai: 'Usa con l’IA',
    link: 'Copia link', summary: 'Copia riassunto e link', email: 'E-mail', copy: 'Copia', copied: 'Copiato', failed: 'Il browser ha bloccato la copia. Seleziona il testo e copialo.',
    markdown: 'Copia in Markdown', openMarkdown: 'Apri il file .md', aiHint: 'L’assistente si apre con una domanda su questo articolo già scritta.', ask: (a) => `Chiedi a ${a}`,
    prompt: (u) => `Leggi ${u} e dammi le tre conclusioni pratiche. Spiega i termini IFC e BIM che potrei non conoscere. Poi rispondi alle mie domande citando la sezione che usi.`,
    reuse: 'Usa questo articolo nel tuo lavoro', reuseText: 'Citalo nella difesa di un progetto, in una gara o a lezione: il riferimento è pronto da incollare e il PDF conserva fonti e indirizzo.',
    faq: 'Domande frequenti', sourceLine: 'Fonte', readNext: 'Continua a leggere' },
  ca: { label: 'Eines de l’article', share: 'Comparteix', cite: 'Cita', pdf: 'Desa en PDF', ai: 'Usa amb IA',
    link: 'Copia l’enllaç', summary: 'Copia resum i enllaç', email: 'Correu', copy: 'Copia', copied: 'Copiat', failed: 'El navegador ha blocat la còpia. Selecciona el text i copia’l.',
    markdown: 'Copia en Markdown', openMarkdown: 'Obre el fitxer .md', aiHint: 'L’assistent s’obre amb una pregunta sobre aquest article ja escrita.', ask: (a) => `Pregunta a ${a}`,
    prompt: (u) => `Llegeix ${u} i dona’m les tres conclusions pràctiques. Explica els termes d’IFC i BIM que potser no conec. Després respon les meves preguntes citant l’apartat que facis servir.`,
    reuse: 'Fes servir aquest article a la teva feina', reuseText: 'Cita’l en la defensa d’un projecte, en una licitació o a classe: la referència és a punt per enganxar i el PDF conserva les fonts i l’adreça.',
    faq: 'Preguntes freqüents', sourceLine: 'Font', readNext: 'Continua llegint' },
  zh: { label: '文章工具', share: '分享', cite: '引用', pdf: '保存为 PDF', ai: '配合 AI 使用',
    link: '复制链接', summary: '复制摘要和链接', email: '电子邮件', copy: '复制', copied: '已复制', failed: '浏览器阻止了复制。请选中文本后手动复制。',
    markdown: '复制为 Markdown', openMarkdown: '打开 .md 文件', aiHint: '助手打开时，已写好关于本文的问题。', ask: (a) => `询问 ${a}`,
    prompt: (u) => `请阅读 ${u} ，给出三条实用结论，解释我可能不熟悉的 IFC 和 BIM 术语，然后回答我的问题，并注明所引用的章节。`,
    reuse: '在工作中使用本文', reuseText: '可用于项目答辩、投标或教学：引用格式可直接粘贴，PDF 保留来源和网址。', faq: '常见问题', sourceLine: '来源', readNext: '继续阅读' },
  ja: { label: '記事ツール', share: '共有', cite: '引用', pdf: 'PDF で保存', ai: 'AI で使う',
    link: 'リンクをコピー', summary: '要約とリンクをコピー', email: 'メール', copy: 'コピー', copied: 'コピーしました', failed: 'ブラウザがコピーをブロックしました。テキストを選択してコピーしてください。',
    markdown: 'Markdown でコピー', openMarkdown: '.md ファイルを開く', aiHint: 'この記事についての質問が入力された状態でアシスタントが開きます。', ask: (a) => `${a} に質問`,
    prompt: (u) => `${u} を読み、実務に役立つ結論を 3 つ挙げてください。IFC と BIM の用語も説明してください。その後、参照した節を示しながら質問に答えてください。`,
    reuse: 'この記事を仕事で使う', reuseText: 'プロジェクト発表、入札、授業での引用に。出典はそのまま貼り付けられ、PDF には参考文献と URL が残ります。', faq: 'よくある質問', sourceLine: '出典', readNext: '次に読む' },
  th: { label: 'เครื่องมือของบทความ', share: 'แชร์', cite: 'อ้างอิง', pdf: 'บันทึกเป็น PDF', ai: 'ใช้กับ AI',
    link: 'คัดลอกลิงก์', summary: 'คัดลอกสรุปและลิงก์', email: 'อีเมล', copy: 'คัดลอก', copied: 'คัดลอกแล้ว', failed: 'เบราว์เซอร์บล็อกการคัดลอก โปรดเลือกข้อความแล้วคัดลอกเอง',
    markdown: 'คัดลอกเป็น Markdown', openMarkdown: 'เปิดไฟล์ .md', aiHint: 'ผู้ช่วยจะเปิดพร้อมคำถามเกี่ยวกับบทความนี้ที่เขียนไว้แล้ว', ask: (a) => `ถาม ${a}`,
    prompt: (u) => `อ่าน ${u} แล้วสรุปข้อสรุปเชิงปฏิบัติ 3 ข้อ อธิบายคำศัพท์ IFC และ BIM ที่ฉันอาจไม่รู้จัก จากนั้นตอบคำถามของฉันโดยอ้างถึงหัวข้อที่ใช้`,
    reuse: 'ใช้บทความนี้ในงานของคุณ', reuseText: 'อ้างอิงได้ในการนำเสนอโครงการ การประมูล หรือชั้นเรียน รายการอ้างอิงพร้อมวาง และ PDF เก็บแหล่งที่มาและที่อยู่ไว้ครบ', faq: 'คำถามที่พบบ่อย', sourceLine: 'แหล่งที่มา', readNext: 'อ่านต่อ' },
}

export const articleToolsCopy = (lang: string): ArticleToolsCopy => COPY[lang] ?? COPY.en
