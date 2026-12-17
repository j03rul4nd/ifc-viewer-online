import { scrollPageTop } from '../lib/nav/scrollOnNavigate'
import React from 'react'
import { motion } from 'framer-motion'
import { getBlogPost, getBlogPostsByLang, listedPosts, isBlogLanguageReady, loadBlogLanguage, type BlogPost, type ContentBlock, type RichText } from '../lib/blog-posts'
import * as Icons from './Icons'
import { EBOOKS, PRIMARY_EBOOK, ebookById } from '../lib/ebook'
import SpotlightCard  from './reactbits/SpotlightCard'
import CountUp        from './reactbits/CountUp'
import ReadingProgress             from './blog/ReadingProgress'
import BimoMascot                  from './mascot/BimoMascot'
import TableOfContents, { extractHeadings, slugify } from './blog/TableOfContents'
import CodeBlock                   from './blog/CodeBlock'
import CopyForAI                   from './blog/CopyForAI'
import BimGlossary                 from './blog/BimGlossary'
import { embedCopy } from '../lib/blog-embed-copy'
import HealthScoreWidget, { HealthScoreRow } from './blog/HealthScoreWidget'
import EmbedViewer from './blog/EmbedViewer'
import EmbedConfigurator from './blog/EmbedConfigurator'
import SpatialMediaDemo from './blog/SpatialMediaDemo'
import ToolDemo from './blog/ToolDemo'
import FeatureDemo from './blog/FeatureDemo'
import FloodHazard from './blog/FloodHazard'
import FoldableCheck from './blog/FoldableCheck'
import SketchDemoBlock from './blog/SketchDemoBlock'
import SmartTable from './blog/SmartTable'
import BlogCta, { useBlogInterest } from './blog/BlogCta'
import { editorialCopy } from '../lib/blog-editorial-copy'
import { HERO_SIZES, heroSources, postHero, shotSrc } from '../lib/blog-hero'
import { localizedMediaSrc, localizedSrc } from '../lib/blog-image-lang'
import { validatorLabel, validatorPath } from '../lib/localized-landings'
import { serpWidth } from '../lib/serp-width'
import { QuoteShare, SectionLink, SelectionShare } from './blog/ShareKit'
import { StatRow } from './blog/EditorialBlocks'
import { AnnotatedImage } from './blog/ImageViewer'
import { Citation, PostPreviewLink, ReferenceList, ReferencesProvider } from './blog/References'
import { ContinueReading, RecsProvider, RelatedPoint, ToolCard, readHistory, type RecsNav } from './blog/Recommendations'
import { relatedPosts } from '../lib/blog-related'
import { freshness, inboundLinks, lastTouched, topicsFor, whatsNew, type Topic } from '../lib/blog-topics'
import { BLOG_TOOLS, toolCopy, toolHref, type BlogTool } from '../lib/blog-tools'
import { trackBlogFeedback, trackBlogFinderUsed, trackBlogPostOpened, trackBlogSearch, trackBlogToolClicked, trackBlogTopicOpened, type BlogSurface } from '../lib/analytics'
import './blog/editorial.css'
import { Explainer } from './blog/Explainer'
import { Bars, Callout, Decision, Steps, Takeaways, Term } from './blog/EditorialBlocks'
import { BimoChecklist, BimoFeedback, BimoQuiz, BimoTip } from './mascot/BimoBlocks'
import Bimo from './mascot/Bimo'
import {
  filterBlogPosts,
  getBlogHubCopy,
  type BlogHubCopy,
} from '../lib/blog-hub'
import { cardImage, finderGuides, FINDER_TOPIC, tileTerm } from '../lib/blog-landing'

// ─── Theme toggle button (shared by BlogList + PostView navs) ─────────────────

function ThemeToggleBtn({ theme, onToggle }: { theme: 'dark' | 'light'; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      className="w-[30px] h-[30px] flex items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)] hover:border-[var(--border-strong)] transition-all flex-shrink-0"
      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      title={theme === 'dark' ? 'Switch to professional light mode' : 'Switch to dark mode'}
    >
      {theme === 'dark' ? (
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4"/>
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>
        </svg>
      ) : (
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
        </svg>
      )}
    </button>
  )
}

// ─── Asset resolution ─────────────────────────────────────────────────────────

const BASE = import.meta.env.BASE_URL as string

function asset(name: string): string {
  const MAP: Record<string, string> = {
    'hero-building': `${BASE}Renderizado_3D_detallado_de_edificio_modular.png`,
    'og-image':      `${BASE}og-image.png`,
    'og-image-en':   `${BASE}og-image-en.png`,
  }
  if (MAP[name]) return MAP[name]
  if (name.includes('/') || /\.(?:avif|gif|jpe?g|png|svg|webp)$/i.test(name)) {
    return `${BASE}${name.replace(/^\//, '')}`
  }
  return `${BASE}blog/covers/${name}.png`
}

const BLOG_LIST_META: Record<string, { title: string; description: string }> = {
  en: {
    title: 'BIM & IFC Blog — Practical Guides for BIM Coordinators | IFC Viewer',
    description: 'Practical guides for BIM coordinators: fix IFC validation errors, improve IFC Health Scores, and deliver clean models to the CDE.',
  },
  es: {
    title: 'Blog BIM e IFC — Guías prácticas para coordinadores BIM | IFC Viewer',
    description: 'Guías prácticas para coordinadores BIM: corrige errores de validación IFC, mejora el Health Score y entrega modelos limpios al ECD.',
  },
  de: {
    title: 'BIM & IFC Blog — Praxisanleitungen für BIM-Koordinatoren | IFC Viewer',
    description: 'Praxisanleitungen für BIM-Koordinatoren: IFC-Validierungsfehler beheben, Health Scores verbessern und saubere Modelle ans CDE liefern.',
  },
  fr: {
    title: 'Blog BIM & IFC — Guides pratiques pour coordinateurs BIM | IFC Viewer',
    description: 'Guides pratiques pour coordinateurs BIM : corriger les erreurs IFC, améliorer le Health Score et livrer des modèles propres à la GED.',
  },
  pt: {
    title: 'Blog de BIM e IFC — Guias práticos para coordenadores BIM | IFC Viewer',
    description: 'Guias práticos para coordenadores BIM: como corrigir erros de validação IFC, melhorar o Health Score e entregar modelos limpos ao CDE.',
  },
  it: {
    title: 'Blog BIM e IFC — Guide pratiche per BIM coordinator | IFC Viewer',
    description: 'Guide pratiche per BIM coordinator: come correggere gli errori di validazione IFC, migliorare l’Health Score e consegnare modelli puliti al CDE.',
  },
  ca: {
    title: 'Blog BIM i IFC — Guies pràctiques per a coordinadors BIM | IFC Viewer',
    description: 'Guies pràctiques per a coordinadors BIM: com corregir errors de validació IFC, millorar l’Health Score i lliurar models nets al CDE.',
  },
  zh: {
    title: 'BIM 与 IFC 博客——BIM 协调员实用指南 | IFC Viewer',
    description: '面向 BIM 协调员的实用指南：修复 IFC 验证错误、提高 Health Score，并向 CDE 交付干净的模型。',
  },
  ja: {
    title: 'BIM・IFCブログ｜BIMコーディネーターの実践ガイド',
    description: 'BIMコーディネーター向けの実践ガイド。IFCの検証エラーの直し方、Health Scoreの改善、CDEへのクリーンなモデル納品を解説します。',
  },
  th: {
    title: 'บล็อก BIM และ IFC — คู่มือสำหรับผู้ประสานงาน BIM | IFC Viewer',
    description: 'คู่มือเชิงปฏิบัติสำหรับผู้ประสานงาน BIM: แก้ข้อผิดพลาดจากการตรวจสอบ IFC ปรับปรุง Health Score และส่งมอบโมเดลที่เรียบร้อยเข้าสู่ CDE',
  },
}

function patchDocumentMeta(selector: string, value: string): string {
  const element = document.querySelector<HTMLMetaElement>(selector)
  const previous = element?.content ?? ''
  if (element) element.content = value
  return previous
}

// ─── Design helpers ───────────────────────────────────────────────────────────

function formatDate(iso: string, lang = 'en'): string {
  return new Date(iso).toLocaleDateString(lang === 'en' ? 'en-US' : lang, {
    year: 'numeric', month: 'long', day: 'numeric',
  })
}

/** Category pill colours live in editorial.css (`.cat-pill[data-cat]`), with
 *  darker light-mode variants — the dark-mode tints fail contrast on white. */
function catColor(slug: string): string {
  return `cat-pill cat-${slug}`
}

// ─── Inline rich text (internal/external links inside paragraphs) ──────────────

/** Build a crawlable href for an internal blog post, respecting base path + language prefix. */
function postHref(slug: string, lang: string): string {
  const prefix = lang === 'en' ? '' : `${lang}/`
  return `${BASE}${prefix}blog/${slug}/`
}

const INLINE_LINK_CLASS =
  'text-[var(--accent-2)] underline decoration-[rgba(85,202,195,0.4)] underline-offset-2 ' +
  'hover:decoration-[var(--accent-2)] transition-colors'

function RenderInline({ text, lang, onNavigateToPost }: {
  text: RichText
  lang: string
  onNavigateToPost: (slug: string) => void
}) {
  if (typeof text === 'string') return <>{text}</>
  return (
    <>
      {text.map((seg, i) => {
        if (typeof seg === 'string') return <React.Fragment key={i}>{seg}</React.Fragment>
        if ('def' in seg) return <Term key={i} text={seg.text} def={seg.def} lang={lang} />
        if ('cite' in seg) return <Citation key={i} id={seg.cite} text={seg.text} />
        if ('to' in seg) {
          // Internal post link — real href for crawlers/middle-click, SPA nav on
          // click, and a preview of the target post on hover/focus.
          return (
            <PostPreviewLink
              key={i}
              slug={seg.to}
              lang={lang}
              href={postHref(seg.to, lang)}
              onNavigate={() => onNavigateToPost(seg.to)}
              className={INLINE_LINK_CLASS}
            >
              {seg.text}
            </PostPreviewLink>
          )
        }
        return (
          <a key={i} href={seg.href} target="_blank" rel="noopener noreferrer" className={INLINE_LINK_CLASS}>
            {seg.text}
          </a>
        )
      })}
    </>
  )
}

// ─── Block renderer ───────────────────────────────────────────────────────────

function RenderBlock({ block, lang, onNavigateToPost, onNavigateToLanding }: {
  block: ContentBlock
  lang: string
  onNavigateToPost: (slug: string) => void
  onNavigateToLanding: () => void
}) {
  switch (block.type) {

    case 'p':
      return (
        <p className="text-[15.5px] leading-[1.82] text-[var(--text-dim)] mb-5">
          <RenderInline text={block.text} lang={lang} onNavigateToPost={onNavigateToPost} />
        </p>
      )

    case 'h2':
      return (
        <h2
          id={slugify(block.text)}
          className="scroll-mt-20 text-[19px] sm:text-[22px] font-semibold tracking-[-0.025em] text-[var(--text)] mt-8 sm:mt-12 mb-4 pb-3 border-b border-[var(--border)]"
        >
          {block.text}
          <SectionLink id={slugify(block.text)} heading={block.text} lang={lang} />
        </h2>
      )

    case 'h3':
      return (
        <h3
          id={slugify(block.text)}
          className="scroll-mt-20 text-[15px] sm:text-[16.5px] font-semibold tracking-tight text-[var(--text)] mt-6 sm:mt-8 mb-2.5"
        >
          {block.text}
          <SectionLink id={slugify(block.text)} heading={block.text} lang={lang} />
        </h3>
      )

    case 'ul':
      return (
        <ul className="mb-6 space-y-3 pl-0 list-none">
          {block.items.map((item, i) => (
            <li key={i} className="flex gap-3 text-[15px] leading-[1.72] text-[var(--text-dim)]">
              <span className="mt-[7px] w-1.5 h-1.5 rounded-full bg-[var(--accent)] opacity-70 shrink-0" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      )

    case 'ol':
      return (
        <ol className="mb-6 space-y-3 pl-0 list-none">
          {block.items.map((item, i) => (
            <li key={i} className="flex gap-3 text-[15px] leading-[1.72] text-[var(--text-dim)]">
              <span className="shrink-0 w-[22px] h-[22px] mt-[0px] rounded-full bg-[rgba(10,132,129,0.15)] text-[var(--accent-2)] text-[11px] font-bold font-mono flex items-center justify-center">
                {i + 1}
              </span>
              <span className="pt-[2px]">{item}</span>
            </li>
          ))}
        </ol>
      )

    case 'code':
      return <CodeBlock code={block.text} lang={block.lang} articleLang={lang} />

    case 'callout':
      return (
        <Callout variant={block.variant} title={block.title} lang={lang}>
          <RenderInline text={block.text} lang={lang} onNavigateToPost={onNavigateToPost} />
        </Callout>
      )

    case 'bimo-tip':
      return (
        <BimoTip title={block.title} emotion={block.emotion} lang={lang}>
          <RenderInline text={block.text} lang={lang} onNavigateToPost={onNavigateToPost} />
        </BimoTip>
      )

    case 'bimo-quiz':
      return (
        <BimoQuiz
          title={block.title}
          lang={lang}
          questions={block.questions.map((q) => ({
            q: q.q, options: q.options, answer: q.answer,
            why: q.why && <RenderInline text={q.why} lang={lang} onNavigateToPost={onNavigateToPost} />,
          }))}
        />
      )

    case 'bimo-checklist':
      return (
        <BimoChecklist
          id={block.id}
          title={block.title}
          lang={lang}
          items={block.items.map((it) => ({
            label: <RenderInline text={it.label} lang={lang} onNavigateToPost={onNavigateToPost} />,
            hint: it.hint && <RenderInline text={it.hint} lang={lang} onNavigateToPost={onNavigateToPost} />,
          }))}
        />
      )

    case 'takeaways':
      return (
        <Takeaways
          title={block.title}
          lang={lang}
          items={block.items.map((item, i) => <RenderInline key={i} text={item} lang={lang} onNavigateToPost={onNavigateToPost} />)}
        />
      )

    case 'steps':
      return (
        <Steps
          lang={lang}
          items={block.items.map((step) => ({
            title: step.title,
            detailLabel: step.detailLabel,
            body: step.body && <RenderInline text={step.body} lang={lang} onNavigateToPost={onNavigateToPost} />,
            detail: step.detail && <RenderInline text={step.detail} lang={lang} onNavigateToPost={onNavigateToPost} />,
          }))}
        />
      )

    case 'decision':
      return (
        <Decision
          question={block.question}
          lang={lang}
          options={block.options.map((opt) => ({
            label: opt.label,
            verdict: opt.verdict,
            body: <RenderInline text={opt.body} lang={lang} onNavigateToPost={onNavigateToPost} />,
            link: opt.to && (
              <RenderInline
                text={[{ text: `${opt.linkText ?? editorialCopy(lang).readGuide} →`, to: opt.to }]}
                lang={lang}
                onNavigateToPost={onNavigateToPost}
              />
            ),
          }))}
        />
      )

    case 'related':
      return <RelatedPoint to={block.to} section={block.section} why={block.why} />

    case 'tool':
      return <ToolCard id={block.id} why={block.why} />

    case 'bars':
      return <Bars title={block.title} unit={block.unit} max={block.max} caption={block.caption} items={block.items} lang={lang} />

    case 'explainer':
      return <Explainer scene={block.scene} lang={lang} />

    case 'feature-demo':
      return <FeatureDemo step={block.step} free={block.free} role={block.role} talk={block.talk} lang={lang} />

    case 'sketch-demo':
      return <SketchDemoBlock {...block} lang={lang} />

    case 'foldable-check':
      return <FoldableCheck title={block.title} caption={block.caption} labels={block.labels} lang={lang} />

    case 'flood-hazard':
      return <FloodHazard title={block.title} caption={block.caption} depth={block.depth} velocity={block.velocity} labels={block.labels} lang={lang} />

    case 'image': {
      const src = asset(localizedSrc(block.src, block.localized, lang))
      const srcSet = block.srcSet?.map((item) => `${asset(localizedSrc(item.src, block.localized, lang))} ${item.width}w`).join(', ')
      const ui = editorialCopy(lang)
      return (
        <AnnotatedImage
          annotations={block.annotations}
          copy={{ enlarge: ui.enlarge, close: ui.close, zoomIn: ui.zoomIn, zoomOut: ui.zoomOut, reset: ui.resetZoom, hint: ui.zoomHint }}
          image={
            <img
              src={src}
              srcSet={srcSet}
              sizes={block.sizes ?? '(max-width: 760px) 100vw, 720px'}
              alt={block.alt}
              width={block.width}
              height={block.height}
              className="w-full block"
              loading="lazy"
              decoding="async"
            />
          }
          caption={(block.caption || block.credit) && (
            <>
              {block.caption}
              {block.credit && <span>{block.caption ? ' · ' : ''}{block.credit}</span>}
              {block.license && (
                <span> · <a href={block.license} target="_blank" rel="license noopener noreferrer" className="hover:underline">
                  {block.license.includes('creativecommons.org/licenses/by/4.0') ? 'CC BY 4.0' : 'Image licence'}
                </a></span>
              )}
            </>
          )}
        />
      )
    }

    case 'spatial-demo':
      return <SpatialMediaDemo {...block} poster={shotSrc(block.poster, lang)} lang={lang} />

    case 'tool-demo':
      return <ToolDemo {...block} poster={shotSrc(block.poster, lang)} />

    case 'video':
      return (
        <figure className="my-9">
          <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-black">
            {!block.src ? (
              // Still being recorded: the poster alone, never an empty player.
              <img
                src={asset(block.poster)}
                alt={`${block.title}. ${block.description}`}
                width={block.width ?? 960}
                height={block.height ?? 540}
                loading="lazy"
                decoding="async"
                className="block aspect-video w-full bg-black object-cover"
              />
            ) : (
            <video
              src={asset(localizedMediaSrc(block.src, block.localized, lang))}
              poster={asset(localizedMediaSrc(block.poster, block.localized, lang))}
              width={block.width ?? 960}
              height={block.height ?? 540}
              controls
              muted
              loop
              playsInline
              preload={block.preload ?? 'metadata'}
              aria-label={`${block.title}. ${block.description}`}
              className="block aspect-video w-full bg-black"
            >
              <a href={asset(block.src)}>Download {block.title}</a>
            </video>
            )}
          </div>
          <figcaption className="mt-2.5 text-center text-[12px] text-[var(--text-faint)]">
            {block.caption ?? block.description}
          </figcaption>
        </figure>
      )

    case 'stat-row':
      return (
        <StatRow
          stats={block.stats}
          renderCount={(s, reduced) => (
            <CountUp
              to={s.value}
              prefix={s.prefix}
              suffix={s.suffix}
              from={reduced ? s.value : 0}
              stiffness={70}
              damping={20}
              numberClassName={`${block.stats.length === 3 ? 'text-[22px]' : 'text-[26px]'} sm:text-[32px] font-semibold tracking-tight text-[var(--text)] tabular-nums`}
              labelClassName="text-[11px] sm:text-[11.5px] text-[var(--text-faint)] mt-1 leading-tight"
              label={s.label}
              className="flex flex-col items-center"
            />
          )}
        />
      )

    case 'feature-grid':
      return (
        <div className="my-8 grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
          {block.items.map((item, i) => (
            <SpotlightCard
              key={i}
              className="p-4 sm:p-5 rounded-xl border border-[var(--border)] bg-[var(--surface)] h-full"
              spotlightColor="rgba(10,132,129,0.13)"
            >
              {/* Phone: icon beside the text — half the height of a stacked card. */}
              <div className="flex gap-3.5 sm:block">
                <div className="text-[20px] sm:text-[22px] sm:mb-3 leading-none shrink-0 mt-0.5 sm:mt-0" aria-hidden="true">{item.icon}</div>
                <div className="min-w-0">
                  <h3 className="text-[14.5px] font-semibold tracking-tight text-[var(--text)] mb-1">
                    {item.title}
                  </h3>
                  <p className="text-[14px] sm:text-[13.5px] text-[var(--text-dim)] leading-[1.65]">
                    {item.body}
                  </p>
                </div>
              </div>
            </SpotlightCard>
          ))}
        </div>
      )

    case 'comparison':
      return (
        <div className="my-8 grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
          {[block.left, block.right].map((side, si) => {
            const accent = side.color === 'accent'
            return (
              <section
                key={si}
                aria-label={side.label}
                className={`p-4 sm:p-5 rounded-xl border ${
                  accent
                    ? 'border-[rgba(10,132,129,0.4)] bg-[rgba(10,132,129,0.05)]'
                    : 'border-[var(--border)] bg-[var(--surface)]'
                }`}
              >
                <h3 className={`text-[11px] font-mono font-bold uppercase tracking-[0.12em] mb-3.5 ${
                  accent ? 'text-[var(--accent-2)]' : 'text-[var(--text-faint)]'
                }`}>
                  {side.label}
                </h3>
                <ul className="space-y-2.5" role="list">
                  {side.items.map((item, i) => (
                    <li key={i} className="flex gap-2.5 text-[14px] sm:text-[13.5px] leading-[1.6] text-[var(--text-dim)]">
                      <span aria-hidden="true" className={`shrink-0 mt-[3px] ${accent ? 'text-[var(--accent-2)]' : 'text-[var(--text-faint)]'}`}>
                        {accent ? <Icons.Check size={14} strokeWidth={2} /> : <span className="block mt-[4px] mx-[4px] h-1.5 w-1.5 rounded-full border border-current" />}
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      )

    case 'health-score':
      return (
        <HealthScoreRow items={block.items} lang={lang} />
      )

    case 'pull-quote':
      return (
        <blockquote className="my-8 pl-5 border-l-[3px] border-[var(--accent)]">
          <p className="text-[17px] sm:text-[19px] font-medium leading-[1.6] text-[var(--text)] tracking-[-0.01em] italic">
            "{block.text}"
          </p>
          {block.cite && (
            <cite className="block mt-2 text-[13px] text-[var(--text-faint)] not-italic">
              — {block.cite}
            </cite>
          )}
          <QuoteShare quote={block.text} pageUrl={typeof location !== 'undefined' ? location.href : ''} title={typeof document !== 'undefined' ? document.title : ''} lang={lang} />
        </blockquote>
      )

    case 'ebook-cta': {
      const book = (block.book ? ebookById(block.book) : undefined) ?? PRIMARY_EBOOK
      return (
        <aside className="my-9 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] overflow-hidden">
          <div className="flex flex-col sm:flex-row gap-5 p-5 sm:p-6">
            <img
              src={`/${book.coverFile}`}
              alt={`Cover of ${book.title}`}
              width={794}
              height={1123}
              loading="lazy"
              className="w-[92px] sm:w-[104px] h-auto shrink-0 self-start rounded-md"
              style={{ boxShadow: '0 12px 26px -12px rgba(0,0,0,.7), 0 0 0 1px rgba(255,255,255,.06)' }}
            />
            <div className="min-w-0">
              <p className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-[var(--accent-2)]">
                Free PDF · normally {book.retail}
              </p>
              <p className="mt-1.5 text-[16px] font-semibold tracking-tight text-[var(--text)]">
                {block.headline ?? book.title}
              </p>
              <p className="mt-2 text-[14px] leading-[1.7] text-[var(--text-dim)]">
                {block.body ?? `${book.pages} pages. ${book.blurb}`}
              </p>
              <a
                href={`/ebook/${book.route ? `${book.route}/` : ''}`}
                className="mt-4 flex w-full sm:inline-flex sm:w-auto min-h-[44px] items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-[14px] sm:text-[13.5px] font-semibold text-white transition-opacity hover:opacity-90"
                style={{ background: 'var(--accent)' }}
              >
                {block.cta ?? 'Get the free handbook'}
                <Icons.ArrowRight size={14} aria-hidden="true" />
              </a>
            </div>
          </div>
        </aside>
      )
    }

    case 'table':
      return (
        <SmartTable
          headers={block.headers}
          rows={block.rows}
          caption={block.caption}
          rowHeaders={block.rowHeaders ?? true}
          layout={block.layout}
          lang={lang}
        />
      )

    case 'ifc-demo':
      return (
        <div className="my-7 sm:my-10">
          {/* Schema + size badges above the viewer */}
          <div className="flex items-center gap-2 mb-2.5">
            <span className="text-[9.5px] font-mono font-bold tracking-[0.12em] text-[var(--accent-2)]">
              DEMO MODEL
            </span>
            <span className="px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border)] text-[9.5px] font-mono text-[var(--text-dim)]">
              {block.schema}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border)] text-[9.5px] font-mono text-[var(--text-dim)]">
              {block.size}
            </span>
          </div>

          {/* Live interactive 3D viewer */}
          <EmbedViewer
            modelId={block.modelId}
            title={block.title}
            description={block.description}
            showProperties={block.showProperties ?? true}
            allowFullscreen={block.allowFullscreen ?? true}
            height={block.height}
            variant={block.variant ?? 'inline'}
            lang={lang}
          />

          {/* Footer note — accurate: the sample model IS fetched (GitHub), nothing goes up */}
          <p className="mt-2 text-[10.5px] text-[var(--text-faint)] text-center">
            {embedCopy(lang).sampleNote}
          </p>
        </div>
      )

    case 'embed-configurator':
      return (
        <EmbedConfigurator
          title={block.title}
          description={block.description}
          defaultModelUrl={block.defaultModelUrl}
          defaultFileName={block.defaultFileName}
          defaultHeight={block.defaultHeight}
          lang={lang}
        />
      )

    default:
      return null
  }
}

// ─── Post card (grid) ─────────────────────────────────────────────────────────

/** The post's picture: a real capture when it has one, else its topic tile. */
function PostThumb({ post, sizes, eager = false, className = '' }: {
  post: BlogPost
  sizes: string
  eager?: boolean
  className?: string
}) {
  const image = React.useMemo(() => cardImage(post), [post])
  const [failed, setFailed] = React.useState(false)
  if (!image || failed) {
    const term = tileTerm(post)
    const TopicIcon = TOPIC_ICONS[post.categorySlug] ?? Icons.FileIfc
    return (
      <span className={`ed-tile ${catColor(post.categorySlug)} ${className}`} aria-hidden="true">
        {term ? <span className="ed-tile-term">{term}</span> : <TopicIcon size={34} strokeWidth={1.4} />}
      </span>
    )
  }
  return (
    <span className={`ed-thumb ${className}`}>
      <img
        src={asset(image.src)}
        srcSet={image.srcSet?.map((s) => `${asset(s.src)} ${s.width}w`).join(', ')}
        sizes={image.srcSet ? sizes : undefined}
        alt=""
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        onError={() => setFailed(true)}
      />
    </span>
  )
}

const TOPIC_ICONS: Record<string, typeof Icons.Check> = {
  validation: Icons.Shield,
  'export-fixes': Icons.Reset,
  tools: Icons.GitCompare,
  delivery: Icons.Folder,
  privacy: Icons.Lock,
  'digital-twins': Icons.Globe,
}

/** One quiet line under a title: new or read, how long, and when. */
function PostMeta({ post, read, copy, lang, topic = false }: {
  post: BlogPost
  read: Set<string>
  copy: BlogHubCopy
  lang: string
  topic?: boolean
}) {
  const touched = lastTouched(post)
  const isRead = read.has(post.slug)
  const fresh = freshness(post, TODAY)
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-[var(--text-faint)]">
      {isRead
        ? <span className="inline-flex items-center gap-1 font-semibold text-[var(--ok)]"><Icons.Check size={12} strokeWidth={2.4} aria-hidden="true" />{copy.readBadge}</span>
        : fresh && <span className="font-semibold text-[var(--accent-2)]">{fresh === 'new' ? copy.newBadge : copy.updatedBadge}</span>}
      {topic && <span className="text-[var(--text-dim)]">{post.category}</span>}
      <span>{post.readTimeMin} min</span>
      <time dateTime={touched} className={topic ? '' : 'hidden sm:inline'}>{formatDate(touched, lang)}</time>
    </span>
  )
}

interface PostItemProps {
  post: BlogPost
  from: BlogSurface
  position: number
  read: Set<string>
  copy: BlogHubCopy
  lang: string
  onNavigate: (slug: string) => void
}

/** Picture, title, one line of facts. The title says what the excerpt would. */
function PostCard({ post, from, position, read, copy, lang, onNavigate }: PostItemProps) {
  return (
    <PostLink post={post} from={from} position={position} onNavigate={onNavigate} className="ed-card ed-focus group">
      <PostThumb post={post} sizes="(min-width: 1024px) 350px, (min-width: 640px) 45vw, 112px" className="ed-card-thumb" />
      <span className="block min-w-0">
        <span role="heading" aria-level={3} className="block text-[16px] sm:text-[17px] font-semibold leading-[1.35] tracking-[-0.012em] text-[var(--text)] line-clamp-3 group-hover:text-[var(--accent-2)]">
          {post.title}
        </span>
        <span className="mt-1.5 block"><PostMeta post={post} read={read} copy={copy} lang={lang} /></span>
      </span>
    </PostLink>
  )
}

/** The one large story on a page: the latest on the index, the pillar on a hub. */
function LeadCard({ post, from, read, copy, lang, onNavigate, wide = false }: Omit<PostItemProps, 'position'> & { wide?: boolean }) {
  return (
    <PostLink
      post={post}
      from={from}
      position={0}
      onNavigate={onNavigate}
      className={`ed-focus group block ${wide ? 'lg:grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-center lg:gap-9' : ''}`}
    >
      <PostThumb post={post} eager sizes="(min-width: 1024px) 640px, 100vw" className="aspect-[16/9] w-full rounded-2xl" />
      <span className={`block mt-4 ${wide ? 'lg:mt-0' : ''}`}>
        <span role="heading" aria-level={3} className="block max-w-[26em] text-[22px] sm:text-[27px] font-semibold leading-[1.2] tracking-[-0.025em] text-[var(--text)] text-balance group-hover:text-[var(--accent-2)]">
          {post.title}
        </span>
        {wide && <span className="mt-3 hidden lg:block text-[15.5px] leading-[1.6] text-[var(--text-dim)] line-clamp-3">{post.excerpt}</span>}
        <span className="mt-2.5 block"><PostMeta post={post} read={read} copy={copy} lang={lang} topic /></span>
      </span>
    </PostLink>
  )
}

// ─── Blog list ────────────────────────────────────────────────────────────────

/** Free-handbook shelf on the blog index — real links, so it also feeds /ebook. */
function EbookBanner() {
  return (
    <div className="mt-4 sm:mt-5 grid gap-3 sm:gap-4 sm:grid-cols-2">
      {EBOOKS.filter((book) => !book.paid).map((book) => (
        <a
          key={book.id}
          href={`/ebook/${book.route ? `${book.route}/` : ''}`}
          className="flex items-start gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-4 sm:p-5 transition-colors hover:border-[var(--accent)]"
        >
          <img
            src={`/${book.coverFile}`}
            alt={`Cover of ${book.title}`}
            width={794}
            height={1123}
            loading="lazy"
            className="w-[58px] sm:w-[64px] h-auto shrink-0 rounded-md"
            style={{ boxShadow: '0 10px 22px -12px rgba(0,0,0,.7), 0 0 0 1px rgba(255,255,255,.06)' }}
          />
          <div className="min-w-0 flex-1">
            <p className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-[var(--accent-2)]">
              Free PDF · {book.pages} pages
            </p>
            <p className="mt-1 text-[15px] sm:text-[16px] font-semibold tracking-tight text-[var(--text)]">
              {book.title}
            </p>
            <span className="mt-2.5 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--accent-2)]">
              Get it free
              <Icons.ArrowRight size={12} aria-hidden="true" />
            </span>
          </div>
        </a>
      ))}
    </div>
  )
}

function BlogFaqSection({ title, description, faqs }: {
  title: string
  description: string
  faqs: Array<{ q: string; a: string }>
}) {
  const [open, setOpen] = React.useState<number | null>(null)
  return (
    <section className="border-t border-[var(--border)] bg-[var(--surface)]" aria-labelledby="blog-faq-title">
      <div className="max-w-[920px] mx-auto px-4 sm:px-7 py-12 sm:py-16">
        <div className="max-w-[620px]">
          <h2 id="blog-faq-title" className="mt-2 text-[24px] sm:text-[32px] font-semibold tracking-[-0.03em] text-[var(--text)]">{title}</h2>
          <p className="mt-3 text-[14px] sm:text-[15px] leading-[1.7] text-[var(--text-dim)]">{description}</p>
        </div>
        <div className="mt-7 divide-y divide-[var(--border)] border-y border-[var(--border)]">
          {faqs.map((faq, index) => {
            const expanded = open === index
            const panelId = `blog-faq-panel-${index}`
            return (
              <div key={faq.q}>
                <button
                  type="button"
                  onClick={() => setOpen(expanded ? null : index)}
                  aria-expanded={expanded}
                  aria-controls={panelId}
                  className="w-full min-h-14 py-4 flex items-center justify-between gap-5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)]"
                >
                  <span className="text-[14px] sm:text-[15px] font-medium leading-[1.45] text-[var(--text)]">{faq.q}</span>
                  <Icons.Chevron size={15} className={`shrink-0 text-[var(--text-faint)] transition-transform duration-200 ${expanded ? '-rotate-90' : 'rotate-90'}`} aria-hidden="true" />
                </button>
                {expanded && (
                  <div id={panelId} role="region" className="pb-5 pr-10 text-[13.5px] sm:text-[14px] leading-[1.75] text-[var(--text-dim)]">
                    {faq.a}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

// ─── Landing building blocks ──────────────────────────────────────────────────

const TODAY = new Date()

function hasDemo(post: BlogPost): boolean {
  return post.content.some((b) => b.type === 'spatial-demo' || b.type === 'tool-demo' || b.type === 'ifc-demo' || b.type === 'embed-configurator' || b.type === 'foldable-check' || b.type === 'sketch-demo')
}

/** SPA link to a post, with the surface it was opened from for analytics. */
function PostLink({ post, from, position, onNavigate, className, children }: {
  post: BlogPost
  from: BlogSurface
  position?: number
  onNavigate: (slug: string) => void
  className?: string
  children: React.ReactNode
}) {
  const lang = post.lang ?? 'en'
  return (
    <a
      href={postHref(post.slug, lang)}
      onClick={(event) => {
        trackBlogPostOpened({ from, lang, position })
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
        event.preventDefault()
        onNavigate(post.slug)
      }}
      className={className}
    >
      {children}
    </a>
  )
}

/** Small picture + title: for short lists the reader scans in one look. */
function PostRow({ post, from, position, copy, read, onNavigate, lang }: PostItemProps) {
  return (
    <li>
      <PostLink post={post} from={from} position={position} onNavigate={onNavigate} className="ed-row ed-focus group">
        <PostThumb post={post} sizes="112px" className="ed-row-thumb" />
        <span className="block min-w-0">
          <span className="block text-[15.5px] sm:text-[16px] font-semibold leading-[1.35] tracking-[-0.01em] text-[var(--text)] line-clamp-3 sm:line-clamp-2 group-hover:text-[var(--accent-2)]">
            {post.title}
          </span>
          <span className="mt-1 block"><PostMeta post={post} read={read} copy={copy} lang={lang} /></span>
        </span>
      </PostLink>
    </li>
  )
}

const JOURNEY_ICONS: Record<string, typeof Icons.Check> = {
  start: Icons.FileIfc,
  validate: Icons.Shield,
  repair: Icons.Reset,
  deliver: Icons.Folder,
  choose: Icons.GitCompare,
  spatial: Icons.Globe,
}

/**
 * For the reader who has a problem but not the words to search for it: pick
 * the job, get three answers in place. No navigation and no scroll until they
 * have seen something worth opening.
 */
function Finder({ posts, topics, lang, copy, read, onOpenTopic, onNavigate }: {
  posts: BlogPost[]
  topics: Topic[]
  lang: string
  copy: BlogHubCopy
  read: Set<string>
  onOpenTopic: (slug: string, from: BlogSurface) => void
  onNavigate: (slug: string) => void
}) {
  const [activeId, setActiveId] = React.useState(copy.journeys[0].id)
  const tabsRef = React.useRef<HTMLDivElement>(null)
  const active = copy.journeys.find((j) => j.id === activeId) ?? copy.journeys[0]
  const guides = React.useMemo(() => finderGuides(posts, active), [posts, active])
  const topic = topics.find((t) => t.slug === FINDER_TOPIC[active.id])

  const pick = (id: string) => {
    if (id === active.id) return
    setActiveId(id)
    trackBlogFinderUsed({ journey: id, lang })
  }
  const onKeyDown = (event: React.KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key]
    if (!step) return
    event.preventDefault()
    const n = copy.journeys.length
    const next = copy.journeys[(copy.journeys.indexOf(active) + step + n) % n]
    pick(next.id)
    tabsRef.current?.querySelector<HTMLElement>(`#finder-tab-${next.id}`)?.focus()
  }

  return (
    <section className="ed-finder mt-12 sm:mt-16" aria-labelledby="blog-finder-title">
      <SectionHeading id="blog-finder-title" title={copy.finderTitle} />
      <div className="mt-5 grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-10">
        <div ref={tabsRef} role="tablist" aria-labelledby="blog-finder-title" onKeyDown={onKeyDown} className="ed-finder-tabs">
          {copy.journeys.map((journey) => {
            const JourneyIcon = JOURNEY_ICONS[journey.id] ?? Icons.FileIfc
            const selected = journey.id === active.id
            return (
              <button
                key={journey.id}
                id={`finder-tab-${journey.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls="finder-panel"
                tabIndex={selected ? 0 : -1}
                onClick={() => pick(journey.id)}
                className="ed-finder-tab ed-focus"
              >
                <JourneyIcon size={18} aria-hidden="true" className="shrink-0" />
                {journey.title}
              </button>
            )
          })}
        </div>
        <div id="finder-panel" role="tabpanel" aria-labelledby={`finder-tab-${active.id}`}>
          <ul key={active.id} className="ed-fade-in space-y-1" role="list">
            {guides.map((post, i) => (
              <PostRow key={post.slug} post={post} from="finder" position={i} copy={copy} read={read} lang={lang} onNavigate={onNavigate} />
            ))}
          </ul>
          {topic && <TopicLink topic={topic} lang={lang} copy={copy} from="finder" onOpenTopic={onOpenTopic} />}
        </div>
      </div>
    </section>
  )
}

/** "Explore topic: Validation" — the way on to a topic's own page. */
function TopicLink({ topic, lang, copy, from, onOpenTopic }: {
  topic: Topic
  lang: string
  copy: BlogHubCopy
  from: BlogSurface
  onOpenTopic: (slug: string, from: BlogSurface) => void
}) {
  return (
    <a
      href={topicHref(topic.slug, lang)}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
        e.preventDefault()
        onOpenTopic(topic.slug, from)
      }}
      className="ed-focus mt-2 inline-flex min-h-11 items-center gap-1.5 text-[14.5px] font-semibold text-[var(--accent-2)] hover:underline underline-offset-4"
    >
      {copy.exploreTopic}: {topic.label}
      <Icons.ArrowRight size={14} aria-hidden="true" />
    </a>
  )
}

function SectionHeading({ id, title, description, action }: { id: string; title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-[640px]">
        <h2 id={id} className="text-[21px] sm:text-[26px] font-semibold tracking-[-0.025em] text-[var(--text)]">{title}</h2>
        {description && <p className="mt-1.5 text-[14px] leading-[1.65] text-[var(--text-dim)]">{description}</p>}
      </div>
      {action}
    </div>
  )
}

function topicHref(slug: string, lang: string): string {
  const prefix = lang === 'en' ? '' : `${lang}/`
  return `${BASE}${prefix}blog/topic/${slug}/`
}

function blogHomeHref(lang: string): string {
  return `${BASE}${lang === 'en' ? '' : `${lang}/`}blog/`
}

function ToolLinks({ tools, lang, from }: { tools: BlogTool[]; lang: string; from: BlogSurface }) {
  return (
    <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3" role="list">
      {tools.map((tool) => {
        const t = toolCopy(tool, lang)
        return (
          <li key={tool.id}>
            <a
              href={toolHref(tool, lang)}
              onClick={() => trackBlogToolClicked({ tool: tool.id, from, lang })}
              className="group flex h-full flex-col rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[color-mix(in_srgb,var(--accent)_50%,var(--border))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <span className="text-[14.5px] font-semibold tracking-tight text-[var(--text)]">{t.name}</span>
              <span className="mt-1 flex-1 text-[13px] leading-[1.6] text-[var(--text-dim)]">{t.blurb}</span>
              <span className="mt-2.5 inline-flex items-center gap-1 text-[13px] font-medium text-[var(--accent-2)]">
                {t.action}<Icons.ArrowRight size={12} aria-hidden="true" className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </a>
          </li>
        )
      })}
    </ul>
  )
}

// ─── Blog list ────────────────────────────────────────────────────────────────
//
// In the order a reader needs it (see docs/BLOG_LANDING.md):
//
//   1. masthead: what this is and the search, kept short so that…
//   2. …the latest articles are on the first screen
//   3. finder: pick the problem, get three answers in place
//   4. picked for you: only for a returning reader (read history)
//   5. see it working: real captures, for whoever is just looking
//   6. the library: by topic, nine at a time
//
// While a search is active only its results show, right under the box.

/** Cards per step: rows stay full in one, two and three columns. */
const PAGE_SIZE = 12
/** One lead story and four rows beside it. */
const LATEST = 5

const TOPIC_PATH_RE = /\/blog\/topic\/([^/]+)\/?$/

function topicFromPath(): string {
  if (typeof window === 'undefined') return ''
  return TOPIC_PATH_RE.exec(window.location.pathname)?.[1] ?? ''
}

function BlogList({ lang = 'en', onNavigateToPost, onNavigateToLanding, landingTheme, onToggleLandingTheme }: {
  lang?: string
  onNavigateToPost: (slug: string) => void
  onNavigateToLanding: () => void
  landingTheme: 'dark' | 'light'
  onToggleLandingTheme: () => void
}) {
  const posts    = React.useMemo(() => listedPosts(getBlogPostsByLang(lang)), [lang])
  const copy     = React.useMemo(() => getBlogHubCopy(lang), [lang])
  const chrome   = editorialCopy(lang).post
  const topics   = React.useMemo(() => topicsFor(posts, lang), [posts, lang])
  const inbound  = React.useMemo(() => inboundLinks(posts), [posts])
  const [topicSlug, setTopicSlug] = React.useState(topicFromPath)
  const topic = topics.find((t) => t.slug === topicSlug)
  const [read, setRead] = React.useState<Set<string>>(() => new Set())
  const [query, setQuery] = React.useState('')
  const deferredQuery = React.useDeferredValue(query)
  const [category, setCategory] = React.useState('all')
  const [shown, setShown] = React.useState(PAGE_SIZE)
  const searchRef = React.useRef<HTMLInputElement>(null)
  const gridRef = React.useRef<HTMLDivElement>(null)

  // Read history is per-browser and only known after mount.
  React.useEffect(() => { setRead(readHistory()) }, [])

  // Topic hubs are real URLs: follow back/forward between them and the index.
  React.useEffect(() => {
    const onPop = () => setTopicSlug(topicFromPath())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const openTopic = React.useCallback((slug: string, from: BlogSurface | 'breadcrumb') => {
    history.pushState(null, '', slug ? topicHref(slug, lang) : blogHomeHref(lang))
    setTopicSlug(slug)
    setQuery('')
    setCategory('all')
    if (slug) trackBlogTopicOpened({ topic: slug, from, lang })
    scrollPageTop()
  }, [lang])

  const categories = React.useMemo(() => {
    const found = new Map<string, string>()
    posts.forEach((post) => found.set(post.categorySlug, post.category))
    return [...found.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [posts])
  const filteredPosts = React.useMemo(
    () => filterBlogPosts(posts, { query: deferredQuery, category }),
    [posts, deferredQuery, category],
  )
  const searching = query.trim().length > 0
  // Unfiltered, the library carries on from the latest articles above it.
  const libraryPosts = React.useMemo(() => {
    if (searching || category !== 'all') return filteredPosts
    const above = new Set(whatsNew(posts, LATEST).map((p) => p.slug))
    return filteredPosts.filter((p) => !above.has(p.slug))
  }, [searching, category, filteredPosts, posts])
  const visiblePosts = libraryPosts.slice(0, shown)
  const activeTopic = topics.find((t) => t.slug === category)

  // A new search or topic starts from its first page.
  React.useEffect(() => { setShown(PAGE_SIZE) }, [deferredQuery, category])

  const showMore = () => {
    const firstNew = shown
    setShown(shown + PAGE_SIZE)
    // Keyboard and screen-reader users continue from the first card added.
    window.requestAnimationFrame(() => {
      gridRef.current?.querySelectorAll<HTMLElement>('a')[firstNew]?.focus({ preventScroll: true })
    })
  }

  // Search analytics: one event per settled query, never the text itself.
  React.useEffect(() => {
    const q = deferredQuery.trim()
    if (q.length < 2) return
    const t = window.setTimeout(() => trackBlogSearch({ query_length: q.length, results: filteredPosts.length, lang }), 900)
    return () => window.clearTimeout(t)
  }, [deferredQuery, filteredPosts.length, lang])

  const [lead, ...latest] = React.useMemo(() => whatsNew(posts, LATEST), [posts])
  const picked = React.useMemo(() => {
    if (read.size === 0) return []
    // Recommend from the most recently published posts the reader has read.
    const readPosts = posts.filter((p) => read.has(p.slug))
    const seen = new Set<string>()
    const out: BlogPost[] = []
    for (const p of readPosts.slice(0, 5)) {
      for (const r of relatedPosts(p, posts, 6, read)) {
        if (read.has(r.post.slug) || seen.has(r.post.slug)) continue
        seen.add(r.post.slug)
        out.push(r.post)
      }
    }
    return out.slice(0, 3)
  }, [posts, read])
  // Articles with a demo to open and a real capture to show, not already above.
  const working = React.useMemo(() => {
    const above = new Set(whatsNew(posts, LATEST).map((p) => p.slug))
    const seen = new Set<string>()
    return posts.filter((p) => {
      const src = cardImage(p)?.src
      if (p.categorySlug !== 'digital-twins' || !hasDemo(p) || above.has(p.slug) || !src || seen.has(src)) return false
      seen.add(src)
      return true
    }).slice(0, 3)
  }, [posts])

  const clearFilters = () => {
    setQuery('')
    setCategory('all')
    searchRef.current?.focus()
  }

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey || target?.matches('input, textarea, select, [contenteditable="true"]')) return
      event.preventDefault()
      searchRef.current?.focus()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // Head tags follow the view: the index, or the topic hub being shown.
  React.useEffect(() => {
    const base = BLOG_LIST_META[lang] ?? BLOG_LIST_META.en
    const meta = topic
      ? { title: `${topic.copy.title} | IFC Viewer Blog`, description: topic.copy.intro }
      : base
    const previousTitle = document.title
    const previousLang = document.documentElement.lang
    document.title = meta.title
    document.documentElement.lang = lang

    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    const previousCanonical = canonical?.href ?? ''
    const canonicalUrl = canonical
      ? new URL(window.location.pathname, canonical.href).href
      : window.location.href
    if (canonical) canonical.href = canonicalUrl

    const selectors = [
      'meta[name="description"]',
      'meta[property="og:type"]',
      'meta[property="og:title"]',
      'meta[property="og:description"]',
      'meta[property="og:url"]',
      'meta[name="twitter:title"]',
      'meta[name="twitter:description"]',
    ]
    const values = [meta.description, 'website', meta.title, meta.description, canonicalUrl, meta.title, meta.description]
    const previous = selectors.map((selector, i) => patchDocumentMeta(selector, values[i]))

    return () => {
      document.title = previousTitle
      document.documentElement.lang = previousLang
      if (canonical) canonical.href = previousCanonical
      selectors.forEach((selector, index) => patchDocumentMeta(selector, previous[index]))
    }
  }, [lang, topic])

  const navBg = landingTheme === 'dark'
    ? 'bg-[rgba(10,10,14,0.96)]'
    : 'bg-[rgba(244,243,240,0.96)]'

  const nav = (
    <nav className={`lp-sticky-nav sticky top-0 z-20 border-b border-[var(--border)] backdrop-blur-[14px] ${navBg}`}>
      <div className="max-w-[1120px] mx-auto px-4 sm:px-7 h-[54px] flex items-center justify-between">
        <button
          onClick={onNavigateToLanding}
          className="flex items-center gap-2 text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] transition-colors"
        >
          <Icons.Chevron size={12} className="rotate-180" />
          <span>IFC Viewer</span>
        </button>
        <a
          href={blogHomeHref(lang)}
          onClick={(e) => { if (e.metaKey || e.ctrlKey || e.button !== 0) return; e.preventDefault(); openTopic('', 'breadcrumb') }}
          className="flex items-center gap-1.5"
        >
          <Icons.Logo size={15} className="text-[var(--text-faint)]" aria-hidden="true" />
          <span className="text-[13.5px] font-semibold tracking-tight">{chrome.blog}</span>
        </a>
        <div className="flex items-center gap-2">
          <ThemeToggleBtn theme={landingTheme} onToggle={onToggleLandingTheme} />
          <button
            onClick={onNavigateToLanding}
            className="inline-flex items-center gap-1.5 h-[30px] px-3 text-[12.5px] font-semibold rounded-[8px] bg-[var(--accent)] text-white hover:brightness-110 transition-all"
          >
            <Icons.ArrowRight size={12} />
            {chrome.openViewer}
          </button>
        </div>
      </div>
    </nav>
  )

  const footer = (
    <BlogFooter
      lang={lang}
      copy={copy}
      topics={topics}
      onOpenTopic={openTopic}
      onNavigateToLanding={onNavigateToLanding}
    />
  )

  if (topic) {
    return (
      <motion.div key={topic.slug} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }} className="min-h-screen bg-[var(--bg)]">
        {nav}
        <TopicHubView
          topic={topic}
          topics={topics}
          lang={lang}
          copy={copy}
          read={read}
          inbound={inbound}
          onOpenTopic={openTopic}
          onNavigateToPost={onNavigateToPost}
        />
        {footer}
      </motion.div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="min-h-screen bg-[var(--bg)]"
    >
      {nav}

      {/* ── 1. Masthead ── */}
      <header className="max-w-[1120px] mx-auto px-4 sm:px-7 pt-6 sm:pt-9 grid gap-4 lg:grid-cols-[minmax(0,1fr)_460px] lg:items-end lg:gap-10">
        <h1 className="text-[26px] sm:text-[34px] font-semibold leading-[1.12] tracking-[-0.032em] text-[var(--text)] text-balance">
          {copy.heroLead} <span className="text-[var(--accent-2)]">{copy.heroAccent}</span>
        </h1>
        <form role="search" onSubmit={(event) => { event.preventDefault(); searchRef.current?.blur() }}>
          <label htmlFor="blog-search" className="sr-only">{copy.searchLabel}</label>
          <div className="relative">
            <Icons.Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-faint)]" aria-hidden="true" />
            <input
              ref={searchRef}
              id="blog-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={copy.searchPlaceholder}
              autoComplete="off"
              enterKeyHint="search"
              className="ed-search w-full h-12 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] pl-11 pr-12 text-[16px] text-[var(--text)] placeholder:text-[var(--text-faint)] outline-none transition-colors focus:border-[var(--accent)] focus:ring-2 focus:ring-[rgba(10,132,129,.28)]"
            />
            {query && (
              <button
                type="button"
                onClick={() => { setQuery(''); searchRef.current?.focus() }}
                className="absolute right-0.5 top-1/2 -translate-y-1/2 w-11 h-11 inline-flex items-center justify-center rounded-full text-[var(--text-faint)] hover:text-[var(--text)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                aria-label={copy.clearFilters}
              >
                <Icons.X size={16} aria-hidden="true" />
              </button>
            )}
          </div>
        </form>
      </header>

      <main className="max-w-[1120px] mx-auto px-4 sm:px-7 pt-6 sm:pt-8 pb-14 sm:pb-20">
        {!searching && (
          <>
            {/* ── 2. Latest ── */}
            {lead && (
              <section aria-labelledby="blog-new-title">
                <h2 id="blog-new-title" className="sr-only">{copy.whatsNewTitle}</h2>
                <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-10">
                  <LeadCard post={lead} from="whats_new" read={read} copy={copy} lang={lang} onNavigate={onNavigateToPost} />
                  <ul className="space-y-1 lg:-mt-2.5" role="list">
                    {latest.map((post, i) => (
                      <PostRow key={post.slug} post={post} from="whats_new" position={i + 1} copy={copy} read={read} lang={lang} onNavigate={onNavigateToPost} />
                    ))}
                  </ul>
                </div>
              </section>
            )}

            {/* ── 3. Finder ── */}
            <Finder posts={posts} topics={topics} lang={lang} copy={copy} read={read} onOpenTopic={openTopic} onNavigate={onNavigateToPost} />

            {/* ── 4. Returning reader ── */}
            {picked.length > 0 && (
              <section className="mt-12 sm:mt-16" aria-labelledby="blog-continue-title">
                <SectionHeading id="blog-continue-title" title={copy.continueTitle} />
                <div className="ed-grid mt-5">
                  {picked.map((post, i) => (
                    <PostCard key={post.slug} post={post} from="continue" position={i} read={read} copy={copy} lang={lang} onNavigate={onNavigateToPost} />
                  ))}
                </div>
              </section>
            )}

            {/* ── 5. See it working ── */}
            {working.length === 3 && (
              <section className="mt-12 sm:mt-16" aria-labelledby="blog-lab-title">
                <SectionHeading id="blog-lab-title" title={copy.labTitle} />
                <div className="ed-showcase mt-5">
                  {working.map((post, i) => (
                    <PostLink key={post.slug} post={post} from="lab" position={i} onNavigate={onNavigateToPost} className="ed-showcase-item ed-focus group">
                      <PostThumb post={post} sizes="(min-width: 640px) 560px, 84vw" className="absolute inset-0" />
                      <span className="ed-showcase-text">
                        <span className="text-[12.5px] font-semibold text-[#8fe3dd]">{copy.demoBadge}</span>
                        <span role="heading" aria-level={3} className="mt-0.5 block text-[17px] sm:text-[19px] font-semibold leading-[1.3] tracking-[-0.015em] text-white text-balance line-clamp-3">{post.title}</span>
                      </span>
                    </PostLink>
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {/* ── 6. The library ── */}
        <section className={searching ? '' : 'mt-12 sm:mt-16'} aria-labelledby="all-guides-title">
          <SectionHeading id="all-guides-title" title={copy.allGuidesTitle} />
          <div className="ed-chips mt-4" role="group" aria-label={copy.topicsLabel}>
            <button type="button" aria-pressed={category === 'all'} onClick={() => setCategory('all')} className="ed-chip ed-focus">
              {copy.allTopics}
            </button>
            {categories.map(([slug, label]) => (
              <button key={slug} type="button" aria-pressed={category === slug} onClick={() => setCategory(slug)} className="ed-chip ed-focus">
                {label}
              </button>
            ))}
          </div>

          <div className={`mt-3 flex min-h-11 flex-wrap items-center justify-between gap-x-4 ${searching || activeTopic ? '' : 'sr-only'}`}>
            <p aria-live="polite" className="text-[14px] text-[var(--text-dim)]">
              {filteredPosts.length} {filteredPosts.length === 1 ? copy.oneResult : copy.manyResults}
            </p>
            {activeTopic && !searching && <TopicLink topic={activeTopic} lang={lang} copy={copy} from="library" onOpenTopic={openTopic} />}
          </div>

          {filteredPosts.length > 0 ? (
            <>
              <div ref={gridRef} className="ed-grid mt-4">
                {visiblePosts.map((post, i) => (
                  <PostCard key={post.slug} post={post} from="library" position={i} read={read} copy={copy} lang={lang} onNavigate={onNavigateToPost} />
                ))}
              </div>
              {libraryPosts.length > shown && (
                <div className="mt-9 text-center">
                  <button type="button" onClick={showMore} className="ed-focus min-h-12 w-full sm:w-auto rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-7 text-[15px] font-semibold text-[var(--text)] cursor-pointer transition-colors hover:border-[var(--accent)]">
                    {copy.showMore}
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="mx-auto max-w-[560px] py-10 text-center">
              <Bimo emotion="curious" size={72} interactive className="mx-auto" />
              <h3 className="mt-3 text-[18px] font-semibold text-[var(--text)]">{copy.noResultsTitle}</h3>
              <p className="sr-only">{copy.questionsLabel}</p>
              <ul className="mt-4 flex flex-wrap justify-center gap-2" role="list">
                {copy.questions.map((question) => (
                  <li key={question.label}>
                    <button
                      type="button"
                      onClick={() => {
                        if (question.query) { setQuery(question.query); setCategory('all'); return }
                        const slug = FINDER_TOPIC[question.intent ?? '']
                        if (topics.some((t) => t.slug === slug)) openTopic(slug, 'library')
                        else clearFilters()
                      }}
                      className="ed-chip ed-focus"
                      style={{ whiteSpace: 'normal' }}
                    >
                      {question.label}
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-[14.5px] leading-[1.65] text-[var(--text-dim)]">{copy.noResultsBody}</p>
              <button type="button" onClick={clearFilters} className="ed-focus mt-5 min-h-11 rounded-full bg-[var(--accent)] px-6 text-[14px] font-semibold text-white cursor-pointer hover:brightness-110">
                {copy.clearFilters}
              </button>
            </div>
          )}
        </section>

        {/* Free handbooks are English, so they stay on the English index. */}
        {lang === 'en' && !searching && (
          <section className="mt-12 sm:mt-16" aria-labelledby="blog-handbooks-title">
            <SectionHeading id="blog-handbooks-title" title="Take the workflow with you" />
            <EbookBanner />
          </section>
        )}
      </main>

      <BlogFaqSection title={copy.faqTitle} description={copy.faqDescription} faqs={copy.faqs} />
      {footer}
    </motion.div>
  )
}

// ─── Topic hub ────────────────────────────────────────────────────────────────
// A topic's own page: what it covers, the guide to start with, every article in
// it, and the tools for its problems — the "pillar" a search for the topic
// should land on, and what every article's breadcrumb links up to.

const HUB_CARDS = 9

function TopicHubView({ topic, topics, lang, copy, read, inbound, onOpenTopic, onNavigateToPost }: {
  topic: Topic
  topics: Topic[]
  lang: string
  copy: BlogHubCopy
  read: Set<string>
  inbound: Map<string, number>
  onOpenTopic: (slug: string, from: BlogSurface | 'breadcrumb') => void
  onNavigateToPost: (slug: string) => void
}) {
  const [pillar, ...rest] = [...topic.posts].sort(
    (a, b) => (inbound.get(b.slug) ?? 0) - (inbound.get(a.slug) ?? 0) || b.date.localeCompare(a.date),
  )
  const others = [...rest].sort((a, b) => lastTouched(b).localeCompare(lastTouched(a)))
  const tools = React.useMemo(() => {
    const hay = [topic.copy.title, topic.copy.intro, ...topic.posts.flatMap((p) => [p.title, ...(p.keywords ?? [])])].join(' ').toLowerCase()
    return BLOG_TOOLS
      .map((t) => ({ t, hits: t.terms.filter((term) => hay.includes(term)).length }))
      .filter((x) => x.hits > 0)
      .sort((a, b) => b.hits - a.hits)
      .slice(0, 3)
      .map((x) => x.t)
  }, [topic])

  return (
    <main className="max-w-[1120px] mx-auto px-4 sm:px-7 pt-6 sm:pt-10 pb-12 sm:pb-16">
      <nav aria-label="Breadcrumb" className="text-[12.5px] text-[var(--text-faint)]">
        <ol className="flex flex-wrap items-center gap-1.5" role="list">
          <li>
            <a
              href={blogHomeHref(lang)}
              onClick={(e) => { if (e.metaKey || e.ctrlKey || e.button !== 0) return; e.preventDefault(); onOpenTopic('', 'breadcrumb') }}
              className="hover:text-[var(--text)]"
            >
              Blog
            </a>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-[var(--text-dim)]">{topic.label}</li>
        </ol>
      </nav>

      <header className="mt-4 max-w-[760px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--accent-2)]">
          {copy.topicEyebrow} · {copy.topicGuides(topic.posts.length)}
        </p>
        <h1 className="mt-2 font-semibold tracking-[-0.03em] leading-[1.15] text-[var(--text)]" style={{ fontSize: 'clamp(26px, 6vw, 44px)' }}>
          {topic.copy.title}
        </h1>
        <p className="mt-3 text-[15px] sm:text-[16.5px] leading-[1.65] text-[var(--text-dim)]">{topic.copy.intro}</p>
      </header>

      {pillar && (
        <section className="mt-8 sm:mt-10" aria-labelledby="topic-start-title">
          <h2 id="topic-start-title" className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-faint)]">{copy.startWith}</h2>
          <LeadCard post={pillar} from="topic_hub" read={read} copy={copy} lang={lang} onNavigate={onNavigateToPost} wide />
        </section>
      )}

      {others.length > 0 && (
        <section className="mt-10 sm:mt-14" aria-labelledby="topic-all-title">
          <h2 id="topic-all-title" className="text-[21px] sm:text-[26px] font-semibold tracking-[-0.025em] text-[var(--text)]">
            {copy.topicAllGuides(topic.posts.length)}
          </h2>
          <div className="ed-grid mt-5">
            {others.slice(0, HUB_CARDS).map((post, i) => (
              <PostCard key={post.slug} post={post} from="topic_hub" position={i + 1} read={read} copy={copy} lang={lang} onNavigate={onNavigateToPost} />
            ))}
          </div>
          {/* The rest as titles: every guide of the topic stays linked from its hub. */}
          {others.length > HUB_CARDS && (
            <ul className="mt-9 border-t border-[var(--border)] pt-5 sm:columns-2 sm:gap-10" role="list">
              {others.slice(HUB_CARDS).map((post, i) => (
                <li key={post.slug} className="break-inside-avoid">
                  <PostLink post={post} from="topic_hub" position={HUB_CARDS + i + 1} onNavigate={onNavigateToPost} className="ed-focus block py-2.5 text-[15px] font-medium leading-[1.45] text-[var(--text)] hover:text-[var(--accent-2)]">
                    {post.title}
                  </PostLink>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {tools.length > 0 && (
        <section className="mt-10 sm:mt-14" aria-labelledby="topic-tools-title">
          <h2 id="topic-tools-title" className="mb-4 text-[21px] sm:text-[26px] font-semibold tracking-[-0.025em] text-[var(--text)]">{copy.topicTools}</h2>
          <ToolLinks tools={tools} lang={lang} from="topic_hub" />
        </section>
      )}

      {topics.length > 1 && (
        <section className="mt-10 sm:mt-14 border-t border-[var(--border)] pt-8" aria-labelledby="topic-others-title">
          <h2 id="topic-others-title" className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-faint)]">{copy.otherTopics}</h2>
          <ul className="flex flex-wrap gap-2" role="list">
            {topics.filter((t) => t.slug !== topic.slug).map((t) => (
              <li key={t.slug}>
                <a
                  href={topicHref(t.slug, lang)}
                  onClick={(e) => { if (e.metaKey || e.ctrlKey || e.button !== 0) return; e.preventDefault(); onOpenTopic(t.slug, 'topic_hub') }}
                  className="ed-chip ed-focus inline-flex items-center gap-2"
                >
                  {t.label}<span className="text-[11px] tabular-nums text-[var(--text-faint)]">{t.posts.length}</span>
                </a>
              </li>
            ))}
            <li>
              <a
                href={blogHomeHref(lang)}
                onClick={(e) => { if (e.metaKey || e.ctrlKey || e.button !== 0) return; e.preventDefault(); onOpenTopic('', 'breadcrumb') }}
                className="ed-chip ed-focus inline-flex items-center"
              >
                {copy.allArticles}
              </a>
            </li>
          </ul>
        </section>
      )}
    </main>
  )
}

// ─── Editorial footer ─────────────────────────────────────────────────────────
// Every topic and tool, one click from any blog page: the crawl path to the
// hubs, and the route from reading to using the product.

function BlogFooter({ lang, copy, topics, onOpenTopic, onNavigateToLanding }: {
  lang: string
  copy: BlogHubCopy
  topics: Topic[]
  onOpenTopic: (slug: string, from: BlogSurface | 'breadcrumb') => void
  onNavigateToLanding: () => void
}) {
  const tools = BLOG_TOOLS.filter((t) => ['validator', 'fix-guides', 'viewer', 'embed', 'sdk'].includes(t.id))
  return (
    <footer className="border-t border-[var(--border)] bg-[var(--surface-2)]">
      <div className="max-w-[1120px] mx-auto px-4 sm:px-7 py-10 sm:py-14 grid gap-8 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <p className="text-[15px] sm:text-[16px] font-semibold text-[var(--text)]">{copy.viewerPrompt}</p>
          <button
            onClick={onNavigateToLanding}
            className="mt-4 w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-11 px-5 text-[14px] font-semibold rounded-xl bg-[var(--accent)] text-white cursor-pointer hover:brightness-110 active:brightness-90 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface-2)]"
          >
            {copy.viewerCta}
            <Icons.ArrowRight size={14} />
          </button>
        </div>
        {topics.length > 0 && (
          <nav aria-labelledby="blog-footer-topics">
            <h2 id="blog-footer-topics" className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-faint)]">{copy.footerTopics}</h2>
            <ul className="mt-3 space-y-0.5" role="list">
              {topics.map((t) => (
                <li key={t.slug}>
                  <a
                    href={topicHref(t.slug, lang)}
                    onClick={(e) => { if (e.metaKey || e.ctrlKey || e.button !== 0) return; e.preventDefault(); onOpenTopic(t.slug, 'footer') }}
                    className="inline-flex min-h-9 items-center text-[13.5px] text-[var(--text-dim)] hover:text-[var(--text)]"
                  >
                    {t.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <nav aria-labelledby="blog-footer-tools">
          <h2 id="blog-footer-tools" className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-faint)]">{copy.footerTools}</h2>
          <ul className="mt-3 space-y-0.5" role="list">
            {tools.map((tool) => (
              <li key={tool.id}>
                <a
                  href={toolHref(tool, lang)}
                  onClick={() => trackBlogToolClicked({ tool: tool.id, from: 'footer', lang })}
                  className="inline-flex min-h-9 items-center text-[13.5px] text-[var(--text-dim)] hover:text-[var(--text)]"
                >
                  {toolCopy(tool, lang).name}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  )
}

// ─── Post view ────────────────────────────────────────────────────────────────

// Hero strip shown at the top of every PostView. Tries the generated blog cover
// first (always present after `npm run blog-covers`). Falls back silently.
function HeroCoverStrip({ slug, heroImage, alt }: { slug: string; heroImage?: string; alt?: string }) {
  const [visible, setVisible] = React.useState(true)
  if (!visible) return null
  const src = heroImage ? asset(heroImage) : asset(slug)
  const sources = heroImage ? heroSources(heroImage) : []
  const srcSet = sources.length > 1
    ? sources.map((s) => `${asset(s.src)} ${s.width}w`).join(', ')
    : undefined
  return (
    <div className="relative h-[240px] sm:h-[420px] overflow-hidden bg-[var(--surface-2)] border-b border-[var(--border)]">
      <img
        src={src}
        srcSet={srcSet}
        sizes={HERO_SIZES}
        alt={alt ?? ''}
        width={1600}
        height={900}
        className="w-full h-full object-cover object-center"
        decoding="async"
        // The largest paint of the page, and the static shell preloads it with
        // the same priority. React 18 passes only the lowercase attribute.
        {...{ fetchpriority: 'high' }}
        onError={() => setVisible(false)}
      />
      <div
        className="absolute inset-0"
        style={{ background: 'linear-gradient(to bottom, transparent 58%, var(--bg) 100%)' }}
      />
    </div>
  )
}

function PostView({ post, onNavigateToBlog, onNavigateToPost, onNavigateToLanding, landingTheme, onToggleLandingTheme }: {
  post: BlogPost
  onNavigateToBlog: () => void
  onNavigateToPost: (slug: string) => void
  onNavigateToLanding: () => void
  landingTheme: 'dark' | 'light'
  onToggleLandingTheme: () => void
}) {
  const bodyRef = React.useRef<HTMLDivElement>(null)
  const postTopic = React.useMemo(
    () => topicsFor(listedPosts(getBlogPostsByLang(post.lang ?? 'en')), post.lang ?? 'en').find((t) => t.slug === post.categorySlug),
    [post.lang, post.categorySlug],
  )
  const recsNav = React.useMemo<RecsNav>(() => ({
    lang: post.lang ?? 'en',
    slugify,
    hrefFor: (slug: string) => postHref(slug, post.lang ?? 'en'),
    navigate: (slug: string, section?: string) => {
      if (slug === post.slug) {
        if (section) document.getElementById(section)?.scrollIntoView({ block: 'start' })
        return
      }
      onNavigateToPost(slug)
      // The route change pushed the post URL synchronously; add the section
      // before the next post renders, so it lands there instead of the top.
      if (section) history.replaceState(history.state, '', `${window.location.pathname}#${section}`)
    },
  }), [post.slug, post.lang, onNavigateToPost])

  const refsCtx = React.useMemo(() => ({
    refs: post.references ?? [],
    lang: post.lang ?? 'en',
    hrefFor: (slug: string) => postHref(slug, post.lang ?? 'en'),
    navigate: onNavigateToPost,
  }), [post, onNavigateToPost])

  // Entering a post: land on the section the URL names (#id — shared section
  // links, references), else at the top. Content above can still grow while
  // images and embeds lay out, so re-aim for a short while until it settles.
  React.useLayoutEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1))
    if (id.startsWith(':~:')) return // text fragment: the browser scrolls to it
    if (!id || id.includes('=')) { scrollPageTop(); return }
    let tries = 0
    let timer = 0
    const aim = () => {
      const el = document.getElementById(id)
      if (el && Math.abs(el.getBoundingClientRect().top - 80) > 2) el.scrollIntoView({ block: 'start' })
      if (++tries < 12) timer = window.setTimeout(aim, 120)
    }
    aim()
    // The reader scrolling themselves wins over our correction.
    const stop = () => window.clearTimeout(timer)
    const opts = { once: true, passive: true } as const
    window.addEventListener('wheel', stop, opts)
    window.addEventListener('touchstart', stop, opts)
    window.addEventListener('keydown', stop, { once: true })
    return () => {
      stop()
      window.removeEventListener('wheel', stop)
      window.removeEventListener('touchstart', stop)
      window.removeEventListener('keydown', stop)
    }
  }, [post.slug])
  const headings = extractHeadings(post.content)
  const chrome = editorialCopy(post.lang ?? 'en').post
  // Topic CTAs: after the first block, around the middle, and at the end.
  const ctaInterest = useBlogInterest(post, (slug) => getBlogPost(slug, post.lang ?? 'en'))
  const ctaProps = { interest: ctaInterest, slug: post.slug, category: post.categorySlug, lang: post.lang ?? 'en' }
  const midCtaIndex = post.content.length >= 6 ? Math.floor(post.content.length / 2) : -1

  // Update document title + OG/Twitter meta while viewing a specific post.
  React.useEffect(() => {
    const prevTitle = document.title
    const metaTitle = post.seoTitle ?? post.title
    const metaDescription = post.seoDescription ?? post.excerpt
    const brandedTitle = `${metaTitle} | IFC Viewer Online`
    // Same rule as the static page (generate-blog-pages.ts): brand only when it fits.
    document.title = serpWidth(brandedTitle) <= 60 ? brandedTitle : metaTitle
    const prevLang = document.documentElement.lang
    document.documentElement.lang = post.lang ?? 'en'

    const coverUrl = new URL(asset(postHero(post) ?? post.slug), window.location.origin).href

    const update = (sel: string, attr: string, val: string) => {
      const el = document.querySelector(sel)
      const prev = el?.getAttribute(attr) ?? ''
      el?.setAttribute(attr, val)
      return prev
    }

    const prevOgImg  = update('meta[property="og:image"]',       'content', coverUrl)
    const prevTwImg  = update('meta[name="twitter:image"]',      'content', coverUrl)
    const prevDesc   = update('meta[name="description"]',         'content', metaDescription)
    const prevOgType = update('meta[property="og:type"]',         'content', 'article')
    const prevOgT    = update('meta[property="og:title"]',       'content', post.title)
    const prevTwT    = update('meta[name="twitter:title"]',      'content', post.title)
    const prevOgD    = update('meta[property="og:description"]', 'content', metaDescription)
    const prevTwD    = update('meta[name="twitter:description"]','content', metaDescription)
    const prevOgAlt  = update('meta[property="og:image:alt"]',    'content', post.heroAlt ?? post.title)
    const prevTwAlt  = update('meta[name="twitter:image:alt"]',   'content', post.heroAlt ?? post.title)
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    const prevCanonical = canonical?.href ?? ''
    const canonicalUrl = canonical ? new URL(window.location.pathname, canonical.href).href : window.location.href
    if (canonical) canonical.href = canonicalUrl
    const prevOgUrl = update('meta[property="og:url"]', 'content', canonicalUrl)

    return () => {
      document.title = prevTitle
      document.documentElement.lang = prevLang
      update('meta[property="og:image"]',       'content', prevOgImg)
      update('meta[name="twitter:image"]',      'content', prevTwImg)
      update('meta[name="description"]',         'content', prevDesc)
      update('meta[property="og:type"]',         'content', prevOgType)
      update('meta[property="og:title"]',       'content', prevOgT)
      update('meta[name="twitter:title"]',      'content', prevTwT)
      update('meta[property="og:description"]', 'content', prevOgD)
      update('meta[name="twitter:description"]','content', prevTwD)
      update('meta[property="og:image:alt"]',    'content', prevOgAlt)
      update('meta[name="twitter:image:alt"]',   'content', prevTwAlt)
      update('meta[property="og:url"]',          'content', prevOgUrl)
      if (canonical) canonical.href = prevCanonical
    }
  }, [post.slug])

  const navBg = landingTheme === 'dark'
    ? 'bg-[rgba(10,10,14,0.88)]'
    : 'bg-[rgba(244,243,240,0.92)]'

  return (
    <RecsProvider value={recsNav}>
    <motion.div
      key={post.slug}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28 }}
      className="min-h-screen bg-[var(--bg)]"
    >
      <ReadingProgress />
      <BimoMascot variant="blog" />
      {/* ── Sticky nav ── */}
      <nav className={`lp-sticky-nav sticky top-0 z-20 border-b border-[var(--border)] backdrop-blur-[14px] ${navBg}`}>
        <div className="max-w-[1120px] mx-auto px-4 sm:px-7 h-[54px] flex items-center justify-between">
          <button
            onClick={onNavigateToBlog}
            className="flex items-center gap-2 text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] transition-colors"
          >
            <Icons.Chevron size={12} className="rotate-180" />
            <span className="hidden sm:inline">{chrome.allArticles}</span>
            <span className="sm:hidden">{chrome.blog}</span>
          </button>

          <div className="hidden sm:flex items-center gap-1.5">
            <Icons.Logo size={15} className="text-[var(--text-faint)]" aria-hidden="true" />
            <span className="text-[13.5px] font-semibold tracking-tight">{chrome.blog}</span>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggleBtn theme={landingTheme} onToggle={onToggleLandingTheme} />
            <button
              onClick={onNavigateToLanding}
              className="inline-flex items-center gap-1.5 h-[30px] px-3 text-[12.5px] font-semibold rounded-[8px] bg-[var(--accent)] text-white hover:brightness-110 transition-all"
            >
              <Icons.ArrowRight size={12} />
              {chrome.openViewer}
            </button>
          </div>
        </div>
      </nav>

      {/* Only a real picture of the work. The generated covers (purple glow,
          category icon, the title again as an image) stay as og:image for
          social cards; on the page they repeated the heading, sometimes an
          older version of it. */}
      {post.heroImage && <HeroCoverStrip slug={post.slug} heroImage={postHero(post)} alt={post.heroAlt} />}

      {/* ── Article — single col on mobile / 2-col on xl+ ── */}
      <div className="max-w-[1200px] mx-auto px-4 sm:px-8 pt-7 sm:pt-10 pb-16">
        {/* xl: centered flex row  |  below xl: block, article centered with max-w */}
        <div className="xl:flex xl:gap-16 xl:items-start xl:justify-center">

          {/* ── Main column — constrained reading width, centered on non-xl ── */}
          <article className="w-full max-w-[720px] mx-auto min-w-0 xl:w-[720px] xl:max-w-none xl:mx-0 xl:shrink-0 xl:flex-none">

            {/* Article header */}
            <header className="mb-7 sm:mb-10">
              {/* Breadcrumb: Blog › Topic. The topic links up to its hub page —
                  the article's place in the site, for readers and crawlers. */}
              <div className="flex items-center justify-between gap-3 mb-3">
                <nav aria-label="Breadcrumb">
                  <ol className="flex flex-wrap items-center gap-1.5 text-[12px] text-[var(--text-faint)]" role="list">
                    <li>
                      <a
                        href={blogHomeHref(post.lang ?? 'en')}
                        onClick={(e) => { if (e.metaKey || e.ctrlKey || e.button !== 0) return; e.preventDefault(); onNavigateToBlog() }}
                        className="hover:text-[var(--text)]"
                      >
                        {chrome.blog}
                      </a>
                    </li>
                    <li aria-hidden="true">/</li>
                    <li>
                      {postTopic ? (
                        <a
                          href={topicHref(postTopic.slug, post.lang ?? 'en')}
                          onClick={(e) => {
                            trackBlogTopicOpened({ topic: postTopic.slug, from: 'breadcrumb', lang: post.lang ?? 'en' })
                            if (e.metaKey || e.ctrlKey || e.button !== 0) return
                            e.preventDefault()
                            onNavigateToBlog()
                            // The list mounts after this; it reads the topic from the URL.
                            history.replaceState(null, '', topicHref(postTopic.slug, post.lang ?? 'en'))
                          }}
                          className={`inline-flex px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${catColor(post.categorySlug)} hover:brightness-125`}
                        >
                          {post.category}
                        </a>
                      ) : (
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${catColor(post.categorySlug)}`}>{post.category}</span>
                      )}
                    </li>
                  </ol>
                </nav>
              </div>

              <h1
                className="font-semibold tracking-[-0.03em] leading-[1.12] text-[var(--text)] mb-4"
                style={{ fontSize: 'clamp(22px, 6vw, 40px)' }}
              >
                {post.title}
              </h1>

              <p className="text-[15px] sm:text-[17px] leading-[1.7] text-[var(--text-dim)] mb-5 pb-5"
                style={{ borderBottom: '1px solid var(--border)' }}
              >
                {post.excerpt}
              </p>

              {/* Title block, laid out like the one on a drawing sheet: the facts a
                  reader checks before trusting a technical guide, in fixed cells. */}
              <dl className="post-sheet grid grid-cols-2 sm:grid-cols-4 mb-4 rounded-[8px] overflow-hidden border border-[var(--border)]">
                {([
                  [chrome.sheet.topic, post.category],
                  [chrome.sheet.published, <time key="p" dateTime={post.date}>{formatDate(post.date, post.lang ?? 'en')}</time>],
                  [chrome.sheet.updated, <time key="u" dateTime={post.dateModified ?? post.date}>{formatDate(post.dateModified ?? post.date, post.lang ?? 'en')}</time>],
                  [chrome.sheet.reading, chrome.minutes(post.readTimeMin)],
                ] as const).map(([label, value], i) => (
                  <div key={i} className="px-3 py-2.5 border-[var(--border)] [&:nth-child(odd)]:border-r sm:border-r sm:last:border-r-0 [&:nth-child(-n+2)]:border-b sm:[&:nth-child(-n+2)]:border-b-0">
                    <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--text-faint)] mb-1">{label}</dt>
                    <dd className="text-[13px] text-[var(--text)]">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex justify-end">
                <CopyForAI post={post} />
              </div>
            </header>

            {/* TOC — mobile only (hidden on xl where it's in the sidebar) */}
            <div className="xl:hidden">
              <TableOfContents headings={headings} label={chrome.onThisPage} ariaLabel={chrome.tableOfContents} />
            </div>

            {/* Article body */}
            <ReferencesProvider value={refsCtx}>
            <div ref={bodyRef}>
              {post.content.map((block, i) => (
                <React.Fragment key={i}>
                  <RenderBlock
                    block={block}
                    lang={post.lang ?? 'en'}
                    onNavigateToPost={onNavigateToPost}
                    onNavigateToLanding={onNavigateToLanding}
                  />
                  {i === 0 && <BlogCta position="top" {...ctaProps} />}
                  {i === midCtaIndex && <BlogCta position="mid" {...ctaProps} />}
                </React.Fragment>
              ))}
              <BlogCta position="end" {...ctaProps} />
              {post.categorySlug === 'validation' && (
                // Validation posts link the landing that owns "IFC validator",
                // with that query as the anchor, so the posts support it
                // instead of competing with it.
                <p className="mt-6 text-[14px]">
                  <a href={`/${validatorPath(post.lang ?? 'en')}`} className={INLINE_LINK_CLASS} data-cta="blog_validator_landing">
                    {validatorLabel(post.lang ?? 'en')} →
                  </a>
                </p>
              )}
            </div>

            <ReferenceList />
            </ReferencesProvider>

            {/* "Was this useful?" — the one signal we get from readers who don't
                convert; Bimo reacts so answering feels acknowledged. */}
            <BimoFeedback
              id={post.slug}
              lang={post.lang ?? 'en'}
              onVote={(vote) => trackBlogFeedback({ slug: post.slug, lang: post.lang ?? 'en', vote })}
            />

            <SelectionShare containerRef={bodyRef} pageUrl={`${typeof location !== 'undefined' ? location.origin : ''}${postHref(post.slug, post.lang ?? 'en')}`} title={post.title} lang={post.lang ?? 'en'} />

            {/* BIM Glossary — its definitions are English, and under an article
                in another language a block of English prose reads as a page
                left untranslated. */}
            {(post.lang ?? 'en') === 'en' && <BimGlossary />}

            {/* Bottom CTA */}
            <div className="mt-10 sm:mt-14 pt-8 sm:pt-10 border-t border-[var(--border)] text-center">
              <p className="text-[13.5px] sm:text-[14px] text-[var(--text-dim)] mb-4">
                {chrome.bottomPrompt}
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  onClick={onNavigateToLanding}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 sm:h-10 px-5 text-[14px] sm:text-[13.5px] font-semibold rounded-xl bg-[var(--accent)] text-white hover:brightness-110 active:brightness-90 transition-all"
                >
                  {chrome.bottomCta}
                  <Icons.ArrowRight size={14} />
                </button>
                <CopyForAI post={post} />
              </div>
            </div>
          </article>

          {/* ── Desktop TOC sidebar — xl+ only (hidden on mobile) ── */}
          <div className="hidden xl:block shrink-0">
            <TableOfContents headings={headings} label={chrome.onThisPage} ariaLabel={chrome.tableOfContents} />
          </div>
        </div>
      </div>

      {/* ── What next: ranked reads + tools for the topic ── */}
      <ContinueReading post={post} />
    </motion.div>
    </RecsProvider>
  )
}

// ─── Root export ──────────────────────────────────────────────────────────────

interface BlogProps {
  slug: string | null
  lang?: string
  onNavigateToPost: (slug: string) => void
  onNavigateToBlog: () => void
  onNavigateToLanding: () => void
  landingTheme: 'dark' | 'light'
  onToggleLandingTheme: () => void
}

/**
 * Whether the posts of `lang` are in memory, loading their pack if not (the
 * zh/ja/th libraries are fetched on demand — see blog-posts.ts).
 */
function useBlogLanguage(lang: string): { state: 'ready' | 'loading' | 'failed'; retry: () => void } {
  const [, rerender] = React.useReducer((n: number) => n + 1, 0)
  const [failed, setFailed] = React.useState<string | null>(null)
  const [attempt, setAttempt] = React.useState(0)
  const ready = isBlogLanguageReady(lang)
  React.useEffect(() => {
    if (ready) return
    let alive = true
    setFailed(null)
    loadBlogLanguage(lang).then(
      () => { if (alive) rerender() },
      () => { if (alive) setFailed(lang) },
    )
    return () => { alive = false }
  }, [lang, ready, attempt])
  return {
    state: ready ? 'ready' : failed === lang ? 'failed' : 'loading',
    retry: () => setAttempt((n) => n + 1),
  }
}

function BlogMessage({ lang, theme, children }: { lang: string; theme: 'dark' | 'light'; children: React.ReactNode }) {
  return (
    <div lang={lang} className={`min-h-screen bg-[var(--bg)] flex flex-col items-center justify-center gap-4 px-4 text-center${theme === 'light' ? ' lp-light' : ''}`}>
      {children}
    </div>
  )
}

export default function Blog({ slug, lang = 'en', onNavigateToPost, onNavigateToBlog, onNavigateToLanding, landingTheme, onToggleLandingTheme }: BlogProps) {
  const pack = useBlogLanguage(lang)
  const chrome = editorialCopy(lang).post
  if (pack.state === 'loading') {
    return (
      <BlogMessage lang={lang} theme={landingTheme}>
        <span className="h-5 w-5 rounded-full border-2 border-[var(--border)] border-t-[var(--accent)] animate-spin" aria-hidden="true" />
        <p role="status" className="text-[13px] text-[var(--text-dim)]">{chrome.loading}</p>
      </BlogMessage>
    )
  }
  if (pack.state === 'failed') {
    return (
      <BlogMessage lang={lang} theme={landingTheme}>
        <p role="alert" className="text-[14px] text-[var(--text-dim)]">{chrome.loadFailed}</p>
        <button onClick={pack.retry} className="h-9 px-4 rounded-lg bg-[var(--accent)] text-white text-[13px] font-semibold hover:brightness-110">
          {chrome.retry}
        </button>
      </BlogMessage>
    )
  }
  if (slug) {
    const post = getBlogPost(slug, lang)
    if (!post) {
      return (
        <BlogMessage lang={lang} theme={landingTheme}>
          <p className="text-[14px] text-[var(--text-dim)]">{chrome.notFound}</p>
          <button onClick={onNavigateToBlog} className="text-[13px] text-[var(--accent-2)] hover:underline">
            ← {chrome.backToAll}
          </button>
        </BlogMessage>
      )
    }
    return (
      <div className={landingTheme === 'light' ? 'lp-light' : ''}>
        <PostView
          post={post}
          onNavigateToBlog={onNavigateToBlog}
          onNavigateToPost={onNavigateToPost}
          onNavigateToLanding={onNavigateToLanding}
          landingTheme={landingTheme}
          onToggleLandingTheme={onToggleLandingTheme}
        />
      </div>
    )
  }

  return (
    <div className={landingTheme === 'light' ? 'lp-light' : ''}>
      <BlogList
        lang={lang}
        onNavigateToPost={onNavigateToPost}
        onNavigateToLanding={onNavigateToLanding}
        landingTheme={landingTheme}
        onToggleLandingTheme={onToggleLandingTheme}
      />
    </div>
  )
}
