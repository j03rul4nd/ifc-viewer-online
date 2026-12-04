/** Hand text to the browser as a file download. */
export function downloadText(text: string, fileName: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** Print an HTML document (the browser's "Save as PDF") without leaving the page. */
export function printHtml(html: string): void {
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
  frame.srcdoc = html
  frame.onload = () => {
    try { frame.contentWindow?.focus(); frame.contentWindow?.print() } finally {
      setTimeout(() => frame.remove(), 60_000)
    }
  }
  document.body.appendChild(frame)
}

/** File stem without the extension, safe for a download name. */
export const stemOf = (name: string): string => name.replace(/\.[^.]+$/, '').replace(/[^\w.-]+/g, '_').slice(0, 80) || 'model'
