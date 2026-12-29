// What a drop brings, read while its event lasts: the browser empties it after.
// Alone in its file because ./early is loaded before anything else.

export interface Grabbed { plain: File[]; entries: FileSystemEntry[] }
export const hasFiles = (dt: DataTransfer | null): boolean => !!dt && [...dt.types].includes('Files')
export const grab = (dt: DataTransfer): Grabbed => ({ plain: [...dt.files], entries: [...dt.items].flatMap((i) => i.webkitGetAsEntry?.() ?? []) })
