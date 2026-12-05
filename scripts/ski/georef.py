#!/usr/bin/env python3
"""georef.json for a trained splat (T-385e).

Schema:
  {
    "epsg": 25831,
    "originENU": [E, N, h],          # origin of the local frame, in EPSG:25831 metres (+ ellipsoidal/orthometric h)
    "matrix4x4": [16 numbers],       # row-major, splat-local coords -> local frame (x=East, y=North, z=Up), metres
    "provenance": {...}              # sources, tools, steps (appended by icp_dem.py)
  }

The local frame comes from gps.py --utm-out (EPSG:25831 minus origin) fed to
`colmap model_aligner --ref_is_gps 0`, so the matrix is usually identity, or the
similarity printed by model_aligner if the model was aligned elsewhere.
"""
from __future__ import annotations

import argparse
import json
import math
from datetime import datetime, timezone
from pathlib import Path

IDENTITY = [1.0, 0, 0, 0, 0, 1.0, 0, 0, 0, 0, 1.0, 0, 0, 0, 0, 1.0]


def quat_to_rot(qw, qx, qy, qz):
    n = math.sqrt(qw * qw + qx * qx + qy * qy + qz * qz)
    qw, qx, qy, qz = qw / n, qx / n, qy / n, qz / n
    return [
        [1 - 2 * (qy * qy + qz * qz), 2 * (qx * qy - qz * qw), 2 * (qx * qz + qy * qw)],
        [2 * (qx * qy + qz * qw), 1 - 2 * (qx * qx + qz * qz), 2 * (qy * qz - qx * qw)],
        [2 * (qx * qz - qy * qw), 2 * (qy * qz + qx * qw), 1 - 2 * (qx * qx + qy * qy)],
    ]


def compose(scale=1.0, rotation=None, translation=(0.0, 0.0, 0.0)):
    """Similarity x' = s R x + t as a row-major 4x4 list."""
    r = rotation or [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
    m = []
    for i in range(3):
        m += [scale * r[i][0], scale * r[i][1], scale * r[i][2], float(translation[i])]
    return m + [0.0, 0.0, 0.0, 1.0]


def matmul(a, b):
    """Row-major 4x4 product a @ b."""
    return [sum(a[i * 4 + k] * b[k * 4 + j] for k in range(4)) for i in range(4) for j in range(4)]


def apply(m, p):
    x, y, z = p
    return tuple(m[i * 4] * x + m[i * 4 + 1] * y + m[i * 4 + 2] * z + m[i * 4 + 3] for i in range(3))


def make_georef(origin, matrix=None, epsg=25831, provenance=None):
    return {
        "epsg": int(epsg),
        "originENU": [float(v) for v in origin],
        "matrix4x4": [float(v) for v in (matrix or IDENTITY)],
        "provenance": provenance or {},
    }


def premultiply(georef: dict, delta, step: dict):
    """Apply a correction in the local frame (delta @ matrix) and log the step."""
    out = dict(georef)
    out["matrix4x4"] = matmul(delta, georef["matrix4x4"])
    prov = dict(georef.get("provenance") or {})
    prov["steps"] = list(prov.get("steps", [])) + [step]
    out["provenance"] = prov
    return out


def load(path) -> dict:
    return json.loads(Path(path).read_text(encoding="utf-8"))


def save(path, georef: dict):
    Path(path).write_text(json.dumps(georef, indent=2) + "\n", encoding="utf-8")


def _read_matrix(path):
    vals = [float(v) for v in Path(path).read_text(encoding="utf-8").replace(",", " ").split()]
    if len(vals) == 12:
        vals += [0.0, 0.0, 0.0, 1.0]
    if len(vals) != 16:
        raise SystemExit(f"{path}: expected 12 or 16 numbers, got {len(vals)}")
    return vals


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", default="georef.json")
    ap.add_argument("--origin", nargs=3, type=float, required=True, metavar=("E", "N", "H"),
                    help="local origin in EPSG:25831 (printed by gps.py)")
    ap.add_argument("--epsg", type=int, default=25831)
    ap.add_argument("--matrix-file", help="text file with a row-major 3x4 or 4x4 matrix")
    ap.add_argument("--scale", type=float, default=1.0)
    ap.add_argument("--quat", nargs=4, type=float, metavar=("W", "X", "Y", "Z"))
    ap.add_argument("--translate", nargs=3, type=float, default=[0.0, 0.0, 0.0])
    ap.add_argument("--camera", default="", help="e.g. 'Insta360 X4', 'iPhone 15 Pro', 'DJI Osmo Pocket 3'")
    ap.add_argument("--gps-source", default="", help="e.g. 'insv embedded', 'GPX phone', 'EXIF', 'manual control points'")
    ap.add_argument("--note", default="")
    a = ap.parse_args(argv)
    if a.matrix_file:
        m = _read_matrix(a.matrix_file)
    else:
        m = compose(a.scale, quat_to_rot(*a.quat) if a.quat else None, a.translate)
    prov = {
        "created": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "camera": a.camera,
        "gpsSource": a.gps_source,
        "steps": [{"step": "model_aligner", "note": a.note}],
    }
    save(a.out, make_georef(a.origin, m, a.epsg, prov))
    print(f"wrote {a.out}")


if __name__ == "__main__":
    main()
