// ─── Home page: the workspace section ────────────────────────────────────────
// The paid workspace (early access, billing from January 2027) in one section:
// the launch film and a button to /videos/ (scripts/seo/generate-videos-page.ts),
// which shows every clip with a link to the landing that explains it. React
// (HomeStory.tsx WorkspaceSection) and the static first paint
// (scripts/seo/home-story-html.ts) both read this file.
//
// Clips come from scripts/video (public/media/launch/manifest.json). A page
// plays the film recorded in its own language, else the English one. Nothing
// loads until the reader presses play: the section shows a lazy poster image
// and swaps in a <video preload="none"> on click, so the hero stays the LCP.

import manifest from '../../../public/media/launch/manifest.json'
import type { HomeLang } from './home-copy'
import { PRODUCT_FILMS } from '../../lib/videos/product-films'
import { VIDEOS_COPY, videosPath } from '../../lib/videos/videos-page'

interface ClipEntry { id: string; lang: string; orientation: string; width: number; height: number; duration: number; src: string; poster: string }
const CLIPS = (manifest as { videos: ClipEntry[] }).videos

export interface Clip { src: string; poster: string; width: number; height: number; duration: number; lang: string }

/** The horizontal clip in the page's language when recorded, else English. */
export function clipFor(id: string, l: HomeLang): Clip | null {
  const pick = (lang: string) => CLIPS.find((v) => v.id === id && v.lang === lang && v.orientation === 'horizontal')
  const v = pick(l) ?? pick('en')
  return v ? { src: v.src, poster: v.poster, width: v.width, height: v.height, duration: v.duration, lang: v.lang } : null
}

/** The film of the section: the newest that is there. And up to three short ones under it, each with one question. */
export const BIG = ['ws-week', 'film-door', 'launch'] as const
export const SHORT = ['ws-behind', 'ws-changed', 'ws-client'] as const
export const bigFilm = (l: HomeLang): Clip | null => BIG.map((id) => clipFor(id, l)).find(Boolean) ?? null
export interface Short { id: string; title: string; line: string; wide: Clip; tall?: Clip }
export function shorts(l: HomeLang): Short[] {
  return SHORT.flatMap((id) => { const wide = clipFor(id, l), up = CLIPS.find((v) => v.id === id && v.lang === wide?.lang && v.orientation === 'vertical'); return wide ? [{ id, ...PRODUCT_FILMS[id][l], wide, tall: up && { ...up } }] : [] })
}
/** Beside films whose screens are not public yet. */
export const SOON: Record<HomeLang, string> = {
  en: 'The screens are from the new version, coming soon.', es: 'Las pantallas son de la versión nueva, que llega pronto.', ca: 'Les pantalles són de la versió nova, que arriba aviat.', de: 'Die Bildschirme zeigen die neue Version, die bald kommt.', fr: 'Les écrans sont ceux de la nouvelle version, qui arrive bientôt.',
  it: 'Le schermate sono della nuova versione, in arrivo a breve.', pt: 'Os ecrãs são da nova versão, que chega em breve.', ja: '画面は近日公開の新しいバージョンのものです。', zh: '画面来自即将推出的新版本。', th: 'หน้าจอในวิดีโอเป็นเวอร์ชันใหม่ที่จะเปิดเร็ว ๆ นี้',
}

export interface WorkspaceCopy {
  label: string
  title: string
  body: string
  /** Button on the film poster. `{s}` = length in seconds. */
  film: string
  /** Play button text on each card. */
  play: string
  /** Under a clip that is not in the page's language. */
  inEnglish: string
}

export const WORKSPACE_COPY: Record<HomeLang, WorkspaceCopy> = {
  en: {
    label: 'The workspace, in early access',
    title: 'When the same project comes back every week',
    body: 'The viewer stays free, with no account. The workspace is for studios that check, share and hand over the same project, revision after revision. It is in early access, and billing opens in January 2027.',
    film: 'Watch the workspace tour ({s} s)',
    play: 'Play the clip',
    inEnglish: 'Clip in English',
  },
  es: {
    label: 'El espacio de trabajo, en acceso anticipado',
    title: 'Cuando el mismo proyecto vuelve cada semana',
    body: 'El visor sigue gratis y sin cuenta. El espacio de trabajo es para estudios que revisan, comparten y entregan el mismo proyecto, revisión tras revisión. Está en acceso anticipado y el cobro empieza en enero de 2027.',
    film: 'Ver el recorrido del espacio de trabajo ({s} s)',
    play: 'Ver el vídeo',
    inEnglish: 'Vídeo en inglés',
  },
  ca: {
    label: 'L’espai de treball, en accés anticipat',
    title: 'Quan el mateix projecte torna cada setmana',
    body: 'El visor continua gratuït i sense compte. L’espai de treball és per a estudis que revisen, comparteixen i lliuren el mateix projecte, revisió rere revisió. És en accés anticipat i el cobrament comença el gener del 2027.',
    film: 'Mira el recorregut de l’espai de treball ({s} s)',
    play: 'Mira el vídeo',
    inEnglish: 'Vídeo en anglès',
  },
  de: {
    label: 'Der Arbeitsbereich, im Early Access',
    title: 'Wenn dasselbe Projekt jede Woche wiederkommt',
    body: 'Der Viewer bleibt kostenlos und ohne Konto. Der Arbeitsbereich ist für Büros, die dasselbe Projekt Revision für Revision prüfen, teilen und übergeben. Er ist im Early Access, abgerechnet wird ab Januar 2027.',
    film: 'Rundgang durch den Arbeitsbereich ansehen ({s} s)',
    play: 'Clip abspielen',
    inEnglish: 'Clip auf Englisch',
  },
  fr: {
    label: 'L’espace de travail, en accès anticipé',
    title: 'Quand le même projet revient chaque semaine',
    body: 'La visionneuse reste gratuite et sans compte. L’espace de travail s’adresse aux bureaux qui vérifient, partagent et livrent le même projet, révision après révision. Il est en accès anticipé, la facturation ouvre en janvier 2027.',
    film: 'Voir la visite de l’espace de travail ({s} s)',
    play: 'Lire la vidéo',
    inEnglish: 'Vidéo en anglais',
  },
  it: {
    label: 'Lo spazio di lavoro, in accesso anticipato',
    title: 'Quando lo stesso progetto torna ogni settimana',
    body: 'Il visualizzatore resta gratuito e senza account. Lo spazio di lavoro è per gli studi che controllano, condividono e consegnano lo stesso progetto, revisione dopo revisione. È in accesso anticipato e la fatturazione parte a gennaio 2027.',
    film: 'Guarda il tour dello spazio di lavoro ({s} s)',
    play: 'Guarda il video',
    inEnglish: 'Video in inglese',
  },
  pt: {
    label: 'O espaço de trabalho, em acesso antecipado',
    title: 'Quando o mesmo projeto volta todas as semanas',
    body: 'O visualizador continua grátis e sem conta. O espaço de trabalho é para gabinetes que verificam, partilham e entregam o mesmo projeto, revisão após revisão. Está em acesso antecipado e a faturação abre em janeiro de 2027.',
    film: 'Ver a visita ao espaço de trabalho ({s} s)',
    play: 'Ver o vídeo',
    inEnglish: 'Vídeo em inglês',
  },
  ja: {
    label: 'ワークスペース(アーリーアクセス)',
    title: '同じプロジェクトが毎週戻ってくるなら',
    body: 'ビューアーはこれまでどおり無料、アカウントも不要です。ワークスペースは、同じプロジェクトを改訂ごとにチェック、共有、納品する事務所のためのものです。現在アーリーアクセス中で、課金は2027年1月に始まります。',
    film: 'ワークスペースの紹介を見る({s} 秒)',
    play: '動画を再生',
    inEnglish: '英語の動画',
  },
  zh: {
    label: '工作区(抢先体验)',
    title: '同一个项目每周都要再来一遍时',
    body: '查看器依旧免费,无需账户。工作区面向需要一版又一版地检查、共享和交付同一项目的设计事务所。目前处于抢先体验阶段,2027 年 1 月开始收费。',
    film: '观看工作区导览({s} 秒)',
    play: '播放视频',
    inEnglish: '英文视频',
  },
  th: {
    label: 'พื้นที่ทำงาน ในช่วงทดลองใช้ก่อน',
    title: 'เมื่อโปรเจกต์เดิมกลับมาทุกสัปดาห์',
    body: 'ตัวดูยังฟรีและไม่ต้องมีบัญชี พื้นที่ทำงานมีไว้สำหรับสตูดิโอที่ตรวจ แชร์ และส่งมอบโปรเจกต์เดิมทีละรีวิชัน ตอนนี้อยู่ในช่วงทดลองใช้ก่อน และจะเริ่มเรียกเก็บเงินในเดือนมกราคม 2027',
    film: 'ดูทัวร์พื้นที่ทำงาน ({s} วินาที)',
    play: 'เล่นวิดีโอ',
    inEnglish: 'วิดีโอภาษาอังกฤษ',
  },
}

/** Film button text with its length filled in. */
export function filmLabel(l: HomeLang): string {
  const v = bigFilm(l), c = WORKSPACE_COPY[l], long = c.film.replace('{s}', String(Math.round(v?.duration ?? 0)))
  return v?.src.endsWith('/launch.mp4') ? long : `${c.play} ${long.slice(long.lastIndexOf('('))}` // the new ones are a story, not a tour
}

/** The button under the film: every clip on its own page. */
export function seeAll(l: HomeLang): { href: string; label: string } {
  return { href: videosPath(l), label: VIDEOS_COPY[l].seeAll }
}
