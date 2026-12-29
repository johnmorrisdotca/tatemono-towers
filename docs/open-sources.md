# Open sources looked at

A short look on 2026-12-29 for model files and drawings the first three landmarks could start from. The rule for copying a file: only public domain, CC0 or CC BY (with credit). Nothing marked non-commercial, no-derivatives or share-alike, nothing without a licence, nothing from paid model shops or map tiles. No downloaded code was run.

| Source | Licence | Used | Why |
| --- | --- | --- | --- |
| HAER NY-138 measured drawings, on Wikimedia Commons | Public domain | Yes | Exact elevations of statue, pedestal and fort, with drapery lines |
| Eiffel's book of 1900, plates on e-rara | Public domain | Yes | Plate I gives every panel height and pillar width |
| National Park Service statue statistics | Public domain | Yes | Heights |
| 3dmr.eu model 74, Statue of Liberty | Listed as CC0 | No | It points to an upload by someone else whose own licence is not CC0 |
| 3dmr.eu model 4, Eiffel Tower | Not confirmed | No | Taken from another site whose licence could not be confirmed |
| Wikimedia Commons `EiffelTower_fixed.stl` | CC BY-SA | No | Share-alike |
| Wikimedia Commons `Eiffel.stl` | CC0 | No | A print model, without the lattice this needs |
| Poly by Google, Statue of Liberty | CC BY 3.0 | No | Toy-like, not recognisably close up |
| Sketchfab scans of Liberty replicas | CC BY | No | A download needs an account |
| USGS, lidar point cloud of the Statue of Liberty | Public domain | No | The page gives a rendered picture, not the points |
| Smithsonian 3D and Open Access 3D models | CC0 | No | No scan of the statue or of Bartholdi's model found |
| Wikimedia Commons STL files of the statue | CC BY-SA | No | Share-alike |
| Laser scans by the National Park Service or HAER, and Open Heritage 3D | None seen | No | No file of the statue found |
| `louistrue/eiffel-tower-ifc` | MPL-2.0 | Ideas only | See below |
| `FoundryLG/project-eiffel` | Apache-2.0, with a separate licence for its content | Ideas only | See below |
| `hec-ovi/glb-buildings-skill` | MIT | Ideas only | See below |
| `achrefelouafi/ProceduralBuildingsThreeJS` | MIT | Ideas only | See below |
| `watsonbkeel/forbidden-city-3d` | MIT | Ideas only | See below |
| HAER NY-138 photographs 227 and 228 (the full-size copy of the face), on Wikimedia Commons | Public domain | Yes | Traced: the statue's face, front and profile |

## The five repositories

Their front pages (README) and file lists were read on 2026-12-29. Nothing was cloned or run, and no code, geometry, picture or number was taken from them.

- `louistrue/eiffel-tower-ifc` builds the tower from a published panel sequence and the 1900 plates, and checks its model for parts that touch nothing. That check is an idea for a later test.
- `FoundryLG/project-eiffel` is a schematic three.js tower in sections, each with its plates and a citation. Citing the plate for each part is worth keeping.
- `hec-ovi/glb-buildings-skill` describes a building as a list of floor bands. That suits later buildings.
- `achrefelouafi/ProceduralBuildingsThreeJS` repeats facade modules along each wall. Our ten-storey building repeats bays the same plain way.
- `watsonbkeel/forbidden-city-3d` generates halls in code with no outside models. Nothing in it applies to these three.


The other towers are traced from photographs and published papers. [NOTICE.md](../NOTICE.md) names each one, with its licence and what was taken from it. No photograph is in the package.
