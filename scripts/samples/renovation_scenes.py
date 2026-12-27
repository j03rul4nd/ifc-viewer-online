"""The scenes of the house that gets a lift: before, the works, after, cut through its stair and its shaft."""
from renovation_kit import write_scene

CAMERA = {'position': [6.05, 10.9, 17.2], 'target': [6.05, 10.6, -11.15]}
# The plane looks at the back half: it goes through the cabin, the shaft, the landings and both flights.
SECTION = {'point': [0, 0, -11.15], 'normal': [0, 0, -1]}


def house_scenes(w, totals):
    text = {
        'before': ('before the lift', 'A house of the Eixample with a stair and no lift: beside each landing there is a box room.'),
        'works': ('the works', f"What a lift needs in a house that stands: {totals['SlabCut_m2']:.0f} m2 of slab cut out in {totals['Stops'] + 1} levels, a door cut in the wall of every landing, two walls for the shaft, steel round each cut and props while it is done."),
        'after': ('with its lift', f"The same section with the lift: {totals['Stops']} stops, a landing door at each, the pit under the hall and the overrun on the roof."),
    }
    for view, (title, words) in text.items():
        write_scene(f'barcelona-house-new-lift-{view}', {
            'meta': {
                'title': f'Barcelona, Eixample: a lift where there was none, {title} (demo)',
                'description': words + ' One IFC 4.3 file holds the three pictures; each scene shows one of them, by the Status of the elements.',
                'license': 'CC BY 4.0 (this scene document). Plot outlines (c) OpenStreetMap contributors (ODbL).',
                'tags': ['barcelona', 'renovation', 'lift', 'section', 'Status', 'IFC 4.3', 'demo'],
                'place': {'name': 'Eixample, Barcelona', 'lat': 41.37759, 'lon': 2.15136},
                'createdAt': '2026-12-27T00:00:00Z',
                'notes': ['The building is invented. It stands on the outline of a real plot, taken from OpenStreetMap, and does not show what stands there.', 'The colours of demolished and new are ours: the rules change from country to country.', 'Sizes and times of the lift are demo values, not a rule.'],
            },
            'models': [{'url': '/models/housing/eixample-house-new-lift.ifc', 'name': 'eixample-house-new-lift.ifc'}],
            'twin': w.rules(view, through=[e for e, (state, _) in w.of.items() if state == 'NEW' and e.is_a('IfcWall')]),
            'view': {'map': 'terrain,buildings', 'finish': 'file', 'solar': '2026-06-13T14:30', 'section': SECTION, 'camera': CAMERA},
        })
