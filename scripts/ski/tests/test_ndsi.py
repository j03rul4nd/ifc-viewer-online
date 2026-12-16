import os
import sys

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from ndsi import bounds_json, mask_to_rgba, ndsi, snow_mask  # noqa: E402


def test_ndsi_values():
    g = np.array([[0.8, 0.2], [0.0, 0.5]])
    s = np.array([[0.1, 0.2], [0.0, 0.5]])
    n = ndsi(g, s)
    assert abs(n[0, 0] - 0.7 / 0.9) < 1e-6
    assert n[0, 1] == 0
    assert np.isnan(n[1, 0])


def test_snow_mask_threshold():
    g = np.array([[0.8, 0.5, 0.0, 0.6]])
    s = np.array([[0.1, 0.25, 0.0, 0.4]])  # ndsi: 0.78, 0.333, nan, 0.2
    assert snow_mask(g, s).tolist() == [[True, False, False, False]]


def test_rgba_and_bounds():
    m = np.array([[True, False]])
    rgba = mask_to_rgba(m)
    assert rgba.shape == (1, 2, 4)
    assert rgba[0, 0, 3] == 200 and rgba[0, 1, 3] == 0
    b = bounds_json(1.55, 42.5, 1.8, 42.62, "S2X", "2026-12-01")
    assert b["bounds"] == [1.55, 42.5, 1.8, 42.62] and b["threshold"] == 0.4
