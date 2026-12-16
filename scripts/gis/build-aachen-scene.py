#!/usr/bin/env python3
"""Builds the "GIS zone" demo: three IFC offices among Aachen's open geodata.

  python3 -I scripts/gis/build-aachen-scene.py <download-dir>

Downloads (once, into <download-dir>) and writes:
  public/models/aachen/office-{1970,1998,2026}.ifc
  public/scenes/aachen/campus.gpkg        buildings_lod2 (3D faces), land_use (2D)
  public/scenes/aachen/trees.geojson      points, crown and height from the register
  public/scenes/aachen/districts.geojson  the city's seven districts

Sources and licences
  Offices    Dannapfel et al., "Archetypes for German Office Buildings", RWTH
             Aachen, doi:10.5281/zenodo.21820756, CC BY 4.0. All three are
             published at the SAME point; 1970 and 1998 are moved to the meadow
             next to it (IfcMapConversion eastings/northings) and get their own
             GlobalIds and project name, nothing else.
  Buildings, land use   Geobasis NRW, Datenlizenz Deutschland - Zero - 2.0
  Trees, districts      Stadt Aachen, Datenlizenz Deutschland - Namensnennung - 2.0
"""
import json, math, os, re, sqlite3, struct, sys, urllib.request
import xml.etree.ElementTree as ET

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')
DL = sys.argv[1]
CX, CY, R = 292160.0, 5630570.0, 620.0   # centre (EPSG:25832) and radius kept

IFC = 'https://raw.githubusercontent.com/BIMvoice/ifcsamples/main/IFC4x3/Klassiqua-Office-Archetypes/2026-07_Klassiqua_Office_Archetype_Construction_Year_%s.ifc'
LOD2 = 'https://www.opengeodata.nrw.de/produkte/geobasis/3dg/lod2_gml/lod2_gml/LoD2_32_%s_1_NW.gml'
USE = ('https://www.wfs.nrw.de/geobasis/wfs_nw_alkis_vereinfacht?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=ave:Nutzung'
       '&BBOX=291600,5630100,292700,5631100,urn:ogc:def:crs:EPSG::25832')
CITY = 'https://geoserver.aachen.de/opendata/%s/wfs?service=WFS&version=2.0.0&request=GetFeature&typenames=%s&outputformat=application/json%s'
B64 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$'
PLOTS = {'2026': None, '1998': (292227.0, 5630603.0), '1970': (292250.5, 5630633.5)}


def get(url, name):
    path = os.path.join(DL, name)
    if not os.path.exists(path):
        os.makedirs(DL, exist_ok=True)
        with urllib.request.urlopen(url, timeout=180) as r, open(path, 'wb') as f:
            f.write(r.read())
    return open(path, encoding='utf8', newline='').read()


def near(x, y):
    return math.hypot(x - CX, y - CY) < R


def offices():
    for year, plot in PLOTS.items():
        text = get(IFC % year, 'office-%s.ifc' % year)
        if plot:
            text, n = re.subn(r'(IFCMAPCONVERSION\(#\d+,#\d+,)[\d.]+,[\d.]+,', r'\g<1>%r,%r,' % plot, text)
            assert n == 2
            # The three files share their GlobalIds and project name, so the viewer
            # offers to compare them as versions of one building. They are three:
            # every GlobalId moves along the alphabet by one character, the same
            # shift for the whole file, which keeps them unique.
            shift = {'1998': 1, '1970': 2}[year]
            text = re.sub(r"(=\s*IFC\w+\('[0-3])([0-9A-Za-z_$])([0-9A-Za-z_$]{20}')",
                          lambda m: m[1] + B64[(B64.index(m[2]) + shift) % 64] + m[3], text)
            text = text.replace("'RWTH Aachen University - Klassiqua Project',", "'Klassiqua Office Archetype %s'," % year, 1)
            text = text.replace("FILE_DESCRIPTION(('ViewDefinition[ReferenceView]')",
                                "FILE_DESCRIPTION(('ViewDefinition[ReferenceView]','Moved to a neighbouring plot for ifcvieweronline.eu; own GlobalIds and project name')", 1)
        open(os.path.join(ROOT, 'public/models/aachen/office-%s.ifc' % year), 'w', encoding='utf8', newline='').write(text)


def faces(chunk):
    out = []
    for poly in re.findall(r'<gml:Polygon\b.*?</gml:Polygon>', chunk, re.S):
        rings = []
        for pos in re.findall(r'<gml:posList[^>]*>([^<]*)<', poly):
            v = [float(n) for n in pos.split()]
            rings.append([tuple(v[i:i + 3]) for i in range(0, len(v) - 2, 3)])
        if rings and len(rings[0]) > 3:
            out.append(rings)
    return out


def buildings():
    for tile in ('292_5630', '291_5630'):
        for m in get(LOD2 % tile, 'lod2_%s.gml' % tile).split('<core:cityObjectMember>')[1:]:
            fs = faces(m)
            if not fs or not near(*fs[0][0][0][:2]):
                continue
            h = re.search(r'<bldg:measuredHeight[^>]*>([^<]+)', m)
            f = re.search(r'<bldg:function>([^<]+)', m)
            yield re.search(r'gml:id="([^"]+)"', m).group(1), fs, float(h.group(1)) if h else None, f.group(1) if f else None


NS = {'gml': 'http://www.opengis.net/gml/3.2', 'a': 'http://repository.gdi-de.org/schemas/adv/produkt/alkis-vereinfacht/2.0'}
# The 14 categories of the land register, in five groups a reader can tell apart.
GROUPS = {'Verkehr': ('Weg', 'Straßenverkehr', 'Platz', 'Bahnverkehr'), 'Gewässer': ('Fließgewässer', 'Stehendes Gewässer'),
          'Grün': ('Gehölz', 'Wald', 'Landwirtschaft', 'Sport-, Freizeit- und Erholungsfläche', 'Unland, vegetationslose Fläche'),
          'Wohnen': ('Wohnbaufläche', 'Fläche gemischter Nutzung')}


def land_use():
    for f in ET.fromstring(get(USE, 'land_use.gml').encode()).iter('{%s}Nutzung' % NS['a']):
        polys = []
        for p in f.iter('{%s}Polygon' % NS['gml']):
            rings = []
            for pos in p.iter('{%s}posList' % NS['gml']):
                v = [float(n) for n in pos.text.split()]
                rings.append(list(zip(v[::2], v[1::2])))
            polys.append(rings)
        if not any(near(*c) for p in polys for c in p[0]):
            continue
        kind = f.findtext('a:nutzart', None, NS)
        yield polys, kind, next((g for g, ks in GROUPS.items() if kind in ks), 'Campus & Gewerbe'), f.findtext('a:name', None, NS)


def wkb(polys, z):
    d, fmt = (1000, '<3d') if z else (0, '<2d')
    out = struct.pack('<BII', 1, 6 + d, len(polys))
    for rings in polys:
        out += struct.pack('<BII', 1, 3 + d, len(rings))
        for r in rings:
            out += struct.pack('<I', len(r)) + b''.join(struct.pack(fmt, *p) for p in r)
    return b'GP\x00\x01' + struct.pack('<i', 25832) + out


def geopackage(path):
    if os.path.exists(path):
        os.remove(path)
    db = sqlite3.connect(path)
    db.executescript('''
      PRAGMA application_id = 0x47504B47; PRAGMA user_version = 10300;
      CREATE TABLE gpkg_spatial_ref_sys (srs_name TEXT NOT NULL, srs_id INTEGER NOT NULL PRIMARY KEY, organization TEXT NOT NULL, organization_coordsys_id INTEGER NOT NULL, definition TEXT NOT NULL, description TEXT);
      CREATE TABLE gpkg_contents (table_name TEXT NOT NULL PRIMARY KEY, data_type TEXT NOT NULL, identifier TEXT UNIQUE, description TEXT DEFAULT '', last_change DATETIME NOT NULL DEFAULT '2026-12-16T00:00:00.000Z', min_x DOUBLE, min_y DOUBLE, max_x DOUBLE, max_y DOUBLE, srs_id INTEGER);
      CREATE TABLE gpkg_geometry_columns (table_name TEXT NOT NULL, column_name TEXT NOT NULL, geometry_type_name TEXT NOT NULL, srs_id INTEGER NOT NULL, z TINYINT NOT NULL, m TINYINT NOT NULL, CONSTRAINT pk_geom_cols PRIMARY KEY (table_name, column_name));
      CREATE TABLE buildings_lod2 (fid INTEGER PRIMARY KEY NOT NULL, geom MULTIPOLYGON, gml_id TEXT, measuredHeight DOUBLE, function TEXT);
      CREATE TABLE land_use (fid INTEGER PRIMARY KEY NOT NULL, geom MULTIPOLYGON, category TEXT, nutzart TEXT, name TEXT);
      INSERT INTO gpkg_spatial_ref_sys VALUES ('Undefined cartesian SRS', -1, 'NONE', -1, 'undefined', NULL), ('Undefined geographic SRS', 0, 'NONE', 0, 'undefined', NULL);
    ''')
    utm = ('PROJCS["ETRS89 / UTM zone 32N",GEOGCS["ETRS89",DATUM["European_Terrestrial_Reference_System_1989",SPHEROID["GRS 1980",6378137,298.257222101]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]],'
           'PROJECTION["Transverse_Mercator"],PARAMETER["latitude_of_origin",0],PARAMETER["central_meridian",9],PARAMETER["scale_factor",0.9996],PARAMETER["false_easting",500000],PARAMETER["false_northing",0],UNIT["metre",1],AUTHORITY["EPSG","25832"]]')
    db.execute('INSERT INTO gpkg_spatial_ref_sys VALUES (?,?,?,?,?,NULL)', ('ETRS89 / UTM zone 32N', 25832, 'EPSG', 25832, utm))
    for t, z in (('buildings_lod2', 1), ('land_use', 0)):
        db.execute('INSERT INTO gpkg_contents (table_name, data_type, identifier, min_x, min_y, max_x, max_y, srs_id) VALUES (?,?,?,?,?,?,?,25832)', (t, 'features', t, CX - R, CY - R, CX + R, CY + R))
        db.execute('INSERT INTO gpkg_geometry_columns VALUES (?,?,?,25832,?,0)', (t, 'geom', 'MULTIPOLYGON', z))
    b = [(wkb(f, True), i, h, fn) for i, f, h, fn in buildings()]
    u = [(wkb(p, False), g, k, n) for p, k, g, n in land_use()]
    db.executemany('INSERT INTO buildings_lod2 (geom, gml_id, measuredHeight, function) VALUES (?,?,?,?)', b)
    db.executemany('INSERT INTO land_use (geom, category, nutzart, name) VALUES (?,?,?,?)', u)
    db.commit()
    db.execute('VACUUM')
    db.close()
    print('buildings', len(b), 'land use', len(u))


def geojson(name, features):
    doc = {'type': 'FeatureCollection', 'crs': {'type': 'name', 'properties': {'name': 'EPSG:25832'}}, 'features': features}
    path = os.path.join(ROOT, 'public/scenes/aachen', name)
    json.dump(doc, open(path, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print(name, len(features), os.path.getsize(path))


def trees():
    src = json.loads(get(CITY % ('baumkataster', 'baumkataster', '&bbox=291500,5629900,292800,5631200,EPSG:25832'), 'trees.json'))
    out = []
    for f in src['features']:
        x, y = f['geometry']['coordinates'][:2]
        p = f['properties']
        if not near(x, y):
            continue
        h, crown = p.get('baumhoehe') or 6, p.get('kronendurchmesser') or 4
        # z puts the symbol at crown height; its size is the crown.
        out.append({'type': 'Feature', 'id': p['objectid'], 'properties': {'species': p['gattung'], 'height_m': h, 'crown_m': crown, 'planted': p['pflanzjahr']},
                    'geometry': {'type': 'Point', 'coordinates': [round(x, 2), round(y, 2), round(max(h - crown / 2, crown / 2), 1)]}})
    geojson('trees.geojson', out)


def districts():
    src = json.loads(get(CITY % ('stadtbezirke', 'stadtbezirke', ''), 'districts.json'))
    print(src['features'][0]['properties'])

    def thin(ring):
        """Drop points closer than 12 m: the source draws every kerb."""
        out = [ring[0]]
        for p in ring[1:-1]:
            if math.dist(p[:2], out[-1]) > 12:
                out.append(p)
        return [[round(p[0]), round(p[1])] for p in out + [ring[-1]]]
    for f in src['features']:
        g = f['geometry']
        polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
        f['geometry'] = {'type': 'MultiPolygon', 'coordinates': [[thin(r) for r in p if len(r) > 8] for p in polys]}
        f.pop('geometry_name', None); f.pop('bbox', None)
    geojson('districts.geojson', src['features'])


offices()
geopackage(os.path.join(ROOT, 'public/scenes/aachen/campus.gpkg'))
trees()
districts()
