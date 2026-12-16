"""georef.py must keep writing the file src/lib/splat/georef-crosscheck.test.ts reads.

The fixture src/lib/splat/__fixtures__/georef-from-py.json was produced by
georef.py; regenerating it with the same arguments must give the same numbers
(row-major matrix, translation in the last column).
"""
import json
import sys
from pathlib import Path

import pytest

SKI = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SKI))

import georef  # noqa: E402

FIXTURE = SKI.parents[1] / "src" / "lib" / "splat" / "__fixtures__" / "georef-from-py.json"
ARGS = ["--origin", "402000", "4712000", "2100", "--scale", "2",
        "--quat", "0.7071067811865476", "0", "0", "0.7071067811865476",
        "--translate", "10", "20", "30"]


def test_writer_matches_the_fixture_the_viewer_reads(tmp_path):
    out = tmp_path / "georef.json"
    georef.main(["--out", str(out), *ARGS])
    written = json.loads(out.read_text(encoding="utf-8"))
    fixture = json.loads(FIXTURE.read_text(encoding="utf-8"))
    assert written["epsg"] == fixture["epsg"]
    assert written["originENU"] == fixture["originENU"]
    assert written["matrix4x4"] == pytest.approx(fixture["matrix4x4"], abs=1e-12)


def test_matrix_is_row_major_with_translation_last():
    m = json.loads(FIXTURE.read_text(encoding="utf-8"))["matrix4x4"]
    assert len(m) == 16
    assert (m[3], m[7], m[11]) == (10.0, 20.0, 30.0)
    assert georef.apply(m, (1.0, 0.0, 0.0)) == pytest.approx((10.0, 22.0, 30.0))
