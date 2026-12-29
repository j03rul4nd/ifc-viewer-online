// Is what came a heap, or one of the things that have their own way in? Only
// models, only photos, or one drawing alone go on as always: nobody needs a summary
// of that. A PDF alone is one: it can be a plan or a contract, and only its owner
// knows. Only by the names: this is asked before anything is opened.

const MODEL = /\.ifc(fed\.json)?$/i, PHOTO = /\.(jpe?g|heic|heif|png|webp)$/i, SITE = /\.(svg|dxf|dwg|las|laz|e57|ply|pcd|xyz|pts|mp4|mov|m4v|webm|mkv|insv|360)$/i
type Named = Pick<File, 'name' | 'type'>
const isPhoto = (f: Named): boolean => PHOTO.test(f.name) || /^image\/(jpe?g|heic|heif|png|webp)$/i.test(f.type)

export function isHeap(files: readonly Named[]): boolean {
  if (!files.length || files.every((f) => MODEL.test(f.name)) || files.every(isPhoto)) return false
  return files.length > 1 || !(SITE.test(files[0].name) || /^video\//i.test(files[0].type))
}
