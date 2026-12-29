// How the page for the client leaves: with what the device has for sending (messages,
// mail), if it can send a file; if not, printed or saved. We never say that it arrived.

import { useMemo, useState } from 'react'
import { canShareFile, downloadFile } from '../../../../../lib/share-file'
import { localDate } from '../../../../../lib/site/local-date'
import { printHtml } from '../../../../delivery/download'
import More from '../../../clean/More'
import { MenuItem } from '../../../Pop'
import { Primary, Quiet } from '../../../ui'
import Failed from '../Failed'
import { useS } from './strings'

const tap = '!h-[44px] sm:!h-[34px]'

export default function PageOut({ name, paper, making }: { name: string; paper: { html: string; text: string } | null; making: boolean }) {
  const { s } = useS(), [said, setSaid] = useState(''), [wrong, setWrong] = useState(false), ready = !!paper && !making
  const file = useMemo(() => (paper ? new File([paper.html], `${name.replace(/[\\/:*?"<>|\s]+/g, ' ').trim()} ${localDate()}.html`, { type: 'text/html' }) : null), [paper, name])
  const can = useMemo(() => !!file && canShareFile(file), [file])
  const save = (): void => { if (!file) return; downloadFile(file, file.name); setWrong(false); setSaid(s('Saved: one file that opens on any phone.')) }
  const print = (): void => { if (paper) printHtml(paper.html) }
  const copy = async (): Promise<void> => { if (!paper) return; try { await navigator.clipboard.writeText(paper.text); setWrong(false); setSaid(s('Copied')) } catch { setSaid(''); setWrong(true) } }
  // Who closes the sheet has answered. Any other fault: the file is saved, it is not lost.
  const send = async (): Promise<void> => { if (!file) return; setSaid(''); try { await navigator.share({ files: [file], title: name }) } catch (e) { if (!(e instanceof DOMException && e.name === 'AbortError')) save() } }
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {can ? <>
          <Primary className={tap} disabled={!ready} onClick={() => void send()}>{s('Send to the client')}</Primary>
          <Quiet className={tap} disabled={!ready} onClick={print}>{s('Print or save as PDF')}</Quiet>
          <More>{(close) => <>
            <MenuItem disabled={!ready} onClick={() => { close(); save() }}>{s('Save as a file')}</MenuItem>
            <MenuItem disabled={!paper} onClick={() => { close(); void copy() }}>{s('Copy text')}</MenuItem>
          </>}</More>
        </> : <>
          <Primary className={tap} disabled={!ready} onClick={print}>{s('Print or save as PDF')}</Primary>
          <Quiet className={tap} disabled={!ready} onClick={save}>{s('Save as a file')}</Quiet>
          <Quiet className={tap} disabled={!paper} onClick={() => void copy()}>{s('Copy text')}</Quiet>
        </>}
        <span role="status" className="text-[13px] text-[var(--text-dim)]">{paper && making ? s('Making the pictures') : said}</span>
      </div>
      {wrong && <Failed className="mb-3 text-[13px]">{s('It could not be copied. Select the text and copy it.')}</Failed>}
    </>
  )
}
