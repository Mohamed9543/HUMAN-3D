# 3D assets, sources and licenses

| Asset | Source | License |
| --- | --- | --- |
| 1,632 structures | [BodyParts3D 4.0](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/desc.html), an adult male | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 5 lung lobes | [Human Reference Atlas](https://humanatlas.io/3d-reference-library), male lung v1.4 | CC BY 4.0 |
| Archivo typeface | [Archivo](https://github.com/Omnibus-Type/Archivo), through Fontsource | SIL OFL 1.1 |

## Required attribution

> BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International

Publication: Mitsuhashi N. et al., *BodyParts3D: 3D structure database for anatomical concepts*, Nucleic Acids Research, 2009. [doi:10.1093/nar/gkn613](https://doi.org/10.1093/nar/gkn613)

The app shows the credits on the landing page, in the workspace and on every structure.

## What we changed

- Converted OBJ files to GLB with Meshopt compression, in meters and y up.
- Simplified the meshes from 6.7 to about 1.5 million triangles and recomputed the normals.
- Baked ambient occlusion into the vertices.
- Grouped the structures into systems, groups and organs.
- Scaled and positioned the lungs to fit the rib cage of this body. BodyParts3D has no lung lobes, so the fit is approximate.
- Chose the colors. They follow atlas conventions and are not measured from tissue.

## Rebuild the models

```bash
npm run assets:fetch
npm run assets:build
```

The raw files go to a temporary folder. Set `BP3D_CACHE` to keep them somewhere else.

## Replace or add models

The viewer reads only `client/public/models/catalog.json` and the packs it names:

- `packs`: system id to `{ file, structures, triangles }`.
- `structures`: `{ id, name, system, group, bbox, also?, source? }`. The `id` must equal the node name in the GLB.
- `organs`: `{ id, name, system, parts }`, where `parts` lists structure ids.

Geometry must use the coordinates in [ARCHITECTURE.md](ARCHITECTURE.md#rendering). An optional `_AO` vertex attribute holds the occlusion. Once a missing structure has a mesh, remove `unavailable` from its entry in `content.js`.

Check the license before adding an asset, and list it in the table above.
