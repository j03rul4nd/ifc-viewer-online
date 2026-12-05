"""Synthetic tests for scripts/ski (no GPU, ffmpeg, exiftool or COLMAP needed)."""
import json
import math
import subprocess
import sys
from pathlib import Path

import numpy as np
import pytest

SKI = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SKI))

import frames  # noqa: E402
import georef  # noqa: E402
import gps  # noqa: E402
import icp_dem  # noqa: E402


# ---------------------------------------------------------------- frames
def test_centre_ray_maps_to_equirect_direction():
    w, h = 64, 64
    eq_w, eq_h = 3600, 1800
    for yaw, pitch in [(0, 0), (90, 0), (-45, 0), (180, 0), (30, 20), (0, -60)]:
        rays = frames.perspective_rays(w, h, 90, yaw, pitch)
        centre = (rays[31, 31] + rays[32, 32] + rays[31, 32] + rays[32, 31]) / 4
        x, y = frames.rays_to_equirect_uv(centre[None, :], eq_w, eq_h)
        lon = (x[0] + 0.5) / eq_w * 360 - 180
        lat = 90 - (y[0] + 0.5) / eq_h * 180
        exp_lon = ((yaw + 180) % 360) - 180
        assert abs(((lon - exp_lon + 180) % 360) - 180) < 0.5
        assert abs(lat - pitch) < 0.5


def test_perspective_fov_edges():
    rays = frames.perspective_rays(100, 100, 90, 0, 0)
    # left edge column ~ -45 deg, right edge ~ +45 deg (half-pixel inset)
    left = math.degrees(math.atan2(rays[50, 0, 0], rays[50, 0, 2]))
    right = math.degrees(math.atan2(rays[50, -1, 0], rays[50, -1, 2]))
    assert -45 < left < -44 and 44 < right < 45
    # image top looks up
    assert rays[0, 50, 1] > 0 > rays[-1, 50, 1]


def test_equirect_to_perspective_samples_longitude_bands():
    eq_w, eq_h = 720, 360
    lon = (np.arange(eq_w) + 0.5) / eq_w * 360 - 180
    eq = np.tile(((lon + 180) / 360 * 250).astype(np.uint8), (eq_h, 1))
    out = frames.equirect_to_perspective(eq, 32, 32, 60, 90, 0)  # looking at lon=+90
    expected = (90 + 180) / 360 * 250
    assert abs(float(out[16, 16]) - expected) < 2
    # rgb path keeps shape
    rgb = np.stack([eq] * 3, axis=-1)
    assert frames.equirect_to_perspective(rgb, 20, 10, 90, 0, 0).shape == (10, 20, 3)


def test_view_layout_and_nadir_mask():
    assert frames.view_layout(8) == [(i * 45.0, 0.0) for i in range(8)]
    down = frames.nadir_mask(50, 50, 90, 0, -90, 30)
    assert down[25, 25] == 0  # straight down masked
    level = frames.nadir_mask(50, 50, 90, 0, 0, 30)
    assert level.min() == 255  # horizon view: lowest ray is 45 deg below horizon -> 45 deg from nadir


def test_laplacian_variance_sharp_vs_blur():
    rng = np.random.default_rng(0)
    sharp = rng.integers(0, 255, (64, 64)).astype(np.float64)
    k = np.ones(5) / 5
    blur = np.apply_along_axis(lambda r: np.convolve(r, k, "same"), 1, sharp)
    blur = np.apply_along_axis(lambda c: np.convolve(c, k, "same"), 0, blur)
    assert frames.laplacian_variance(sharp) > 10 * frames.laplacian_variance(blur)


def test_distance_sampling():
    # 10 m/s for 10 s then stopped for 10 s: frames every 5 m only while moving
    times = list(range(21))
    dists = [min(t, 10) * 10.0 for t in times]
    ts = frames.distance_sample_times(times, dists, 5.0)
    assert len(ts) == 21  # 0..100 m every 5 m
    assert ts[1] == pytest.approx(0.5) and ts[-1] == pytest.approx(10.0)


# ---------------------------------------------------------------- gps
GPX = """<?xml version="1.0"?>
<gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>
<trkpt lat="42.5400" lon="1.7300"><ele>2000</ele><time>2026-01-20T10:00:00Z</time></trkpt>
<trkpt lat="42.5410" lon="1.7310"><ele>2010</ele><time>2026-01-20T10:00:02Z</time></trkpt>
<trkpt lat="42.5420" lon="1.7320"><ele>2020</ele><time>2026-01-20T10:00:04Z</time></trkpt>
</trkseg></trk></gpx>"""


def test_parse_time_zones():
    base = gps.parse_time("2026-01-20T10:00:00Z")
    assert gps.parse_time("2026:01:20 10:00:00") == base
    assert gps.parse_time("2026:01:20 11:00:00+01:00") == base
    assert gps.parse_time("2026:01:20 10:00:01.5Z") == base + 1.5


def test_gpx_interpolation_with_clock_offset():
    track = gps.parse_gpx(GPX)
    assert len(track) == 3
    t0 = track[0].t
    p = gps.interpolate(track, t0 + 1)
    assert p.lat == pytest.approx(42.5405) and p.alt == pytest.approx(2005)
    assert gps.interpolate(track, t0 - 1) is None
    names = ["f_00001.jpg", "f_00003_v2.jpg", "f_00002_t0003.000.jpg"]
    # camera clock 1 s behind the track: offset +1
    pos = gps.frame_positions(names, track, video_start_epoch=t0, clock_offset=1.0, fps=1.0)
    assert pos["f_00001.jpg"].lat == pytest.approx(42.5405)  # t=0 +1
    assert pos["f_00003_v2.jpg"].lat == pytest.approx(42.5415)  # t=2 +1
    assert pos["f_00002_t0003.000.jpg"].lat == pytest.approx(42.5420)  # t=3 +1
    assert gps.interpolate(track, t0 + 3, max_gap=1.0) is None


def test_exiftool_embedded_and_image_json():
    data = [{
        "SourceFile": "VID_1.insv",
        "Main:FileName": "VID_1.insv",
        "Doc2:GPSDateTime": "2026:01:20 10:00:01Z", "Doc2:GPSLatitude": 42.541, "Doc2:GPSLongitude": 1.731,
        "Doc2:GPSAltitude": 2010,
        "Doc1:GPSDateTime": "2026:01:20 10:00:00Z", "Doc1:GPSLatitude": 42.54, "Doc1:GPSLongitude": 1.73,
        "Doc1:GPSAltitude": 2000,
    }]
    track = gps.parse_exiftool_json(json.dumps(data))
    assert [p.lat for p in track] == [42.54, 42.541]
    img = [{"SourceFile": "a/IMG_1.HEIC", "Main:FileName": "IMG_1.HEIC", "Main:GPSLatitude": 42.5,
            "Main:GPSLongitude": 1.7, "Main:GPSAltitude": 2500, "Main:DateTimeOriginal": "2026:01:20 10:00:00"}]
    assert gps.parse_exiftool_images(img)["IMG_1.HEIC"].alt == 2500


def test_utm31n_known_point_and_roundtrip():
    e, n = gps.utm_forward(42.5418, 1.7330)
    # reference: independent Snyder (USGS PP 1395) series, GRS80, agrees with pyproj to mm
    se, sn = _snyder_utm(42.5418, 1.7330, 3.0)
    assert e == pytest.approx(se, abs=0.01) and n == pytest.approx(sn, abs=0.01)
    assert 395500 < e < 396500 and 4710000 < n < 4712500
    lat, lon = gps.utm_inverse(e, n)
    assert lat == pytest.approx(42.5418, abs=1e-9) and lon == pytest.approx(1.7330, abs=1e-9)
    try:
        from pyproj import Transformer
    except ImportError:
        return
    pe, pn = Transformer.from_crs("EPSG:4326", "EPSG:25831", always_xy=True).transform(1.7330, 42.5418)
    assert e == pytest.approx(pe, abs=0.01) and n == pytest.approx(pn, abs=0.01)


def _snyder_utm(lat, lon, lon0):
    a, f, k0 = 6378137.0, 1 / 298.257222101, 0.9996
    e2 = f * (2 - f)
    ep2 = e2 / (1 - e2)
    p = math.radians(lat)
    N = a / math.sqrt(1 - e2 * math.sin(p) ** 2)
    T = math.tan(p) ** 2
    C = ep2 * math.cos(p) ** 2
    A = math.cos(p) * math.radians(lon - lon0)
    M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * p
             - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * math.sin(2 * p)
             + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * math.sin(4 * p)
             - (35 * e2 ** 3 / 3072) * math.sin(6 * p))
    x = k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * A ** 5 / 120)
    y = k0 * (M + N * math.tan(p) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24
                                     + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * A ** 6 / 720))
    return 500000 + x, y


def test_ref_images_format():
    pos = {"b.jpg": gps.TrackPoint(0, 42.5418, 1.733, 2100.0), "a.jpg": gps.TrackPoint(0, 42.5, 1.7, 2000.0)}
    txt = gps.format_ref_images(pos)
    lines = txt.splitlines()
    assert lines[0] == "a.jpg 42.500000000 1.700000000 2000.000"
    assert len(lines) == 2 and txt.endswith("\n")
    e, n = gps.to_epsg25831(42.5418, 1.733)
    utm = gps.format_ref_images(pos, utm=True, origin=(396000.0, 4711000.0, 2000.0)).splitlines()[1].split()
    assert utm[0] == "b.jpg"
    assert float(utm[1]) == pytest.approx(e - 396000, abs=1e-3)
    assert float(utm[2]) == pytest.approx(n - 4711000, abs=1e-3)
    assert float(utm[3]) == pytest.approx(100.0)


# ---------------------------------------------------------------- georef
def test_georef_compose_and_premultiply(tmp_path):
    r = georef.quat_to_rot(math.cos(math.pi / 4), 0, 0, math.sin(math.pi / 4))  # 90 deg about z
    m = georef.compose(2.0, r, (10, 20, 30))
    assert georef.apply(m, (1, 0, 0)) == pytest.approx((10, 22, 30))
    shift = georef.compose(translation=(0, 0, -5))
    g = georef.make_georef((396000, 4711000, 2000), m, provenance={"camera": "X4"})
    g2 = georef.premultiply(g, shift, {"step": "icp_dem"})
    assert georef.apply(g2["matrix4x4"], (1, 0, 0)) == pytest.approx((10, 22, 25))
    assert g2["provenance"]["steps"][-1]["step"] == "icp_dem" and g2["provenance"]["camera"] == "X4"
    p = tmp_path / "georef.json"
    georef.save(p, g2)
    back = georef.load(p)
    assert set(back) == {"epsg", "originENU", "matrix4x4", "provenance"} and back["epsg"] == 25831
    assert len(back["matrix4x4"]) == 16


# ---------------------------------------------------------------- icp / dem
def _synthetic_dem():
    x0, y0, cell = 396000.0, 4712000.0, 5.0
    rr, cc = np.mgrid[0:200, 0:200]
    x, y = x0 + cc * cell, y0 - rr * cell
    h = 2000 + 0.25 * (x - x0) + 30 * np.sin((y0 - y) / 60.0) + 10 * np.cos((x - x0) / 45.0)
    return icp_dem.GridDEM(h, x0, y0, cell)


def _ground_points(dem, n=3000, seed=1):
    rng = np.random.default_rng(seed)
    x = rng.uniform(396100, 396800, n)
    y = rng.uniform(4711200, 4711900, n)
    z = dem.height(x, y) + rng.normal(0, 0.2, n)
    return np.stack([x, y, z], axis=-1)


def test_vertical_shift_recovers_known_offset():
    dem = _synthetic_dem()
    pts = _ground_points(dem)
    pts[:, 2] += 12.5  # GPS height error
    pts[:50, 2] += 40  # outliers (lift cable, trees)
    dz, rmse, used = icp_dem.vertical_shift(pts, dem)
    assert dz == pytest.approx(-12.5, abs=0.05)
    assert rmse < 0.5 and used > 2800


def test_georef_world_roundtrip_and_ground_filter():
    g = georef.make_georef((396000.0, 4711000.0, 2000.0))
    local = np.array([[1.0, 2.0, 3.0]])
    assert icp_dem.to_world(local, g)[0] == pytest.approx([396001, 4711002, 2003])
    pts = np.array([[0.5, 0.5, 10.0], [1.0, 1.0, 2.0], [7.0, 7.0, 5.0]])
    low = icp_dem.ground_filter(pts, 5.0)
    assert len(low) == 2 and 2.0 in low[:, 2] and 10.0 not in low[:, 2]
    d = icp_dem.local_delta(np.diag([1.0, 1, 1, 1]), (396000, 4711000, 2000))
    assert np.allclose(d, np.eye(4))


def test_read_points_ascii_ply_and_colmap(tmp_path):
    ply = tmp_path / "p.ply"
    ply.write_text("ply\nformat ascii 1.0\nelement vertex 2\nproperty float x\nproperty float y\n"
                   "property float z\nend_header\n1 2 3\n4 5 6\n")
    assert icp_dem.read_points(ply).tolist() == [[1, 2, 3], [4, 5, 6]]
    txt = tmp_path / "points3D.txt"
    txt.write_text("# header\n1 1.5 2.5 3.5 255 255 255 0.1 1 2\n")
    assert icp_dem.read_points(txt).tolist() == [[1.5, 2.5, 3.5]]


def test_rigid_icp_recovers_vertical_shift():
    pytest.importorskip("open3d")
    dem = _synthetic_dem()
    pts = _ground_points(dem)
    pts[:, 2] += 8.0
    delta, rmse, fit = icp_dem.rigid_icp(pts, dem, init_dz=0.0, max_dist=15.0)
    assert delta[2, 3] == pytest.approx(-8.0, abs=0.3)


# ---------------------------------------------------------------- CLIs
@pytest.mark.parametrize("script", ["frames.py", "gps.py", "georef.py", "icp_dem.py"])
def test_help_works(script):
    res = subprocess.run([sys.executable, str(SKI / script), "--help"], capture_output=True, text=True)
    assert res.returncode == 0 and "usage" in res.stdout.lower()
