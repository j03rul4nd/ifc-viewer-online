#!/usr/bin/env python3
"""GPS for ski footage (T-385c).

Sources:
  * Insta360 .insv/.insp (embedded track): exiftool -j -n -ee -G3 -api largefilesupport=1 <file>
  * iPhone HEIC/JPEG: per-image EXIF GPS (exiftool -j -n -G3)
  * phone GPX logger (backup for X4 and for the Osmo Pocket 3, which has no GPS)

Outputs a COLMAP reference file for `colmap model_aligner`:
  ref_images.txt      "<image name> <lat> <lon> <alt>"  (use --ref_is_gps 1)
  ref_images_utm.txt  "<image name> <E> <N> <h>"        EPSG:25831 (use --ref_is_gps 0)

Frame time per image comes from frames.py names: f_00012.jpg (index, needs --fps) or
f_00012_t0012.500.jpg (seconds into the video). Split views (<frame>_v3.jpg) share the frame time.
"""
from __future__ import annotations

import argparse
import bisect
import json
import math
import re
import shutil
import subprocess
import sys
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path
from typing import NamedTuple, Optional


class TrackPoint(NamedTuple):
    t: float  # UTC epoch seconds
    lat: float
    lon: float
    alt: float


# ---------------------------------------------------------------- time parsing
_DT_RE = re.compile(r"(\d{4})[:\-](\d{2})[:\-](\d{2})[ T](\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)\s*(Z|[+\-]\d{2}:?\d{2})?")


def parse_time(s: str) -> float:
    """EXIF ('2026:01:20 10:15:03.5Z') or ISO ('2026-01-20T10:15:03Z') -> UTC epoch seconds.
    Strings without zone are treated as UTC."""
    m = _DT_RE.search(s.strip())
    if not m:
        raise ValueError(f"unparseable time: {s!r}")
    y, mo, d, h, mi, sec, tz = m.groups()
    whole = int(float(sec))
    frac = float(sec) - whole
    dt = datetime(int(y), int(mo), int(d), int(h), int(mi), whole, tzinfo=timezone.utc)
    t = dt.timestamp() + frac
    if tz and tz != "Z":
        sign = 1 if tz[0] == "+" else -1
        digits = tz[1:].replace(":", "")
        t -= sign * (int(digits[:2]) * 3600 + int(digits[2:]) * 60)
    return t


# ---------------------------------------------------------------- parsers
def parse_gpx(text: str) -> list[TrackPoint]:
    root = ET.fromstring(text)
    pts = []
    for el in root.iter():
        if el.tag.split("}")[-1] not in ("trkpt", "rtept", "wpt"):
            continue
        t = alt = None
        for c in el:
            name = c.tag.split("}")[-1]
            if name == "time" and c.text:
                t = parse_time(c.text)
            elif name == "ele" and c.text:
                alt = float(c.text)
        if t is not None:
            pts.append(TrackPoint(t, float(el.get("lat")), float(el.get("lon")), alt if alt is not None else 0.0))
    pts.sort(key=lambda p: p.t)
    return pts


def _num(v) -> Optional[float]:
    if v is None:
        return None
    if isinstance(v, (int, float)):
        return float(v)
    m = re.search(r"-?\d+(?:\.\d+)?", str(v))
    return float(m.group()) if m else None


def parse_exiftool_json(data) -> list[TrackPoint]:
    """Parse `exiftool -j -n -ee -G3` output. Embedded samples come grouped as Doc1:, Doc2:, ...;
    a still image has its tags under Main: (or no group). Returns points sorted by time."""
    if isinstance(data, str):
        data = json.loads(data)
    pts = []
    for entry in data:
        groups: dict[str, dict] = {}
        for k, v in entry.items():
            g, _, tag = k.rpartition(":")
            groups.setdefault(g or "Main", {})[tag] = v
        for tags in groups.values():
            lat, lon = _num(tags.get("GPSLatitude")), _num(tags.get("GPSLongitude"))
            if lat is None or lon is None:
                continue
            if str(tags.get("GPSLatitudeRef", "N")).upper().startswith("S") and lat > 0:
                lat = -lat
            if str(tags.get("GPSLongitudeRef", "E")).upper().startswith("W") and lon > 0:
                lon = -lon
            ts = tags.get("GPSDateTime") or tags.get("DateTimeOriginal") or tags.get("SubSecDateTimeOriginal")
            if ts is None:
                continue
            alt = _num(tags.get("GPSAltitude")) or 0.0
            if str(tags.get("GPSAltitudeRef", "0")) in ("1", "Below Sea Level"):
                alt = -alt
            pts.append(TrackPoint(parse_time(str(ts)), lat, lon, alt))
    pts.sort(key=lambda p: p.t)
    return pts


def parse_exiftool_images(data) -> dict[str, TrackPoint]:
    """Per-image GPS (iPhone photos): {FileName: TrackPoint}."""
    if isinstance(data, str):
        data = json.loads(data)
    out = {}
    for entry in data:
        name = next((v for k, v in entry.items() if k.endswith("FileName")), None) or Path(entry.get("SourceFile", "")).name
        pts = parse_exiftool_json([entry])
        if name and pts:
            out[name] = pts[0]
    return out


def run_exiftool(paths: list[str], embedded: bool) -> list:
    if shutil.which("exiftool") is None:
        sys.exit("error: 'exiftool' not found on PATH (https://exiftool.org, rename exiftool(-k).exe to exiftool.exe).")
    cmd = ["exiftool", "-j", "-n", "-G3", "-api", "largefilesupport=1"]
    if embedded:
        cmd.append("-ee")
    res = subprocess.run(cmd + paths, capture_output=True, text=True, encoding="utf-8")
    if res.returncode not in (0, 1) or not res.stdout.strip():
        sys.exit(f"exiftool failed: {res.stderr.strip()}")
    return json.loads(res.stdout)


# ---------------------------------------------------------------- interpolation
def interpolate(track: list[TrackPoint], t: float, max_gap: float = 5.0) -> Optional[TrackPoint]:
    """Linear interpolation at time t. None outside the track or across gaps > max_gap seconds."""
    if not track:
        return None
    times = [p.t for p in track]
    if t < times[0] or t > times[-1]:
        return None
    i = bisect.bisect_left(times, t)
    if times[i] == t:
        return track[i]
    a, b = track[i - 1], track[i]
    if b.t - a.t > max_gap:
        return None
    f = (t - a.t) / (b.t - a.t)
    return TrackPoint(t, a.lat + f * (b.lat - a.lat), a.lon + f * (b.lon - a.lon), a.alt + f * (b.alt - a.alt))


_FRAME_RE = re.compile(r"^f_(\d+)(?:_t(\d+(?:\.\d+)?))?")


def frame_time(name: str, fps: Optional[float]) -> float:
    """Seconds into the video for a frames.py image name (split views share the frame's time)."""
    m = _FRAME_RE.match(Path(name).stem)
    if not m:
        raise ValueError(f"not a frames.py frame name: {name}")
    if m.group(2) is not None:
        return float(m.group(2))
    if not fps:
        raise ValueError("--fps is required for index-named frames")
    return (int(m.group(1)) - 1) / fps  # ffmpeg %05d starts at 1


def frame_positions(names, track, video_start_epoch: float, clock_offset: float, fps=None, max_gap=5.0):
    """{name: TrackPoint}. Track time = video_start_epoch + frame_time + clock_offset."""
    out = {}
    for n in names:
        p = interpolate(track, video_start_epoch + frame_time(n, fps) + clock_offset, max_gap)
        if p is not None:
            out[n] = p
    return out


# ---------------------------------------------------------------- geodesy
def haversine_m(lat1, lon1, lat2, lon2) -> float:
    r = 6371008.8
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(h))


_A = 6378137.0
_F = 1 / 298.257222101  # GRS80 (ETRS89); differs from WGS84 by < 0.1 mm here


def utm_forward(lat: float, lon: float, zone: int = 31) -> tuple[float, float]:
    """Geodetic -> UTM (Krueger series, Karney 2011, 6th order; sub-mm inside the zone). Northern hemisphere."""
    n = _F / (2 - _F)
    a_hat = _A / (1 + n) * (1 + n ** 2 / 4 + n ** 4 / 64 + n ** 6 / 256)
    alpha = [
        n / 2 - 2 * n ** 2 / 3 + 5 * n ** 3 / 16 + 41 * n ** 4 / 180 - 127 * n ** 5 / 288 + 7891 * n ** 6 / 37800,
        13 * n ** 2 / 48 - 3 * n ** 3 / 5 + 557 * n ** 4 / 1440 + 281 * n ** 5 / 630 - 1983433 * n ** 6 / 1935360,
        61 * n ** 3 / 240 - 103 * n ** 4 / 140 + 15061 * n ** 5 / 26880 + 167603 * n ** 6 / 181440,
        49561 * n ** 4 / 161280 - 179 * n ** 5 / 168 + 6601661 * n ** 6 / 7257600,
        34729 * n ** 5 / 80640 - 3418889 * n ** 6 / 1995840,
        212378941 * n ** 6 / 319334400,
    ]
    e = math.sqrt(_F * (2 - _F))
    phi = math.radians(lat)
    lam = math.radians(lon - (zone * 6 - 183))
    t = math.sinh(math.atanh(math.sin(phi)) - e * math.atanh(e * math.sin(phi)))
    xi_p = math.atan2(t, math.cos(lam))
    eta_p = math.atanh(math.sin(lam) / math.sqrt(1 + t * t))
    xi, eta = xi_p, eta_p
    for j, aj in enumerate(alpha, start=1):
        xi += aj * math.sin(2 * j * xi_p) * math.cosh(2 * j * eta_p)
        eta += aj * math.cos(2 * j * xi_p) * math.sinh(2 * j * eta_p)
    k0 = 0.9996
    return 500000.0 + k0 * a_hat * eta, k0 * a_hat * xi


def utm_inverse(easting: float, northing: float, zone: int = 31) -> tuple[float, float]:
    """UTM -> geodetic (lat, lon) degrees, inverse Krueger series (Karney 2011). Northern hemisphere."""
    n = _F / (2 - _F)
    a_hat = _A / (1 + n) * (1 + n ** 2 / 4 + n ** 4 / 64 + n ** 6 / 256)
    beta = [
        n / 2 - 2 * n ** 2 / 3 + 37 * n ** 3 / 96 - n ** 4 / 360 - 81 * n ** 5 / 512 + 96199 * n ** 6 / 604800,
        n ** 2 / 48 + n ** 3 / 15 - 437 * n ** 4 / 1440 + 46 * n ** 5 / 105 - 1118711 * n ** 6 / 3870720,
        17 * n ** 3 / 480 - 37 * n ** 4 / 840 - 209 * n ** 5 / 4480 + 5569 * n ** 6 / 90720,
        4397 * n ** 4 / 161280 - 11 * n ** 5 / 504 - 830251 * n ** 6 / 7257600,
        4583 * n ** 5 / 161280 - 108847 * n ** 6 / 3991680,
        20648693 * n ** 6 / 638668800,
    ]
    k0 = 0.9996
    xi = northing / (k0 * a_hat)
    eta = (easting - 500000.0) / (k0 * a_hat)
    xi_p, eta_p = xi, eta
    for j, bj in enumerate(beta, start=1):
        xi_p -= bj * math.sin(2 * j * xi) * math.cosh(2 * j * eta)
        eta_p -= bj * math.cos(2 * j * xi) * math.sinh(2 * j * eta)
    tau_p = math.sin(xi_p) / math.sqrt(math.sinh(eta_p) ** 2 + math.cos(xi_p) ** 2)
    lam = math.atan2(math.sinh(eta_p), math.cos(xi_p))
    e = math.sqrt(_F * (2 - _F))
    tau = tau_p
    for _ in range(10):  # Newton on tau (Karney eq. 19-21)
        sigma = math.sinh(e * math.atanh(e * tau / math.sqrt(1 + tau * tau)))
        tp = tau * math.sqrt(1 + sigma * sigma) - sigma * math.sqrt(1 + tau * tau)
        d = (tau_p - tp) / math.sqrt(1 + tp * tp) * (1 + (1 - e * e) * tau * tau) / ((1 - e * e) * math.sqrt(1 + tau * tau))
        tau += d
        if abs(d) < 1e-14:
            break
    return math.degrees(math.atan(tau)), math.degrees(lam) + (zone * 6 - 183)


def from_epsg25831(easting: float, northing: float) -> tuple[float, float]:
    """EPSG:25831 -> (lat, lon). pyproj when installed, built-in series otherwise."""
    try:
        from pyproj import Transformer
    except ImportError:
        return utm_inverse(easting, northing, 31)
    tr = _TRANSFORMERS.get("inv25831")
    if tr is None:
        tr = _TRANSFORMERS["inv25831"] = Transformer.from_crs("EPSG:25831", "EPSG:4326", always_xy=True)
    lon, lat = tr.transform(easting, northing)
    return lat, lon


def to_epsg25831(lat: float, lon: float) -> tuple[float, float]:
    """ETRS89 / UTM 31N. Uses pyproj when installed, built-in series otherwise."""
    try:
        from pyproj import Transformer
    except ImportError:
        return utm_forward(lat, lon, 31)
    tr = _TRANSFORMERS.get("25831")
    if tr is None:
        tr = _TRANSFORMERS["25831"] = Transformer.from_crs("EPSG:4326", "EPSG:25831", always_xy=True)
    return tr.transform(lon, lat)


_TRANSFORMERS: dict = {}


# ---------------------------------------------------------------- writers
def format_ref_images(positions: dict, utm: bool = False, origin=(0.0, 0.0, 0.0)) -> str:
    """COLMAP model_aligner reference file. With utm=True coordinates are EPSG:25831 minus `origin`
    (keeps the model near zero so float32 training stays precise)."""
    lines = []
    for name in sorted(positions):
        p = positions[name]
        if utm:
            e, nn = to_epsg25831(p.lat, p.lon)
            lines.append(f"{name} {e - origin[0]:.3f} {nn - origin[1]:.3f} {p.alt - origin[2]:.3f}")
        else:
            lines.append(f"{name} {p.lat:.9f} {p.lon:.9f} {p.alt:.3f}")
    return "\n".join(lines) + ("\n" if lines else "")


# ---------------------------------------------------------------- CLI
def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--images", required=True, help="folder with frames / photos used by COLMAP")
    src = ap.add_mutually_exclusive_group(required=True)
    src.add_argument("--insv", help=".insv/.insp/.mp4 with an embedded GPS track (exiftool -ee)")
    src.add_argument("--gpx", help="GPX track (phone logger)")
    src.add_argument("--track-json", help="saved `exiftool -j -n -ee -G3` output")
    src.add_argument("--photo-exif", action="store_true", help="images carry their own EXIF GPS (iPhone)")
    ap.add_argument("--video-start", help="UTC time of first video frame, e.g. 2026-01-20T10:15:03Z")
    ap.add_argument("--clock-offset", type=float, default=0.0, help="seconds added to frame times (track - camera)")
    ap.add_argument("--fps", type=float, help="fps used by frames.py extract (index-named frames)")
    ap.add_argument("--max-gap", type=float, default=5.0, help="max seconds between track points to interpolate")
    ap.add_argument("--out", default="ref_images.txt")
    ap.add_argument("--utm-out", default="ref_images_utm.txt", help="EPSG:25831 copy minus origin ('' to skip)")
    ap.add_argument("--utm-origin", nargs=3, type=float, metavar=("E", "N", "H"),
                    help="local origin in EPSG:25831 (default: first image rounded to 100 m / 10 m)")
    a = ap.parse_args(argv)

    img_dir = Path(a.images)
    names = sorted(p.name for p in img_dir.iterdir() if p.suffix.lower() in (".jpg", ".jpeg", ".png", ".heic"))
    if a.photo_exif:
        positions = parse_exiftool_images(run_exiftool([str(img_dir / n) for n in names], embedded=False))
    else:
        if a.gpx:
            track = parse_gpx(Path(a.gpx).read_text(encoding="utf-8"))
        elif a.track_json:
            track = parse_exiftool_json(Path(a.track_json).read_text(encoding="utf-8"))
        else:
            track = parse_exiftool_json(run_exiftool([a.insv], embedded=True))
        if not track:
            sys.exit("error: no GPS points found (was the phone/remote linked while recording?)")
        start = parse_time(a.video_start) if a.video_start else track[0].t
        positions = frame_positions(names, track, start, a.clock_offset, a.fps, a.max_gap)
    Path(a.out).write_text(format_ref_images(positions), encoding="utf-8")
    if a.utm_out and positions:
        if a.utm_origin:
            origin = tuple(a.utm_origin)
        else:
            first = positions[sorted(positions)[0]]
            e0, n0 = to_epsg25831(first.lat, first.lon)
            origin = (round(e0, -2), round(n0, -2), round(first.alt, -1))
        Path(a.utm_out).write_text(format_ref_images(positions, utm=True, origin=origin), encoding="utf-8")
        print(f"local origin EPSG:25831 {origin[0]:.1f} {origin[1]:.1f} {origin[2]:.1f} (pass to georef.py --origin)")
    print(f"{len(positions)}/{len(names)} images georeferenced -> {a.out}")


if __name__ == "__main__":
    main()
