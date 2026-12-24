// Said by the viewer when it was asked for a project whose files are not here.
import { siteT } from './strings'
export const goneText = (lang: string): string => { const t = (text: string): string => siteT(lang, text); return t('The files of this project are not in this browser.') }
