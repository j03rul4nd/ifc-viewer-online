# Residential IFC fixtures

All downloaded files: CC BY 4.0, buildingSMART community repo. Attribution: "BSI (2020) Duplex Apartment Test Files, buildingSMART International" / Schependomlaan dataset (ROOT bv for Hendriks Bouw en Ontwikkeling), + repo URL. Licence: https://github.com/buildingsmart-community/Community-Sample-Test-Files#license (CC BY 4.0; also Duplex Apartment/README.md). Files unmodified.
Counts = grep of entity instances. No file contains IfcZone (none found in any candidate).

| file | source URL | licence | schema | tool | #IfcSpace | #IfcZone | #storeys | notes |
|---|---|---|---|---|---|---|---|---|
| Duplex_A_20110907.ifc (2.4 MB) | https://github.com/buildingsmart-community/Community-Sample-Test-Files/blob/main/IFC%202.3.0.1%20(IFC%202x3)/Duplex%20Apartment/Duplex_A_20110907.ifc | CC BY 4.0 | IFC2X3 | Autodesk Revit Architecture 2011 | 21 | 0 | 4 | 2 dwellings (spaces A1xx/A2xx, B1xx/B2xx + R301). Differs byte-wise from repo public/Ifc2x3_Duplex_Architecture.ifc (same model family). |
| Duplex_M_20111024_ROOMS_AND_SPACES.ifc (8.8 MB) | https://github.com/buildingsmart-community/Community-Sample-Test-Files/blob/main/IFC%202.3.0.1%20(IFC%202x3)/Duplex%20Apartment/Duplex_M_20111024_ROOMS_AND_SPACES.ifc | CC BY 4.0 | IFC2X3 | Autodesk Revit MEP 2011 | 37 | 0 | 3 | MEP model with rooms/spaces of the same 2 dwellings. |
| IFC_Schependomlaan.ifc (49 MB) | https://github.com/buildingsmart-community/Community-Sample-Test-Files/blob/main/IFC%202.3.0.1%20(IFC%202x3)/Schependomlaan/Design%20model%20IFC/IFC%20Schependomlaan.ifc | CC BY 4.0 | IFC2X3 | Graphisoft ArchiCAD 18 (NED) | 100 | 0 | 6 | Dutch multi-dwelling residential project (Nijmegen); spaces numbered per level (A0.01, 1.02, 9.08...). Dwelling count not verified. |
| public/Ifc2x3_Duplex_Architecture.ifc (already in repo) | same Duplex dataset | CC BY 4.0 | IFC2X3 | Revit | - | - | - | Reused, not re-downloaded. |

## Not downloaded (licence not clearly stated)

| file | URL | reason |
|---|---|---|
| AC20-FZK-Haus.ifc (IFC4, ArchiCAD 20, 7 IfcSpace, 2 storeys, single-family house) | https://www.ifcwiki.org/images/e/e3/AC20-FZK-Haus.ifc (index: https://www.ifcwiki.org/index.php?title=KIT_IFC_Examples) | No explicit licence found on KIT/ifcwiki page. Inspected then deleted. |
| Smiley West, OpenIFC repo (Auckland) | http://openifcmodel.cs.auckland.ac.nz | Per-model licences not verified; not fetched. |

Gap: no clearly-licensed IFC4 Archicad residential file and no file with IfcZone. Consider generating IfcZone groupings (per dwelling) on top of Duplex/Schependomlaan for tests.
