// ─── OpenCDE payloads, as the buildingSMART specs define them ────────────────
// Foundation API 1.1, BCF API 3.0, Documents API 1.0. Field names stay in the
// spec's snake_case so a payload can be checked against the schema by eye.
// See docs/OPENCDE.md for links and what is implemented.

// Foundation
export interface ApiVersion { api_id: string; version_id: string; detailed_version?: string; api_base_url?: string }
export interface VersionsGet { versions: ApiVersion[] }
export type OAuthFlow = 'authorization_code_grant' | 'implicit_grant' | 'resource_owner_password_credentials_grant'
export interface AuthGet {
  oauth2_auth_url?: string | null
  oauth2_token_url?: string | null
  oauth2_dynamic_client_reg_url?: string | null
  http_basic_supported?: boolean | null
  supported_oauth2_flows?: OAuthFlow[] | null
}
export interface UserGet { id: string; name?: string | null }
export interface TokenResponse { access_token: string; token_type?: string; expires_in?: number; refresh_token?: string }

// BCF API 3.0
export interface BcfProjectGet { project_id: string; name: string }
export interface BcfExtensionsGet {
  topic_type?: string[]; topic_status?: string[]; topic_label?: string[]; priority?: string[]
  users?: string[]; stage?: string[]; snippet_type?: string[]
}
export interface TopicGet {
  guid: string; server_assigned_id?: string | null
  topic_type?: string | null; topic_status?: string | null; title: string
  priority?: string | null; index?: number | null; labels?: string[] | null
  creation_date: string; creation_author: string
  modified_date?: string | null; modified_author?: string | null
  assigned_to?: string | null; stage?: string | null; description?: string | null; due_date?: string | null
}
export interface TopicPost {
  guid?: string; topic_type?: string; topic_status?: string; title: string
  priority?: string; labels?: string[]; assigned_to?: string; description?: string; due_date?: string
}
export interface CommentGet {
  guid: string; date: string; author: string; comment?: string | null; topic_guid: string
  viewpoint_guid?: string | null; modified_date?: string | null; modified_author?: string | null
}
export interface CommentPost { guid?: string; comment: string; viewpoint_guid?: string }

// Documents API 1.0
export interface Link { url: string }
export interface Callback { url: string; expires_in: number }
export interface SelectDocumentsPost { server_context?: string; callback: Callback; supported_file_extensions?: string[] }
export interface SelectDocumentsResponse { select_documents_url: string; expires_in: number }
export interface DisplayInformation { field_display_name: string; field_value: string }
export interface DocumentVersion {
  links: {
    document_version: Link; document_version_metadata: Link; document_version_download: Link
    document_versions: Link; document_details?: Link
  }
  version_number: string; version_index?: number; creation_date: string; title: string
  file_description: { name: string; size_in_bytes: number }
  document_id: string
  display_information?: DisplayInformation[]
}
export interface DocumentDiscovery { server_context?: string; documents: DocumentVersion[] }
export interface UploadDocumentsPost { server_context?: string; callback: Callback; files: Array<{ file_name: string; session_file_id: string }> }
export interface UploadDocumentsResponse { upload_ui_url: string; expires_in: number; max_size_in_bytes?: number }
export interface UploadInstructionsPost { server_context?: string; files: Array<{ size_in_bytes: number; session_file_id: string }> }
export interface UploadFilePart {
  url: string; http_method: 'POST' | 'PUT'
  additional_headers?: { values: Array<{ name: string; value: string }> }
  multipart_form_data?: { prefix: string; suffix: string }
  include_authorization: boolean
  content_range_start: number; content_range_end: number
}
export interface DocumentToUpload { session_file_id: string; upload_file_parts: UploadFilePart[]; upload_completion: Link; upload_cancellation: Link }
export interface UploadInstructions { server_context?: string; documents_to_upload: DocumentToUpload[] }
