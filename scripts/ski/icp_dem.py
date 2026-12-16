#!/usr/bin/env python3
"""Refine a splat's georeferencing against a DEM (T-385f).

Phone/360-camera GPS is good to a few metres horizontally but often 10 m+ off vertically.
This aligns the sparse SfM points (ground) to a DEM and updates georef.json.

Modes:
  vertical  (default) robust vertical shift only: iterative trimmed median of (DEM - point) heights.
            Needs only numpy.
  rigid     Open3D point-to-plane ICP (6-DoF) against the DEM surface, seeded with the vertical shift.

DEM sources:
  --dem file.tif         GeoTIFF in EPSG:25831 (rasterio); e.g. Copernicus GLO-30 warped with
                         gdalwarp -t_srs EPSG:25831
  --terrarium DIR --zoom Z   Terrarium PNG tiles DIR/Z/X/Y.png (height = R*256 + G + B/256 - 32768)

Points: COLMAP sparse/0/points3D.txt (or a PLY with x,y,z) in the splat-local frame described by
georef.json (i.e. the model aligned with gps.py --utm-out + model_aligner).
"""
from __future__ import annotations

import argparse
import math
import struct
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import georef as G  # noqa: E402


# ---------------------------------------------------------------- DEMs
class GridDEM:
    """Regular grid, north-up. heights[row, col]; cell centre (0,0) at (x0, y0) with y decreasing by row."""

    def __init__(self, heights, x0: float, y0: float, cell: float, nodata=None):
        import numpy as np

        self.h = np.asarray(heights, dtype=np.float64)
        if nodata is not None:
            self.h = np.where(self.h == nodata, np.nan, self.h)
        self.x0, self.y0, self.cell = x0, y0, cell

    def height(self, x, y):
        """Bilinear height at EPSG:25831 coords (arrays). NaN outside."""
        import numpy as np

        c = (np.asarray(x, dtype=np.float64) - self.x0) / self.cell
        r = (self.y0 - np.asarray(y, dtype=np.float64)) / self.cell
        rows, cols = self.h.shape
        c0 = np.floor(c).astype(int)
        r0 = np.floor(r).astype(int)
        ok = (c0 >= 0) & (r0 >= 0) & (c0 < cols - 1) & (r0 < rows - 1)
        c0c, r0c = np.clip(c0, 0, cols - 2), np.clip(r0, 0, rows - 2)
        fc, fr = c - c0c, r - r0c
        h = (self.h[r0c, c0c] * (1 - fc) * (1 - fr) + self.h[r0c, c0c + 1] * fc * (1 - fr)
             + self.h[r0c + 1, c0c] * (1 - fc) * fr + self.h[r0c + 1, c0c + 1] * fc * fr)
        return np.where(ok, h, np.nan)

    def surface_points(self, xmin, ymin, xmax, ymax):
        """DEM cell centres inside the bbox as an (N, 3) array."""
        import numpy as np

        rows, cols = self.h.shape
        c_lo = max(0, int((xmin - self.x0) / self.cell))
        c_hi = min(cols, int((xmax - self.x0) / self.cell) + 2)
        r_lo = max(0, int((self.y0 - ymax) / self.cell))
        r_hi = min(rows, int((self.y0 - ymin) / self.cell) + 2)
        rr, cc = np.mgrid[r_lo:r_hi, c_lo:c_hi]
        pts = np.stack([self.x0 + cc * self.cell, self.y0 - rr * self.cell, self.h[rr, cc]], axis=-1).reshape(-1, 3)
        return pts[~np.isnan(pts[:, 2])]

    @classmethod
    def from_geotiff(cls, path):
        try:
            import rasterio
        except ImportError:
            sys.exit("error: reading GeoTIFF needs rasterio (pip install rasterio)")
        with rasterio.open(path) as ds:
            if ds.crs is not None and ds.crs.to_epsg() not in (25831, None):
                sys.exit(f"error: DEM is EPSG:{ds.crs.to_epsg()}; warp it first: gdalwarp -t_srs EPSG:25831 in.tif out.tif")
            t = ds.transform
            if abs(abs(t.a) - abs(t.e)) > 1e-6 or t.b or t.d:
                sys.exit("error: DEM must be north-up with square cells")
            return cls(ds.read(1), t.c + t.a / 2, t.f + t.e / 2, t.a, ds.nodata)


class TerrariumDEM(GridDEM):
    """Terrarium tiles resampled onto an EPSG:25831 grid covering the requested bbox."""

    @classmethod
    def from_tiles(cls, folder, zoom: int, bbox, cell: float = 10.0):
        import numpy as np
        from PIL import Image
        import gps

        xmin, ymin, xmax, ymax = bbox
        xs = np.arange(xmin, xmax + cell, cell)
        ys = np.arange(ymax, ymin - cell, -cell)
        heights = np.full((len(ys), len(xs)), np.nan)
        cache: dict = {}
        n = 2 ** zoom
        for i, y in enumerate(ys):
            for j, x in enumerate(xs):
                lat, lon = gps.from_epsg25831(float(x), float(y))
                px = (lon + 180) / 360 * n * 256
                py = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n * 256
                tx, ty = int(px // 256), int(py // 256)
                key = (tx, ty)
                if key not in cache:
                    p = Path(folder) / str(zoom) / str(tx) / f"{ty}.png"
                    if not p.exists():
                        cache[key] = None
                    else:
                        rgb = np.asarray(Image.open(p).convert("RGB"), dtype=np.float64)
                        cache[key] = rgb[..., 0] * 256 + rgb[..., 1] + rgb[..., 2] / 256 - 32768
                tile = cache[key]
                if tile is not None:
                    heights[i, j] = tile[min(255, int(py % 256)), min(255, int(px % 256))]
        missing = int(np.isnan(heights).sum())
        if missing:
            print(f"warning: {missing} DEM samples without a tile (download z{zoom} tiles covering the bbox)")
        return cls(heights, float(xs[0]), float(ys[0]), cell)


# ---------------------------------------------------------------- points
def read_points(path):
    import numpy as np

    p = Path(path)
    if p.suffix.lower() == ".txt":  # COLMAP points3D.txt: ID X Y Z R G B ERROR TRACK...
        rows = [ln.split()[1:4] for ln in p.read_text(encoding="utf-8").splitlines() if ln and not ln.startswith("#")]
        return np.asarray(rows, dtype=np.float64)
    data = p.read_bytes()
    end = data.index(b"end_header") + len(b"end_header")
    end += 2 if data[end:end + 2] == b"\r\n" else 1
    header = data[:end].decode("ascii").splitlines()
    fmt = next(ln.split()[1] for ln in header if ln.startswith("format"))
    count, props, in_vertex = 0, [], False
    for ln in header:
        t = ln.split()
        if t[:2] == ["element", "vertex"]:
            count, in_vertex = int(t[2]), True
        elif t and t[0] == "element":
            in_vertex = False
        elif in_vertex and t and t[0] == "property":
            props.append((t[1], t[2]))
    idx = [next(i for i, (_, n) in enumerate(props) if n == k) for k in ("x", "y", "z")]
    if fmt == "ascii":
        lines = data[end:].decode("ascii").split("\n")[:count]
        return np.asarray([[float(ln.split()[i]) for i in idx] for ln in lines])
    codes = {"float": "f", "float32": "f", "double": "d", "float64": "d", "uchar": "B", "uint8": "B",
             "char": "b", "int8": "b", "short": "h", "int16": "h", "ushort": "H", "uint16": "H",
             "int": "i", "int32": "i", "uint": "I", "uint32": "I"}
    order = "<" if "little" in fmt else ">"
    dt = np.dtype([(n, order + codes[t]) for t, n in props])
    arr = np.frombuffer(data, dtype=dt, count=count, offset=end)
    return np.stack([arr["x"], arr["y"], arr["z"]], axis=-1).astype(np.float64)


def to_world(points_local, georef: dict):
    """Splat-local -> absolute EPSG:25831 (E, N, h)."""
    import numpy as np

    m = np.asarray(georef["matrix4x4"], dtype=np.float64).reshape(4, 4)
    pts = points_local @ m[:3, :3].T + m[:3, 3]
    return pts + np.asarray(georef["originENU"], dtype=np.float64)


def ground_filter(points, cell: float = 5.0):
    """Lowest point per XY cell (snow surface, drops lift cables/trees/people)."""
    import numpy as np

    keys = np.floor(points[:, :2] / cell).astype(np.int64)
    order = np.lexsort((points[:, 2], keys[:, 1], keys[:, 0]))
    k = keys[order]
    first = np.ones(len(k), dtype=bool)
    first[1:] = np.any(k[1:] != k[:-1], axis=1)
    return points[order][first]


# ---------------------------------------------------------------- alignment
def vertical_shift(points, dem, iters: int = 10, trim_sigma: float = 2.5):
    """Robust dz so that points + dz lie on the DEM. Returns (dz, rmse, n_used)."""
    import numpy as np

    h = dem.height(points[:, 0], points[:, 1])
    res = h - points[:, 2]
    res = res[~np.isnan(res)]
    if len(res) < 10:
        raise SystemExit("error: fewer than 10 points fall on the DEM; check origin/EPSG/DEM coverage")
    keep = res
    dz = float(np.median(res))
    for _ in range(iters):
        mad = float(np.median(np.abs(keep - dz))) * 1.4826 or 1e-6
        keep = res[np.abs(res - dz) < trim_sigma * max(mad, 0.05)]
        dz_new = float(np.median(keep))
        if abs(dz_new - dz) < 1e-4:
            dz = dz_new
            break
        dz = dz_new
    rmse = float(np.sqrt(np.mean((keep - dz) ** 2)))
    return dz, rmse, len(keep)


def rigid_icp(points, dem, init_dz: float, max_dist: float = 5.0, iters: int = 50):
    """Open3D point-to-plane ICP. Returns (4x4 numpy delta in absolute coords, rmse, fitness)."""
    try:
        import open3d as o3d
    except ImportError:
        raise SystemExit("error: --mode rigid needs open3d (pip install open3d)")
    import numpy as np

    lo, hi = points.min(axis=0), points.max(axis=0)
    target_pts = dem.surface_points(lo[0] - 50, lo[1] - 50, hi[0] + 50, hi[1] + 50)
    centre = points.mean(axis=0)  # work near zero for float precision
    src = o3d.geometry.PointCloud(o3d.utility.Vector3dVector(points - centre))
    tgt = o3d.geometry.PointCloud(o3d.utility.Vector3dVector(target_pts - centre))
    tgt.estimate_normals(o3d.geometry.KDTreeSearchParamHybrid(radius=dem.cell * 3, max_nn=30))
    tgt.orient_normals_to_align_with_direction([0, 0, 1])
    init = np.eye(4)
    init[2, 3] = init_dz
    reg = o3d.pipelines.registration.registration_icp(
        src, tgt, max_dist, init, o3d.pipelines.registration.TransformationEstimationPointToPlane(),
        o3d.pipelines.registration.ICPConvergenceCriteria(max_iteration=iters))
    t = np.asarray(reg.transformation)
    back, fwd = np.eye(4), np.eye(4)
    back[:3, 3], fwd[:3, 3] = -centre, centre
    return fwd @ t @ back, float(reg.inlier_rmse), float(reg.fitness)


def local_delta(delta_abs, origin):
    """Express an absolute-frame rigid delta in the local frame (origin subtracted)."""
    import numpy as np

    o = np.eye(4)
    o[:3, 3] = origin
    oi = np.eye(4)
    oi[:3, 3] = -np.asarray(origin, dtype=np.float64)
    return oi @ delta_abs @ o


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("points", help="sparse/0/points3D.txt or a PLY in the splat-local frame")
    ap.add_argument("--georef", default="georef.json")
    src = ap.add_mutually_exclusive_group(required=True)
    src.add_argument("--dem", help="GeoTIFF DEM in EPSG:25831")
    src.add_argument("--terrarium", help="folder with Terrarium tiles Z/X/Y.png")
    ap.add_argument("--zoom", type=int, default=14)
    ap.add_argument("--mode", choices=("vertical", "rigid"), default="vertical")
    ap.add_argument("--ground-cell", type=float, default=5.0, help="lowest point per N m cell (0 = no filter)")
    ap.add_argument("--max-dist", type=float, default=5.0, help="ICP correspondence distance (m)")
    ap.add_argument("--dry-run", action="store_true", help="report only, do not write georef.json")
    a = ap.parse_args(argv)

    import numpy as np

    georef = G.load(a.georef)
    if georef.get("epsg") != 25831:
        sys.exit("error: icp_dem.py expects georef.json in EPSG:25831")
    pts = to_world(read_points(a.points), georef)
    if a.ground_cell > 0:
        pts = ground_filter(pts, a.ground_cell)
    if a.dem:
        dem = GridDEM.from_geotiff(a.dem)
    else:
        lo, hi = pts.min(axis=0), pts.max(axis=0)
        dem = TerrariumDEM.from_tiles(a.terrarium, a.zoom, (lo[0] - 60, lo[1] - 60, hi[0] + 60, hi[1] + 60))
    dz, rmse, used = vertical_shift(pts, dem)
    print(f"vertical shift: {dz:+.2f} m  RMSE after: {rmse:.2f} m  ({used}/{len(pts)} ground points)")
    delta_abs = np.eye(4)
    delta_abs[2, 3] = dz
    step = {"step": "icp_dem", "mode": a.mode, "dem": a.dem or f"terrarium z{a.zoom}",
            "verticalShift": round(dz, 3), "rmse": round(rmse, 3), "points": used}
    if a.mode == "rigid":
        delta_abs, rmse_r, fit = rigid_icp(pts, dem, dz, a.max_dist)
        step.update(rmse=round(rmse_r, 3), fitness=round(fit, 3),
                    translation=[round(float(v), 3) for v in delta_abs[:3, 3]])
        print(f"rigid ICP: translation {delta_abs[:3, 3].round(2).tolist()} m  RMSE {rmse_r:.2f} m  fitness {fit:.2f}")
    if a.dry_run:
        return
    delta = local_delta(delta_abs, georef["originENU"])
    G.save(a.georef, G.premultiply(georef, delta.reshape(-1).tolist(), step))
    print(f"updated {a.georef}")


if __name__ == "__main__":
    main()
