#!/usr/bin/env python3
"""Writes the small GIS files src/lib/layers/formats/formats.test.ts reads.

Made with Python's own sqlite3, so the reader is tested against what SQLite
writes, not against itself. Run: python3 scripts/gis/make-test-fixtures.py
"""
import os, sqlite3, struct

OUT = os.path.join(os.path.dirname(__file__), '../../src/lib/layers/formats/fixtures')


def gpb(wkb, srs):
    return b'GP\x00\x01' + struct.pack('<i', srs) + wkb


def polygon(rings, z=False):
    out = struct.pack('<BII', 1, 1003 if z else 3, len(rings))
    for r in rings:
        out += struct.pack('<I', len(r)) + b''.join(struct.pack('<%dd' % len(p), *p) for p in r)
    return out


def multipolygon_z(faces):
    return struct.pack('<BII', 1, 1006, len(faces)) + b''.join(polygon([f], True) for f in faces)


def box(x, y, w, h=None, z0=0.0, z1=0.0):
    h = h or w
    return [[(x, y), (x + w, y), (x + w, y + h), (x, y + h), (x, y)]]


def geopackage(path):
    if os.path.exists(path):
        os.remove(path)
    db = sqlite3.connect(path)
    db.executescript('''
      PRAGMA page_size = 4096;
      CREATE TABLE gpkg_spatial_ref_sys (srs_name TEXT NOT NULL, srs_id INTEGER NOT NULL PRIMARY KEY, organization TEXT NOT NULL, organization_coordsys_id INTEGER NOT NULL, definition TEXT NOT NULL, description TEXT);
      CREATE TABLE gpkg_contents (table_name TEXT NOT NULL PRIMARY KEY, data_type TEXT NOT NULL, identifier TEXT UNIQUE, description TEXT DEFAULT '', last_change DATETIME, min_x DOUBLE, min_y DOUBLE, max_x DOUBLE, max_y DOUBLE, srs_id INTEGER);
      CREATE TABLE gpkg_geometry_columns (table_name TEXT NOT NULL, column_name TEXT NOT NULL, geometry_type_name TEXT NOT NULL, srs_id INTEGER NOT NULL, z TINYINT NOT NULL, m TINYINT NOT NULL, CONSTRAINT pk_geom_cols PRIMARY KEY (table_name, column_name));
      CREATE TABLE parcels (fid INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, geom POLYGON, "use" TEXT, area_m2 DOUBLE, note TEXT, big INTEGER);
      CREATE TABLE "buildings 3D" (fid INTEGER PRIMARY KEY NOT NULL, shape MULTIPOLYGON, name TEXT);
      CREATE TABLE styles (id INTEGER PRIMARY KEY, sld TEXT);
    ''')
    db.execute("INSERT INTO gpkg_spatial_ref_sys VALUES ('ETRS89 / UTM 32N', 25832, 'EPSG', 25832, 'PROJCS[\"x\"]', NULL)")
    db.execute("INSERT INTO gpkg_contents (table_name, data_type, identifier, srs_id) VALUES ('parcels', 'features', 'Parcels', 25832)")
    db.execute("INSERT INTO gpkg_contents (table_name, data_type, identifier, srs_id) VALUES ('buildings 3D', 'features', NULL, 25832)")
    db.execute("INSERT INTO gpkg_contents (table_name, data_type, identifier, srs_id) VALUES ('styles', 'attributes', 'styles', 0)")
    db.execute("INSERT INTO gpkg_geometry_columns VALUES ('parcels', 'geom', 'POLYGON', 25832, 0, 0)")
    db.execute("INSERT INTO gpkg_geometry_columns VALUES ('buildings 3D', 'shape', 'MULTIPOLYGON', 25832, 1, 0)")
    for i in range(300):
        last = i == 299
        db.execute('INSERT INTO parcels (geom, "use", area_m2, note, big) VALUES (?, ?, ?, ?, ?)',
                   (gpb(polygon(box(292000 + i, 5630500, 10)), 25832), 'Wohnen ñ', 100.5 if last else i, 'x' * 6000 if last else 'n%d' % i, -123456789012 if last else i))
    x, y, a, b, c, d = 292082, 5630531, 10, 8, 200.0, 212.0
    p = [(x, y), (x + a, y), (x + a, y + b), (x, y + b)]
    walls = [[(*p[i], c), (*p[(i + 1) % 4], c), (*p[(i + 1) % 4], d), (*p[i], d), (*p[i], c)] for i in range(4)]
    floor = [(*q, c) for q in p] + [(*p[0], c)]
    roof = [(*q, d) for q in p] + [(*p[0], d)]
    db.execute('INSERT INTO "buildings 3D" (shape, name) VALUES (?, ?)', (gpb(multipolygon_z([floor, roof, *walls]), 25832), 'Office'))
    db.commit()
    db.execute('VACUUM')
    db.close()


def shapefile(stem):
    outer = [(430000, 4580000), (430000, 4580100), (430100, 4580100), (430100, 4580000), (430000, 4580000)]
    hole = [(430040, 4580040), (430060, 4580040), (430060, 4580060), (430040, 4580060), (430040, 4580040)]
    pts = outer + hole
    body = struct.pack('<i4d2i2i', 5, 430000, 4580000, 430100, 4580100, 2, len(pts), 0, len(outer)) + b''.join(struct.pack('<2d', *p) for p in pts)
    rec = struct.pack('>2i', 1, len(body) // 2) + body
    head = struct.pack('>7i', 9994, 0, 0, 0, 0, 0, (100 + len(rec)) // 2) + struct.pack('<2i8d', 1000, 5, 430000, 4580000, 430100, 4580100, 0, 0, 0, 0)
    open(stem + '.shp', 'wb').write(head + rec)
    fields = [('NAME', 'C', 10, 0), ('AREA', 'N', 8, 2)]
    dbf = struct.pack('<4BIHH20x', 3, 126, 12, 16, 1, 32 + 32 * len(fields) + 1, 1 + sum(f[2] for f in fields))
    for n, t, size, dec in fields:
        dbf += n.encode().ljust(11, b'\0') + t.encode() + b'\0' * 4 + bytes([size, dec]) + b'\0' * 14
    open(stem + '.dbf', 'wb').write(dbf + b'\r' + b' ' + b'Nord'.ljust(10) + b'12.50'.rjust(8) + b'\x1a')
    open(stem + '.prj', 'w').write('PROJCS["ETRS_1989_UTM_Zone_31N",GEOGCS["GCS_ETRS_1989",DATUM["D_ETRS_1989",SPHEROID["GRS_1980",6378137.0,298.257222101]],PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],UNIT["Meter",1.0]]')


os.makedirs(OUT, exist_ok=True)
geopackage(os.path.join(OUT, 'site.gpkg'))
shapefile(os.path.join(OUT, 'zones'))
