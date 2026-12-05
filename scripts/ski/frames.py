#!/usr/bin/env python3
"""Frame extraction for ski footage (T-385b).

Subcommands:
  extract  ffmpeg frame extraction, by time (fps) or by travelled distance (GPX speed)
  blur     move blurry frames aside by Laplacian variance
  split    equirectangular frames -> N perspective views (+ nadir mask)
  mask     write nadir/operator masks for existing perspective views

Heavy dependencies (numpy, Pillow, ffmpeg) are loaded lazily so --help always works.
"""
from __future__ import annotations

import argparse
import math
import shutil
import subprocess
import sys
from pathlib import Path

IMG_EXT = (".jpg", ".jpeg", ".png")


# ---------------------------------------------------------------- projection math
def rotation_matrix(yaw_deg: float, pitch_deg: float):
    """Camera-to-world rotation. World: x right, y up, z forward (yaw=0 looks at the equirect centre).
    Positive yaw turns right, positive pitch looks up."""
    import numpy as np

    y, p = math.radians(yaw_deg), math.radians(pitch_deg)
    ry = np.array([[math.cos(y), 0, math.sin(y)], [0, 1, 0], [-math.sin(y), 0, math.cos(y)]])
    rx = np.array([[1, 0, 0], [0, math.cos(p), math.sin(p)], [0, -math.sin(p), math.cos(p)]])
    return ry @ rx


def perspective_rays(width: int, height: int, fov_deg: float, yaw_deg: float, pitch_deg: float):
    """Unit world-space rays (H, W, 3) for a pinhole camera with horizontal FOV fov_deg.
    Image v grows downward; camera y is up."""
    import numpy as np

    f = 0.5 * width / math.tan(math.radians(fov_deg) / 2)
    u = np.arange(width) + 0.5 - width / 2
    v = np.arange(height) + 0.5 - height / 2
    uu, vv = np.meshgrid(u, v)
    d = np.stack([uu / f, -vv / f, np.ones_like(uu)], axis=-1)
    d /= np.linalg.norm(d, axis=-1, keepdims=True)
    return d @ rotation_matrix(yaw_deg, pitch_deg).T


def rays_to_equirect_uv(rays, eq_w: int, eq_h: int):
    """World rays -> continuous equirect pixel coords (x, y). lon=0 at centre column, lat=+90 at top row."""
    import numpy as np

    lon = np.arctan2(rays[..., 0], rays[..., 2])
    lat = np.arcsin(np.clip(rays[..., 1], -1, 1))
    x = (lon / (2 * math.pi) + 0.5) * eq_w - 0.5
    y = (0.5 - lat / math.pi) * eq_h - 0.5
    return x, y


def equirect_to_perspective(eq, out_w: int, out_h: int, fov_deg: float, yaw_deg: float, pitch_deg: float):
    """Bilinear-sample a perspective view from an equirect image array (H, W[, C])."""
    import numpy as np

    eq_h, eq_w = eq.shape[:2]
    x, y = rays_to_equirect_uv(perspective_rays(out_w, out_h, fov_deg, yaw_deg, pitch_deg), eq_w, eq_h)
    x0 = np.floor(x).astype(int)
    y0 = np.floor(y).astype(int)
    fx, fy = x - x0, y - y0
    if eq.ndim == 3:
        fx, fy = fx[..., None], fy[..., None]
    xa, xb = x0 % eq_w, (x0 + 1) % eq_w
    ya, yb = np.clip(y0, 0, eq_h - 1), np.clip(y0 + 1, 0, eq_h - 1)
    src = eq.astype(np.float64)
    out = (src[ya, xa] * (1 - fx) * (1 - fy) + src[ya, xb] * fx * (1 - fy)
           + src[yb, xa] * (1 - fx) * fy + src[yb, xb] * fx * fy)
    if np.issubdtype(eq.dtype, np.integer):
        return np.clip(np.rint(out), 0, np.iinfo(eq.dtype).max).astype(eq.dtype)
    return out


def view_layout(n_views: int, pitch_deg: float = 0.0):
    """N yaw angles evenly spaced around the horizon at the given pitch."""
    return [(i * 360.0 / n_views, pitch_deg) for i in range(n_views)]


def nadir_mask(out_w: int, out_h: int, fov_deg: float, yaw_deg: float, pitch_deg: float, nadir_deg: float):
    """uint8 mask (255 keep, 0 ignore) removing rays within nadir_deg of straight down (stick/operator)."""
    import numpy as np

    rays = perspective_rays(out_w, out_h, fov_deg, yaw_deg, pitch_deg)
    angle_from_down = np.degrees(np.arccos(np.clip(-rays[..., 1], -1, 1)))
    return np.where(angle_from_down < nadir_deg, 0, 255).astype(np.uint8)


# ---------------------------------------------------------------- blur
def laplacian_variance(gray) -> float:
    """Variance of the 4-neighbour Laplacian (no OpenCV required)."""
    import numpy as np

    g = gray.astype(np.float64)
    lap = -4 * g[1:-1, 1:-1] + g[:-2, 1:-1] + g[2:, 1:-1] + g[1:-1, :-2] + g[1:-1, 2:]
    return float(lap.var())


def _list_images(folder: Path):
    return sorted(p for p in folder.iterdir() if p.suffix.lower() in IMG_EXT)


# ---------------------------------------------------------------- distance sampling
def distance_sample_times(times, dists, step_m: float):
    """Given cumulative distance along the track (m) at times (s), return the times every step_m metres."""
    out, target = [], 0.0
    for i in range(1, len(times)):
        d0, d1 = dists[i - 1], dists[i]
        while target <= d1:
            if d1 == d0:
                out.append(times[i - 1])
            else:
                out.append(times[i - 1] + (target - d0) / (d1 - d0) * (times[i] - times[i - 1]))
            target += step_m
    return out


def _require(tool: str):
    if shutil.which(tool) is None:
        sys.exit(f"error: '{tool}' not found on PATH. Install it and retry (see scripts/ski/README.md).")


# ---------------------------------------------------------------- commands
def cmd_extract(a):
    _require("ffmpeg")
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    if a.gpx:
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        import gps

        pts = gps.parse_gpx(Path(a.gpx).read_text(encoding="utf-8"))
        times, dists, acc = [], [], 0.0
        for i, p in enumerate(pts):
            if i:
                acc += gps.haversine_m(pts[i - 1].lat, pts[i - 1].lon, p.lat, p.lon)
            # seconds into the video for this GPX point
            times.append(p.t + a.clock_offset - a.video_start_epoch)
            dists.append(acc)
        ts = [t for t in distance_sample_times(times, dists, a.step_m) if t >= 0]
        print(f"{len(ts)} frames at one per {a.step_m} m")
        for i, t in enumerate(ts):
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-ss", f"{t:.3f}", "-i", a.video,
                            "-frames:v", "1", "-q:v", "2", str(out / f"f_{i:05d}_t{t:09.3f}.jpg")], check=True)
    else:
        subprocess.run(["ffmpeg", "-loglevel", "error", "-i", a.video, "-vf", f"fps={a.fps}",
                        "-q:v", "2", str(out / "f_%05d.jpg")], check=True)
    print(f"frames written to {out}")


def cmd_blur(a):
    import numpy as np
    from PIL import Image

    folder = Path(a.folder)
    rej = folder / "_blurry"
    scores = []
    for p in _list_images(folder):
        with Image.open(p) as im:
            im = im.convert("L")
            im.thumbnail((a.max_side, a.max_side))
            scores.append((p, laplacian_variance(np.asarray(im))))
    if not scores:
        sys.exit("no images found")
    thr = a.threshold if a.threshold is not None else float(np.percentile([s for _, s in scores], a.percentile))
    dropped = 0
    for p, s in scores:
        if s < thr:
            dropped += 1
            if not a.dry_run:
                rej.mkdir(exist_ok=True)
                p.rename(rej / p.name)
    print(f"threshold {thr:.1f}: dropped {dropped}/{len(scores)}{' (dry run)' if a.dry_run else ''}")


def cmd_split(a):
    import numpy as np
    from PIL import Image

    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    views = view_layout(a.views, a.pitch)
    py360convert = None
    if not a.builtin:
        try:
            import py360convert  # optional, faster
        except ImportError:
            py360convert = None
    for p in _list_images(Path(a.folder)):
        eq = np.asarray(Image.open(p).convert("RGB"))
        for k, (yaw, pitch) in enumerate(views):
            if py360convert is not None:
                img = py360convert.e2p(eq, (a.fov, a.fov), yaw if yaw <= 180 else yaw - 360, pitch, (a.size, a.size))
            else:
                img = equirect_to_perspective(eq, a.size, a.size, a.fov, yaw, pitch)
            Image.fromarray(np.asarray(img, dtype=np.uint8)).save(out / f"{p.stem}_v{k}.jpg", quality=95)
    if a.nadir_deg > 0:
        write_masks(out, views, a.size, a.fov, a.nadir_deg)
    print(f"{len(views)} views per frame written to {out}")


def write_masks(out: Path, views, size, fov, nadir_deg):
    """COLMAP mask convention: masks/<image name>.png, 0 = ignore."""
    from PIL import Image

    mdir = out / "masks"
    mdir.mkdir(exist_ok=True)
    per_view = [Image.fromarray(nadir_mask(size, size, fov, y, p, nadir_deg)) for y, p in views]
    for img in _list_images(out):
        k = int(img.stem.rsplit("_v", 1)[1])
        per_view[k].save(mdir / f"{img.name}.png")


def cmd_mask(a):
    write_masks(Path(a.folder), view_layout(a.views, a.pitch), a.size, a.fov, a.nadir_deg)
    print("masks written")


def build_parser():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    e = sp.add_parser("extract", help="extract frames with ffmpeg")
    e.add_argument("video")
    e.add_argument("--out", required=True)
    e.add_argument("--fps", type=float, default=2.0, help="time-based rate (default 2)")
    e.add_argument("--gpx", help="GPX track: sample by travelled distance instead of time")
    e.add_argument("--step-m", type=float, default=1.0, help="metres between frames with --gpx")
    e.add_argument("--video-start-epoch", type=float, default=0.0,
                   help="UTC epoch seconds of the first video frame (camera clock)")
    e.add_argument("--clock-offset", type=float, default=0.0,
                   help="seconds added to GPX times to match the camera clock")
    e.set_defaults(fn=cmd_extract)
    b = sp.add_parser("blur", help="move blurry frames to _blurry/")
    b.add_argument("folder")
    b.add_argument("--threshold", type=float, help="absolute Laplacian variance threshold")
    b.add_argument("--percentile", type=float, default=15, help="drop the lowest N%% when no threshold")
    b.add_argument("--max-side", type=int, default=1024)
    b.add_argument("--dry-run", action="store_true")
    b.set_defaults(fn=cmd_blur)
    for name, fn, hlp in (("split", cmd_split, "equirect -> perspective views"),
                          ("mask", cmd_mask, "nadir masks only")):
        s = sp.add_parser(name, help=hlp)
        s.add_argument("folder")
        if name == "split":
            s.add_argument("--out", required=True)
            s.add_argument("--builtin", action="store_true", help="force numpy projection even if py360convert exists")
        s.add_argument("--views", type=int, default=8)
        s.add_argument("--fov", type=float, default=90.0)
        s.add_argument("--pitch", type=float, default=0.0)
        s.add_argument("--size", type=int, default=1600)
        s.add_argument("--nadir-deg", type=float, default=30.0, help="mask rays within N deg of nadir (0 = off)")
        s.set_defaults(fn=fn)
    return ap


def main(argv=None):
    a = build_parser().parse_args(argv)
    a.fn(a)


if __name__ == "__main__":
    main()
