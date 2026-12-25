// The way to the withdrawal function, by the name the law gives it.
import { useTranslation } from 'react-i18next'
import { withdrawalLabel, withdrawalPath } from '../../lib/withdrawal/withdrawal-paths'

export default function WithdrawalLink({ className = '' }: { className?: string }) {
  const { i18n } = useTranslation()
  const lang = i18n.language || 'en'
  return <a className={`underline hover:text-[var(--text)] ${className}`} href={withdrawalPath(lang)} data-withdrawal>{withdrawalLabel(lang)}</a>
}
