# OpenCDE compatibility

The workspace talks to servers that implement the buildingSMART **OpenCDE APIs**.
Everything runs in the browser: there is no proxy and no server of ours in the
path. The network layer is `src/lib/opencde/` (typed requests, `fetch` injected),
so a future server-side version can reuse it unchanged.

Specs used (read 2026-12-15):

| API | Branch | Link |
| --- | --- | --- |
| Foundation API 1.1 | `release_1_1` | https://github.com/buildingSMART/foundation-API/tree/release_1_1 |
| BCF API 3.0 | `release_3_0` | https://github.com/buildingSMART/BCF-API/tree/release_3_0 |
| Documents API 1.0 | `release_1_0` | https://github.com/buildingSMART/documents-API/tree/release_1_0 (`swagger.yaml` is the source of truth) |

## What is verified, and how

- **Tested against the spec only.** Unit tests (`src/lib/opencde/opencde.test.ts`)
  replay recorded fixtures copied from the spec examples
  (`src/lib/opencde/fixtures.ts`). No test touches the network.
- **Not yet tested against a live OpenCDE server.** The UI says so next to the
  connection. Update this line and the `VERIFIED` constant in
  `src/lib/opencde/status.ts` when a real server has been tried.
- **CORS.** A browser can only call a server that sends
  `Access-Control-Allow-Origin` for our origin (Foundation API §1.4 asks servers
  to). When a request fails before any HTTP status, the client repeats it with
  `mode: 'no-cors'`: if that opaque request goes through, the server is
  reachable and CORS is the blocker; if it fails too, the server is unreachable.
  The UI explains both plainly. Use the offline export/import instead.

## Foundation API 1.1

| Call | Used for |
| --- | --- |
| `GET {server}/foundation/versions` → `versions_GET` | Discovery: which APIs (`foundation`, `bcf`, `documents`) and their `api_base_url`. If `api_base_url` is missing we use `{server}/{api_id}/{version_id}`. |
| `GET {foundation}/auth` → `auth_GET` | `oauth2_auth_url`, `oauth2_token_url`, `supported_oauth2_flows`. |
| `GET {foundation}/current-user` → `user_GET` | Shows who is signed in; confirms the token. |

**Auth.** `authorization_code_grant` (RFC 6749 §4.1) in a popup, with PKCE
(S256) added — servers that ignore PKCE still work. If the server only lists
`implicit_grant`, we use `response_type=token`. The redirect URI is
`{origin}/opencde-callback.html` (served at `/opencde-callback` in production; the query is kept), a static page the opener reads and closes.
Token request: `POST oauth2_token_url`, form-encoded `grant_type`, `code`,
`redirect_uri`, `client_id`, `code_verifier`; when the user gives a client
secret it goes as HTTP Basic, as in `OAuth2Examples.md`. A user can also paste
an access token the server gave them. Tokens stay in `sessionStorage` (this
tab only). `resource_owner_password_credentials_grant` and dynamic client
registration are not used (we never handle passwords).

## BCF API 3.0

| Call | Used for |
| --- | --- |
| `GET {bcf}/projects` | Pick the project. |
| `GET {bcf}/projects/{id}/extensions` | Allowed `topic_type`, `topic_status`, `priority`, `labels`, `users`; values the server would reject are dropped before a push. |
| `GET {bcf}/projects/{id}/topics` → `topic_GET[]` | Pull. |
| `POST {bcf}/projects/{id}/topics` ← `topic_POST` | Push topics the server does not have (with our `guid`). |
| `GET {bcf}/projects/{id}/topics/{guid}/comments` → `comment_GET[]` | Pull comments. |
| `POST {bcf}/projects/{id}/topics/{guid}/comments` ← `comment_POST` | Push comments the server does not have. |

Mapping (`bcf-map.ts`): `topic_type`↔`topicType`, `topic_status`↔`status`,
`due_date`↔`dueDate`, `assigned_to`↔`assignedTo`, `creation_*`↔`creation*`,
`comment`↔`text`, `viewpoint_guid`↔`viewpointGuid`. Pull merges by GUID and
keeps comments added here that the server does not have yet. Existing topics
are not overwritten on the server (no `PUT`). **Viewpoints are not synced yet**
— use the BCF 3.0 zip for cameras.

## Documents API 1.0

Download (§3.2):

1. `POST {documents}/select-documents` with `{ callback: { url, expires_in }, server_context?, supported_file_extensions? }` → `{ select_documents_url, expires_in }`.
2. Open `select_documents_url` in a popup; the CDE redirects to our callback with `selected_documents_url` (or `user_cancelled_selection=true`).
3. `GET selected_documents_url` → `{ server_context, documents: DocumentVersion[] }`.
4. `GET links.document_version_download.url` for each → the bytes go into Files, in a folder named after the server.

Upload (§3.3):

1. `POST {documents}/upload-documents` with `{ callback, files: [{ file_name, session_file_id }] }` → `{ upload_ui_url, expires_in, max_size_in_bytes }`.
2. Open `upload_ui_url` in a popup; the CDE redirects with `upload_documents_url` (or `user_cancelled_upload=true`).
3. `POST upload_documents_url` with `{ files: [{ size_in_bytes, session_file_id }] }` → `{ documents_to_upload: [{ session_file_id, upload_file_parts[], upload_completion, upload_cancellation }] }`.
4. Each part: `http_method` to `url`, body = base64-decoded `multipart_form_data.prefix` + bytes `content_range_start..content_range_end` (inclusive) + `suffix`, `additional_headers.values`, `Authorization` only when `include_authorization`.
5. `POST upload_completion.url` (no body) → `DocumentVersion`. On a failed part, `POST upload_cancellation.url`.

## Without a server

- **BCF 3.0 zip** — already existed (`exportBcfZip(topics, '3.0')` in `src/lib/bcf.ts`); the OpenCDE panel offers it.
- **Documents manifest** — `buildDocumentsManifest()` in `manifest.ts`: a JSON file shaped like the `download-instructions` response (`{ server_context, documents: DocumentVersion[] }`) for one Files folder, with folder paths and ISO 19650 status in `display_information`. Links use `open-cde-documents://` placeholders because there is no server to resolve them.
