// ─── A Files folder as a Documents API manifest, without any server ──────────
// Shaped like the Documents API 1.0 `download-instructions` response
// (`{ server_context, documents: DocumentVersion[] }`) so another tool that
// reads the spec can list the folder. Links are `open-cde-documents://`
// placeholders: there is no server to resolve them.

import { children, pathTo, type CdeFile, type CdeState } from '../workspace/cde/model'
import type { DocumentDiscovery, DocumentVersion } from './types'

const STATUS_LABEL = { wip: 'Work in progress', shared: 'Shared', published: 'Published', archived: 'Archived' } as const

export function folderFiles(s: CdeState, folder: string | null): CdeFile[] {
  const out: CdeFile[] = []
  const walk = (p: string | null) => { for (const n of children(s, p)) { if (n.kind === 'file') out.push(n); else walk(n.id) } }
  walk(folder)
  return out.sort((a, b) => a.name.localeCompare(b.name))
}

export function buildDocumentsManifest(s: CdeState, folder: string | null, context = 'ifcvieweronline-files'): DocumentDiscovery {
  const documents = folderFiles(s, folder).map((f): DocumentVersion => {
    const base = `open-cde-documents://${encodeURIComponent(context)}/documents/${encodeURIComponent(f.id)}`
    const path = pathTo(s, f.parent).map((d) => d.name).join('/')
    return {
      links: {
        document_version: { url: `${base}/versions/1` },
        document_version_metadata: { url: `${base}/versions/1/metadata` },
        document_version_download: { url: `${base}/versions/1/download` },
        document_versions: { url: `${base}/versions` },
      },
      version_number: '1', version_index: 1, creation_date: f.added, title: f.name,
      file_description: { name: f.name, size_in_bytes: f.size },
      document_id: f.id,
      display_information: [
        { field_display_name: 'Folder', field_value: path || '/' },
        { field_display_name: 'Status', field_value: STATUS_LABEL[f.status] },
        { field_display_name: 'Added by', field_value: f.addedBy },
      ],
    }
  })
  return { server_context: context, documents }
}
