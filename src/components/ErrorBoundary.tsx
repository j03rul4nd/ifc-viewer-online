import React from 'react'
import { useTranslation } from 'react-i18next'
import { createLogger } from '../lib/logger'

const log = createLogger('ErrorBoundary')

// ── Types ──────────────────────────────────────────────────────────────────────

type FallbackRenderFn = (error: Error, reset: () => void) => React.ReactNode

interface Props {
  children:    React.ReactNode
  /** Custom fallback: either a static node or a render function. */
  fallback?:   React.ReactNode | FallbackRenderFn
  /** Called after every caught error (e.g. to send to an error tracker). */
  onError?:    (error: Error, info: React.ErrorInfo) => void
}

interface State {
  error: Error | null
}

// ── A file of the app that did not arrive ─────────────────────────────────────

/** The words of Chrome, Firefox, Safari and Vite when a part of the app could not be brought. */
export const didNotArrive = (e: unknown): boolean => /dynamically imported module|importing a module script failed|unable to preload css/i.test(e instanceof Error ? e.message : String(e))

// Written here and not in the locales: those come over the same network that has just failed.
export const NOT_ARRIVED: Record<string, readonly [string, string, string]> = {
  en: ['The app has not finished loading', 'There may be no connection, or there is a new version. It loads again by itself when the connection is back.', 'Load again'],
  es: ['La aplicación no ha terminado de cargar', 'Puede que no haya conexión, o que haya una versión nueva. Se carga sola cuando vuelva la conexión.', 'Volver a cargar'],
  ca: ['L’aplicació no ha acabat de carregar', 'Potser no hi ha connexió, o hi ha una versió nova. Es carrega sola quan torni la connexió.', 'Torna a carregar'],
  fr: ['L’application n’a pas fini de se charger', 'Il n’y a peut-être pas de connexion, ou une nouvelle version est disponible. Elle se recharge seule au retour de la connexion.', 'Recharger'],
  de: ['Die App wurde nicht vollständig geladen', 'Vielleicht besteht keine Verbindung, oder es gibt eine neue Version. Sobald die Verbindung zurück ist, wird sie von selbst neu geladen.', 'Neu laden'],
  it: ['L’app non ha finito di caricarsi', 'Forse non c’è connessione, o c’è una nuova versione. Si ricarica da sola quando torna la connessione.', 'Ricarica'],
  pt: ['A aplicação não acabou de carregar', 'Pode não haver ligação, ou haver uma versão nova. Carrega sozinha quando a ligação voltar.', 'Carregar de novo'],
  ja: ['アプリの読み込みが完了していません', '接続がないか、新しいバージョンがある可能性があります。接続が戻ると自動で読み込み直します。', '読み込み直す'],
  zh: ['应用未加载完成', '可能没有网络连接，或有新版本。连接恢复后会自动重新加载。', '重新加载'],
  th: ['แอปโหลดไม่เสร็จ', 'อาจไม่มีการเชื่อมต่อ หรือมีเวอร์ชันใหม่ แอปจะโหลดใหม่เองเมื่อการเชื่อมต่อกลับมา', 'โหลดอีกครั้ง'],
}

/** React keeps the failure of a lazy part for ever, so asking again inside the page never worked: only loading it again does. */
function NotArrived({ lang }: { lang: string }) {
  const [title, text, again] = NOT_ARRIVED[lang.slice(0, 2)] ?? NOT_ARRIVED.en
  React.useEffect(() => {
    const load = (): void => location.reload()
    addEventListener('online', load)
    return () => removeEventListener('online', load)
  }, [])
  return (
    <div role="alert" className="flex flex-col items-center justify-center min-h-screen bg-[var(--bg)] text-[var(--text)] p-8 gap-4 text-center">
      <h1 className="text-[20px] font-semibold tracking-tight">{title}</h1>
      <p className="max-w-[52ch] text-[14.5px] text-[var(--text-dim)]">{text}</p>
      <button type="button" onClick={() => location.reload()}
        className="mt-1 min-h-[44px] px-5 rounded-[8px] bg-[var(--accent)] text-[var(--accent-contrast)] text-[14px] font-medium hover:brightness-110 active:brightness-90 transition">{again}</button>
    </div>
  )
}

// ── Default fallback UI ────────────────────────────────────────────────────────

function DefaultFallback({ error, reset }: { error: Error; reset: () => void }) {
  const { t, i18n } = useTranslation('errors')
  if (didNotArrive(error)) return <NotArrived lang={i18n.language} />
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[var(--bg,#0e0e12)] text-[var(--text,#e2e2e8)] p-8 gap-5">
      <div style={{ fontSize: 32 }}>⚠</div>
      <div className="text-[18px] font-semibold tracking-tight text-[var(--danger,#f04040)]">
        {t('boundary.title')}
      </div>
      <pre className="text-[12px] text-[var(--text-dim,#888)] max-w-lg text-center bg-[var(--surface,#1a1a22)] border border-[var(--border,#2e2e3a)] rounded-[10px] p-4 whitespace-pre-wrap break-words font-mono leading-relaxed">
        {error.message}
      </pre>
      <button
        onClick={reset}
        className="px-5 py-2 bg-[var(--accent,#0A8481)] text-white rounded-[8px] text-[13px] font-medium hover:brightness-110 active:brightness-90 transition"
      >
        {t('boundary.reload')}
      </button>
      {import.meta.env.DEV && error.stack && (
        <details className="text-[10px] text-[var(--text-faint,#555)] max-w-lg w-full">
          <summary className="cursor-pointer mb-1 select-none">{t('boundary.stackTrace')}</summary>
          <pre className="whitespace-pre-wrap break-all">{error.stack}</pre>
        </details>
      )}
    </div>
  )
}

// ── Boundary class ─────────────────────────────────────────────────────────────

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    log.error('Caught render error:', error.message, info.componentStack ?? '')
    this.props.onError?.(error, info)
  }

  reset = (): void => this.setState({ error: null })

  render(): React.ReactNode {
    const { error } = this.state
    if (!error) return this.props.children

    const { fallback } = this.props
    if (typeof fallback === 'function') return (fallback as FallbackRenderFn)(error, this.reset)
    if (fallback != null)              return fallback
    return <DefaultFallback error={error} reset={this.reset} />
  }
}

// ── Convenience wrapper ────────────────────────────────────────────────────────

/** Wrap any component tree with an error boundary (function-component style). */
export function withErrorBoundary<P extends object>(
  Component:  React.ComponentType<P>,
  boundaryProps?: Omit<Props, 'children'>,
): React.FC<P> {
  const Wrapped: React.FC<P> = (props) => (
    <ErrorBoundary {...boundaryProps}>
      <Component {...props} />
    </ErrorBoundary>
  )
  Wrapped.displayName = `withErrorBoundary(${Component.displayName ?? Component.name})`
  return Wrapped
}
