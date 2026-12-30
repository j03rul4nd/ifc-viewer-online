// The importer's own compressor. Node's zlib was tried on 554 MB: no less memory
// and a bigger file.
import { deflate } from 'pako'

export const deflateFragments = async (raw) => deflate(raw)
