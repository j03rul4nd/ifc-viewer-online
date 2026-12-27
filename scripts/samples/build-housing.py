#!/usr/bin/env python3
"""Three blocks of flats with everything their residents share, as IFC4X3, and the garden of one of them.

    python scripts/samples/build-housing.py [corridor|core|lift|gallery|garden|all]     (needs ifcopenshell >= 0.8)

    corridor  Madrid, Las Tablas: a long inside corridor, doors on both sides, two stairs, car park below
    core      Barcelona, Eixample: between party walls, one stair and lift, four doors a landing, light wells
    lift      the Barcelona house again, with the works that put its lift in: each piece says what becomes of it
    gallery   Tokyo, Takashimadaira: open galleries along the north face, balconies to the south
    garden    the land four blocks share in Las Tablas: pool, paddle courts, playground, gatehouse (housing_garden.py)

MAPPED (OpenStreetMap, ODbL): the outline each one fills and how many storeys the Madrid
one has. EVERYTHING ELSE IS INVENTED: storey heights, plans, stairs, fronts and equipment
are typical values, and no drawing or photograph of the buildings that stand there was used.

Frame of a building: x along its front, y into it, z = 0 at the finished ground floor.
Same input, same bytes.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from housing_garden import garden
from housing_plans import core, corridor, gallery

if __name__ == '__main__':
    asked = sys.argv[1] if len(sys.argv) > 1 else 'all'
    for name, build in (('corridor', corridor), ('core', core), ('lift', lambda: core(True)), ('gallery', gallery), ('garden', garden)):
        if asked in (name, 'all'): build()
