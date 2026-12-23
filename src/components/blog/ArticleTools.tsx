// ─── Article tools ────────────────────────────────────────────────────────────
// What a reader does with a technical article after (or instead of) reading it: send it
// to a colleague, cite it, keep it as a PDF, or hand it to an AI assistant.
//
// One panel opens under the buttons instead of floating menus: it has room for a whole
// reference, it never leaves a phone's screen, and it works with the keyboard as is.

import React from 'react'
import * as Icons from '../Icons'
import type { BlogPost } from '../../lib/blog-posts'
import { articleToolsCopy } from '../../lib/article-tools-copy'
import { articleUrl, markdownPath, markdownUrl, postMarkdown, postSummary } from '../../lib/blog-markdown'
import { CITE_STYLES, cite, type CiteStyle } from '../../lib/blog-cite'
import { trackBlogArticleTool } from '../../lib/analytics'
import './article.css'

type Panel = 'share' | 'cite' | 'ai'

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

/** Each of them accepts the question in the address. */
const ASSISTANTS = [
  { name: 'Claude', url: 'https://claude.ai/new?q=' },
  { name: 'ChatGPT', url: 'https://chatgpt.com/?q=' },
  { name: 'Perplexity', url: 'https://www.perplexity.ai/search?q=' },
]

function CopyButton({ text, label, done, onCopy, onFail, main = false }: {
  text: () => string; label: string; done: string; onCopy: () => void; onFail: () => void; main?: boolean
}) {
  const [ok, setOk] = React.useState(false)
  const timer = React.useRef<number>()
  React.useEffect(() => () => window.clearTimeout(timer.current), [])
  return (
    <button
      type="button"
      className={`at-act m-press${main ? ' at-main' : ''}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text())
          setOk(true)
          onCopy()
          window.clearTimeout(timer.current)
          timer.current = window.setTimeout(() => setOk(false), 1800)
        } catch { onFail() }
      }}
    >
      {ok ? <Icons.Check size={16} aria-hidden="true" /> : <Icons.Copy size={16} aria-hidden="true" />}
      <span aria-live="polite">{ok ? done : label}</span>
    </button>
  )
}

/** Pictures further down load when they come near; paper needs them all. Waits 4 s at most. */
async function printArticle(): Promise<void> {
  const pending = [...document.querySelectorAll<HTMLImageElement>('.post-page article img')].filter((i) => !i.complete)
  for (const i of pending) i.loading = 'eager'
  await Promise.race([Promise.allSettled(pending.map((i) => i.decode())), new Promise((ok) => setTimeout(ok, 4000))])
  window.print()
}

export default function ArticleTools({ post, place }: { post: BlogPost; place: 'top' | 'end' }) {
  const lang = post.lang ?? 'en', t = articleToolsCopy(lang), id = React.useId()
  const [open, setOpen] = React.useState<Panel | null>(place === 'end' ? 'cite' : null)
  const [style, setStyle] = React.useState<CiteStyle>('iso')
  const [failed, setFailed] = React.useState(false)
  const url = articleUrl(post)
  const used = (tool: string) => trackBlogArticleTool({ tool, place, slug: post.slug, lang })
  const copy = (tool: string) => ({ done: t.copied, onCopy: () => { setFailed(false); used(tool) }, onFail: () => setFailed(true) })
  const enc = encodeURIComponent
  const out = (tool: string, href: string, label: string) => (
    <a className="at-act m-press" href={href} target="_blank" rel="noopener noreferrer" onClick={() => used(tool)}>{label}</a>
  )
  const tab = (p: Panel, label: string, Icon: typeof Icons.Share) => (
    <button type="button" className="at-tab m-press" aria-expanded={open === p} aria-controls={id} onClick={() => { setFailed(false); setOpen(open === p ? null : p) }}>
      <Icon size={17} aria-hidden="true" /><span>{label}</span>
    </button>
  )

  return (
    <aside className="at" data-place={place} aria-label={t.label}>
      {place === 'end' && <div className="at-why"><p className="at-title">{t.reuse}</p><p>{t.reuseText}</p></div>}
      <div className="at-tabs">
        {tab('share', t.share, Icons.Share)}
        {tab('cite', t.cite, Icons.Quote)}
        <button type="button" className="at-tab m-press" onClick={() => { used('pdf'); void printArticle() }}>
          <Icons.Download size={17} aria-hidden="true" /><span>{t.pdf}</span>
        </button>
        {tab('ai', t.ai, Icons.Chat)}
      </div>
      <div id={id} className="at-panel" hidden={!open}>
        {open === 'share' && (
          <div className="at-acts">
            <CopyButton main text={() => url} label={t.link} {...copy('link')} />
            <CopyButton text={() => postSummary(post)} label={t.summary} {...copy('summary')} />
            {out('linkedin', `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}`, 'LinkedIn')}
            {out('teams', `https://teams.microsoft.com/share?href=${enc(url)}&msgText=${enc(post.title)}`, 'Teams')}
            <a className="at-act m-press" href={`mailto:?subject=${enc(post.title)}&body=${enc(postSummary(post))}`} onClick={() => used('email')}>{t.email}</a>
          </div>
        )}
        {open === 'cite' && (
          <>
            <div className="at-styles" role="group" aria-label={t.cite}>
              {CITE_STYLES.map((s) => <button key={s.id} type="button" aria-pressed={style === s.id} onClick={() => setStyle(s.id)}>{s.label}</button>)}
            </div>
            <p className="at-ref" data-style={style} translate="no">{cite(post, style, today())}</p>
            <div className="at-acts"><CopyButton main text={() => cite(post, style, today())} label={t.copy} {...copy(`cite_${style}`)} /></div>
          </>
        )}
        {open === 'ai' && (
          <>
            <p className="at-hint">{t.aiHint}</p>
            <div className="at-acts">
              {ASSISTANTS.map((a) => <React.Fragment key={a.name}>{out(`ask_${a.name.toLowerCase()}`, a.url + enc(t.prompt(markdownUrl(post))), t.ask(a.name))}</React.Fragment>)}
              <CopyButton text={() => postMarkdown(post)} label={t.markdown} {...copy('markdown')} />
              <a className="at-act m-press" href={markdownPath(post.slug, lang)} type="text/markdown" onClick={() => used('open_md')}>{t.openMarkdown}</a>
            </div>
          </>
        )}
        {failed && <p className="at-hint" role="alert">{t.failed}</p>}
      </div>
    </aside>
  )
}
