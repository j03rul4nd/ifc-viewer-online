// ─── Recorded fixtures, copied from the spec examples ────────────────────────
// Foundation API 1.1 README §2.1/§2.2, BCF API 3.0 README §4, Documents API
// 1.0 README §3.2/§3.3. Used by the tests; never fetched from the network.

import type { AuthGet, CommentGet, DocumentDiscovery, DocumentVersion, TopicGet, UploadInstructions, UserGet, VersionsGet } from './types'

export const SERVER = 'https://server.base.url'

export const VERSIONS: VersionsGet = {
  versions: [
    { api_id: 'foundation', version_id: '1.1', detailed_version: 'https://github.com/BuildingSMART/foundation-API/tree/release_1_1', api_base_url: 'https://server.base.url/foundation/1.1' },
    { api_id: 'bcf', version_id: '2.1', detailed_version: 'https://github.com/buildingSMART/BCF-API/tree/release_2_1', api_base_url: 'https://server.base.url/bcf/2.1' },
    { api_id: 'bcf', version_id: '3.0', detailed_version: 'https://github.com/buildingSMART/BCF-API/tree/release_3_0', api_base_url: 'https://server.base.url/somepath/bcf/3.0' },
    { api_id: 'documents', version_id: '1.0', detailed_version: 'https://github.com/buildingSMART/documents-API/tree/release_1_0', api_base_url: 'https://server.base.url/somepath/documents/1.0' },
  ],
}

export const AUTH: AuthGet = {
  oauth2_auth_url: 'https://example.com/foundation/oauth2/auth',
  oauth2_token_url: 'https://example.com/foundation/oauth2/token',
  oauth2_dynamic_client_reg_url: 'https://example.com/foundation/oauth2/reg',
  http_basic_supported: true,
  supported_oauth2_flows: ['authorization_code_grant', 'implicit_grant', 'resource_owner_password_credentials_grant'],
}

export const USER: UserGet = { id: 'Architect@example.com', name: 'John Doe' }

export const PROJECTS = [{ project_id: 'F445F4F2-4D02-4B2A-B612-5E456BEF9137', name: 'Example project 1' }]

export const EXTENSIONS = {
  topic_type: ['Information', 'Error'], topic_status: ['Open', 'Closed', 'ReOpened'], topic_label: ['Architecture', 'Structural', 'MEP'],
  priority: ['High', 'Medium', 'Low'], users: ['Architect@example.com', 'BIM-Manager@example.com', 'bob_heater@example.com'],
}

export const TOPICS: TopicGet[] = [{
  guid: 'A245F4F2-2C01-B43B-B612-5E456BEF8116', server_assigned_id: 'ISSUE-00078', title: 'Example topic 1', labels: ['Architecture', 'Structural'],
  creation_date: '2013-10-21T17:34:22.409Z', creation_author: 'Architect@example.com', topic_type: 'Error', topic_status: 'Open', priority: 'High',
}]

export const COMMENTS: CommentGet[] = [{
  guid: 'C4215F4D-AC45-A43A-D615-AA456BEF832B', date: '2016-08-01T12:34:22.409Z', author: 'max.muster@example.com',
  comment: 'Clash found', topic_guid: 'B345F4F2-3A04-B43B-A713-5E456BEF8228',
}]

export const SELECT_RESPONSE = {
  select_documents_url: 'https://cde.example.com/document-selection?selection_session=7c41c859-c0c1-4914-ac6c-8fbd50fb8247', expires_in: 60,
}

export const DOC_VERSION: DocumentVersion = {
  links: {
    document_version: { url: 'https://cde.example.com/documents/bf546064-6b97-4730-a094-c21ab929c91a/versions/v3.0' },
    document_version_metadata: { url: 'https://cde.example.com/documents/bf546064-6b97-4730-a094-c21ab929c91a/versions/v3.0/metadata' },
    document_version_download: { url: 'https://cde.example.com/documents/bf546064-6b97-4730-a094-c21ab929c91a/versions/v3.0/download' },
    document_versions: { url: 'https://cde.example.com/documents/bf546064-6b97-4730-a094-c21ab929c91a/versions' },
    document_details: { url: 'https://cde.example.com/ui/projects/12485/documents/bf546064-6b97-4730-a094-c21ab929c91a/v3.0' },
  },
  version_number: 'v3.0', version_index: 3, creation_date: '2022-03-09T08:02:53.866Z', title: 'Sample Document',
  file_description: { name: 'model.ifc', size_in_bytes: 1048576 }, document_id: 'bf546064-6b97-4730-a094-c21ab929c91a',
}

export const SELECTED: DocumentDiscovery = { server_context: '5a0b9c95-481c-4eb0-b564-0d04837c669d', documents: [DOC_VERSION] }

export const UPLOAD_RESPONSE = {
  upload_ui_url: 'https://cde.example.com/document-upload?upload_session=7c41c859-c0c1-4914-ac6c-8fbd50fb8247', expires_in: 60, max_size_in_bytes: 1073741824,
}

/** Spec §3.3.2.2.4, sized down to a 10-byte file split in two parts. */
export const UPLOAD_INSTRUCTIONS: UploadInstructions = {
  server_context: 'ee56b8f3-8f93-4819-976e-46a45a5a996f',
  documents_to_upload: [{
    session_file_id: '76ec9d91-0731-4405-b3c4-9bf945f9955b',
    upload_file_parts: [
      { url: 'https://cde-storage.example.com/8d9f94b5-125c-4f88-afbb-494bd9cd3356', http_method: 'PUT', additional_headers: { values: [{ name: 'Content-Length', value: '27' }] },
        multipart_form_data: { prefix: 'U0VSVkVSX1NUQVJU', suffix: 'U0VSVkVSX0VORA==' }, include_authorization: false, content_range_start: 0, content_range_end: 4 },
      { url: 'https://cde-storage.example.com/2271db11-e24b-4b8c-9622-3ed63dc38e48', http_method: 'PUT',
        include_authorization: false, content_range_start: 5, content_range_end: 9 },
    ],
    upload_completion: { url: 'https://cde.example.com/upload-completion?upload_session=ee56b8f3-8f93-4819-976e-46a45a5a996f' },
    upload_cancellation: { url: 'https://cde.example.com/upload-cancellation?upload_session=ee56b8f3-8f93-4819-976e-46a45a5a996f' },
  }],
}
