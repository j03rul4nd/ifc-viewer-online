// Words of the site footer, in the ten languages of the site. Its columns reuse NAV_COPY.
import type { NavLang } from './copy'

interface FooterCopy {
  title: string; caption: string; nav: string; project: string; source: string;
  privacy: string; terms: string; solibri: string; related: string; privacyLine: string; madeBy: string
  open: (name: string, mb: number) => string
  /** Building names that change with the language. */
  names?: Partial<Record<'duplex' | 'torre-poblenou' | 'hotel-vela' | 'oriental-pearl' | 'swfc' | 'shanghai-tower', string>>
}

export const FOOTER_COPY: Record<NavLang, FooterCopy> = {
  en: { title: 'From a 7-metre house to a 632-metre tower', caption: 'IFC models you can open here, all at the same scale. Each outline comes from the geometry of its own file.',
    nav: 'Site', project: 'Project', source: 'Source code on GitHub', privacy: 'Privacy', terms: 'Terms', solibri: 'Solibri alternative', related: 'Related pages',
    privacyLine: 'The free viewer reads your files in the browser. Your files are not uploaded unless you choose to.', madeBy: 'Made by', open: (n, mb) => `Open ${n} in the viewer (IFC, ${mb} MB)` },
  es: { title: 'De una casa de 7 metros a una torre de 632', caption: 'Modelos IFC que puedes abrir aquí, todos a la misma escala. Cada silueta sale de la geometría de su propio archivo.',
    nav: 'Sitio', project: 'Proyecto', source: 'Código fuente en GitHub', privacy: 'Privacidad', terms: 'Condiciones', solibri: 'Alternativa a Solibri', related: 'Páginas relacionadas',
    privacyLine: 'El visor gratuito lee tus archivos en el navegador. Tus archivos no se suben salvo que tú lo elijas.', madeBy: 'Hecho por', open: (n, mb) => `Abrir ${n} en el visor (IFC, ${mb} MB)`, names: { duplex: 'Dúplex', 'oriental-pearl': 'Perla Oriental' } },
  de: { title: 'Vom 7-Meter-Haus zum 632-Meter-Turm', caption: 'IFC-Modelle, die Sie hier öffnen können, alle im selben Maßstab. Jeder Umriss stammt aus der Geometrie der eigenen Datei.',
    nav: 'Website', project: 'Projekt', source: 'Quellcode auf GitHub', privacy: 'Datenschutz', terms: 'Nutzungsbedingungen', solibri: 'Solibri-Alternative', related: 'Verwandte Seiten',
    privacyLine: 'Der kostenlose Viewer liest Ihre Dateien im Browser. Ihre Dateien werden nur hochgeladen, wenn Sie es wollen.', madeBy: 'Entwickelt von', open: (n, mb) => `${n} im Viewer öffnen (IFC, ${mb} MB)` },
  fr: { title: 'D’une maison de 7 mètres à une tour de 632', caption: 'Des maquettes IFC à ouvrir ici, toutes à la même échelle. Chaque silhouette vient de la géométrie de son propre fichier.',
    nav: 'Site', project: 'Projet', source: 'Code source sur GitHub', privacy: 'Confidentialité', terms: 'Conditions', solibri: 'Alternative à Solibri', related: 'Pages associées',
    privacyLine: 'La visionneuse gratuite lit vos fichiers dans le navigateur. Vos fichiers ne sont pas envoyés, sauf si vous le choisissez.', madeBy: 'Créé par', open: (n, mb) => `Ouvrir ${n} dans la visionneuse (IFC, ${mb} Mo)`, names: { 'oriental-pearl': 'Perle de l’Orient' } },
  pt: { title: 'De uma casa de 7 metros a uma torre de 632', caption: 'Modelos IFC que pode abrir aqui, todos à mesma escala. Cada silhueta vem da geometria do próprio ficheiro.',
    nav: 'Site', project: 'Projeto', source: 'Código-fonte no GitHub', privacy: 'Privacidade', terms: 'Termos', solibri: 'Alternativa ao Solibri', related: 'Páginas relacionadas',
    privacyLine: 'O visualizador gratuito lê os seus ficheiros no navegador. Os seus ficheiros não são enviados, a menos que o escolha.', madeBy: 'Feito por', open: (n, mb) => `Abrir ${n} no visualizador (IFC, ${mb} MB)`, names: { 'oriental-pearl': 'Pérola Oriental' } },
  it: { title: 'Da una casa di 7 metri a una torre di 632', caption: 'Modelli IFC che puoi aprire qui, tutti alla stessa scala. Ogni sagoma viene dalla geometria del proprio file.',
    nav: 'Sito', project: 'Progetto', source: 'Codice sorgente su GitHub', privacy: 'Privacy', terms: 'Termini', solibri: 'Alternativa a Solibri', related: 'Pagine correlate',
    privacyLine: 'Il visualizzatore gratuito legge i tuoi file nel browser. I tuoi file non vengono caricati, a meno che non lo scelga tu.', madeBy: 'Creato da', open: (n, mb) => `Apri ${n} nel visualizzatore (IFC, ${mb} MB)`, names: { 'oriental-pearl': 'Perla d’Oriente' } },
  ca: { title: 'D’una casa de 7 metres a una torre de 632', caption: 'Models IFC que pots obrir aquí, tots a la mateixa escala. Cada silueta surt de la geometria del seu propi fitxer.',
    nav: 'Lloc', project: 'Projecte', source: 'Codi font a GitHub', privacy: 'Privadesa', terms: 'Condicions', solibri: 'Alternativa a Solibri', related: 'Pàgines relacionades',
    privacyLine: 'El visor gratuït llegeix els teus fitxers al navegador. Els teus fitxers no es pugen si tu no ho decideixes.', madeBy: 'Fet per', open: (n, mb) => `Obrir ${n} al visor (IFC, ${mb} MB)`, names: { duplex: 'Dúplex', 'oriental-pearl': 'Perla d’Orient' } },
  zh: { title: '从 7 米的住宅到 632 米的高塔', caption: '这些 IFC 模型都可以在这里打开，并按同一比例绘制。每个轮廓都来自文件自身的几何数据。',
    nav: '网站', project: '项目', source: 'GitHub 源代码', privacy: '隐私', terms: '条款', solibri: 'Solibri 替代方案', related: '相关页面',
    privacyLine: '免费查看器在浏览器中读取文件。除非您选择上传，否则文件不会上传。', madeBy: '作者', open: (n, mb) => `在查看器中打开${n}（IFC，${mb} MB）`, names: { 'oriental-pearl': '东方明珠', swfc: '环球金融中心', 'shanghai-tower': '上海中心大厦' } },
  ja: { title: '高さ 7 m の住宅から 632 m のタワーまで', caption: 'ここで開ける IFC モデルを同じ縮尺で並べました。輪郭はすべて、各ファイルの形状データから描いています。',
    nav: 'サイト', project: 'プロジェクト', source: 'GitHub のソースコード', privacy: 'プライバシー', terms: '利用規約', solibri: 'Solibri の代替', related: '関連ページ',
    privacyLine: '無料ビューアはファイルをブラウザ内で読み込みます。ご自身で選ばない限り、ファイルはアップロードされません。', madeBy: '制作', open: (n, mb) => `${n}をビューアで開く（IFC、${mb} MB）`, names: { 'oriental-pearl': '東方明珠塔', 'shanghai-tower': '上海タワー' } },
  th: { title: 'จากบ้านสูง 7 เมตร ถึงหอคอยสูง 632 เมตร', caption: 'โมเดล IFC ที่เปิดดูได้ที่นี่ ทั้งหมดอยู่ในมาตราส่วนเดียวกัน เส้นรอบรูปมาจากเรขาคณิตในไฟล์ของแต่ละโมเดล',
    nav: 'เว็บไซต์', project: 'โครงการ', source: 'ซอร์สโค้ดบน GitHub', privacy: 'ความเป็นส่วนตัว', terms: 'ข้อกำหนด', solibri: 'ทางเลือกแทน Solibri', related: 'หน้าที่เกี่ยวข้อง',
    privacyLine: 'ตัวดูแบบฟรีอ่านไฟล์ในเบราว์เซอร์ ไฟล์ของคุณจะไม่ถูกอัปโหลด เว้นแต่คุณจะเลือกเอง', madeBy: 'สร้างโดย', open: (n, mb) => `เปิด ${n} ในตัวดู (IFC, ${mb} MB)`, names: { 'oriental-pearl': 'หอไข่มุกตะวันออก' } },
}
