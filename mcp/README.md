# IFC Viewer Online — MCP server

[![npm](https://img.shields.io/npm/v/ifc-viewer-mcp?color=e11d48)](https://www.npmjs.com/package/ifc-viewer-mcp)
[![MCP](https://img.shields.io/badge/MCP-stdio-111827)](https://modelcontextprotocol.io)
[![License: MIT](https://img.shields.io/badge/license-MIT-3b82f6)](../LICENSE)

An [MCP](https://modelcontextprotocol.io) server that gives Claude and other AI assistants an **IFC/BIM toolkit with a 3D viewer**:
validate IFC files, check them against IDS, get a Health Score, and open models, technical drawings,
3D sketches and live digital twins in the free browser viewer at [www.ifcvieweronline.eu](https://www.ifcvieweronline.eu/).

Validation, IDS and DXF reading run **on your machine**: files are not uploaded anywhere. Free, no account, no API key.

Guide with examples: <https://www.ifcvieweronline.eu/blog/ifc-mcp-server-claude-bim-3d-viewer/>

## Install

Needs Node.js 20 or later.

**Claude Code**

```bash
claude mcp add ifc-viewer -- npx -y ifc-viewer-mcp
```

**Claude Desktop** — Settings → Developer → Edit config, then add:

```json
{
  "mcpServers": {
    "ifc-viewer": { "command": "npx", "args": ["-y", "ifc-viewer-mcp"] }
  }
}
```

**Cursor, VS Code, Windsurf, Cline and other clients** take the same `command` + `args`.

## Security

- Local reads: only `.ifc`, `.ifczip`, `.ifcxml` (models), `.ids`, `.xml` (IDS) and `.dxf`, `.dwg` (drawings), checked again after symlinks are resolved. No network (UNC) or device paths. File contents are never echoed in errors.
- `IFC_VIEWER_MCP_ROOTS`: confine local reads and writes to these folders (separated by `;` on Windows, `:` elsewhere).
- Writes: only `export_issues` writes, and only a new `.bcf`/`.bcfzip` file in an existing folder; an existing file is never overwritten.
- Answers are capped at about 1 MB of text; longer ones are cut with a note.
- Downloads and FIWARE brokers: public http(s) only. The host must resolve to public addresses; no redirects, 60 s timeout, body capped at 512 MB (32 MB for broker JSON).
- `IFC_VIEWER_MCP_ALLOW_PRIVATE=1`: allow localhost and private-network URLs, e.g. a FIWARE broker on your LAN.
- At most two heavy jobs (validation, IDS, summary, queries, takeoff, compare) run at once, to bound memory.
- The server speaks stdio. Do not expose it over the network without authentication.

## Tools

| Tool | What it does | Runs |
|---|---|---|
| `validate_ifc` | Health Score (0–100), issue counts, costliest rules, issues with fix guides | Local |
| `list_validation_rules` | Every rule with category, severity, standard | Local |
| `check_ids` | IFC against an IDS 1.0 file: pass/fail per specification, failing elements | Local |
| `ifc_summary` | Schema, header (application, author, date), project/site/building, units, georeference, storeys with element counts, top classes | Local |
| `query_elements` | Elements by class, GlobalId, storey or name: GUID, type, storey, materials, property sets, quantities; paged (max 500) | Local |
| `steel_takeoff` | Steel by profile and class: count, length (m), weight (kg) and totals; JSON or CSV | Local |
| `compare_ifc` | Two versions by GlobalId: added/removed/changed elements, churn %, per-class quantity deltas | Local |
| `export_issues` | Validation issues as CSV (text) or BCF 2.1 written to a new `.bcf`/`.bcfzip` file (never overwrites) | Local (writes) |
| `server_info` | Version, limits and settings in effect (no paths or secrets) | Local |
| `open_in_3d_viewer` | Link + `<iframe>` to view public IFC files in 3D (federated, on the map, isolated class, point clouds) | Browser |
| `find_feature` | How to do something in the viewer, in plain words and ten languages; link with the search box ready | Local |
| `read_gis_file` | GeoJSON, GeoPackage, Shapefile, CityJSON, CityGML: layers, fields, CRS, bounds, 2D or 3D | Local |
| `list_basemaps` | Official aerial photos and maps by country or by point, with ids and credits | Local |
| `open_gis_scene` | Several IFC models + several GIS layers on one 3D map, whole scene inside the link | Browser |
| `open_drawings` | Model with a floor plan cut beside it; drop DXF/PDF, calibrate, compare, export | Browser |
| `read_dxf` | Layers, entity counts, extents, units and texts of a DXF | Local |
| `open_3d_sketch` | 3D sketch studio for pen, touch and foldables | Browser |
| `list_digital_twins` | Live city twins (Barcelona, Helsinki, Tokyo) + twin builder | Browser |
| `read_fiware_entities` | NGSI-LD / NGSIv2 entities from a FIWARE broker as flat records | Local → broker |
| `search_port_library` | Port de Barcelona IFC object library (CC BY 4.0) | Local |

## Example prompts

- "Validate `C:/projects/tower/ARC.ifc` and tell me the three things that cost the most points."
- "Check `model.ifc` against `requirements.ids` and list the failing walls."
- "Open https://example.com/site.ifc on the map, seen from the top, and give me an embed for our wiki."
- "What layers are in `ground-floor.dxf`, and what rooms are labelled?"
- "Find a crane in the Port de Barcelona library and open it in 3D."
- "Show me a live digital twin of Barcelona."

## Develop

```bash
cd mcp
npm install
npm run build        # bundles the viewer's own validator and IDS engine into dist/index.js
node dist/index.js   # stdio
```

Tests run with the app's suite: `npx vitest run mcp/` from the repo root.
