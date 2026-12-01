# Fabrication Readiness Audit (R0 Visual-Asset Ceiling)

This repository is a personal hobby and learning project developed with AI assistance. Its browser scene uses five Blender-authored `.glb` equipment assets as illustrative visual props only. None of the geometry here is printable, dimensionally calibrated, hardware-controlled, or sterile, and nothing in this repository constitutes a fabrication release or clinical claim.

## Scope and R0 Ceiling

The five equipment GLBs recorded in `assets/manifest.json` (`bioprinter`, `incubator`, `microscope`, `perfusion-chamber`, `perfusion-pump`) are capped at **R0 (Visual Asset Only)**:

| Asset ID | GLB File | Readiness Level | Printability | Units | Slicing Applicable | Sterile Fluid Path |
| --- | --- | --- | --- | --- | --- | --- |
| `bioprinter` | `assets/bioprinter.glb` | `R0` | `non_printable_illustrative_artwork` | `arbitrary_illustrative_scene_units` | `false` | `false` |
| `incubator` | `assets/incubator.glb` | `R0` | `non_printable_illustrative_artwork` | `arbitrary_illustrative_scene_units` | `false` | `false` |
| `microscope` | `assets/microscope.glb` | `R0` | `non_printable_illustrative_artwork` | `arbitrary_illustrative_scene_units` | `false` | `false` |
| `perfusion-chamber` | `assets/perfusion-chamber.glb` | `R0` | `non_printable_illustrative_artwork` | `arbitrary_illustrative_scene_units` | `false` | `false` |
| `perfusion-pump` | `assets/perfusion-pump.glb` | `R0` | `non_printable_illustrative_artwork` | `arbitrary_illustrative_scene_units` | `false` | `false` |

Across the R0–R5 readiness ladder:
- **R0 (Visual Asset Only):** Illustrative browser artwork in arbitrary scene units. Not printable and not hardware-validated.
- **R1–R4:** Not applicable to `bioprinting-workbench` GLBs; `validateFabricationReadiness` fails closed if any asset or top-level report escalates above `R0`, sets `slicing_applicable: true`, or sets `sterile_fluid_path: true`.
- **R5 (Released):** Manual owner release only. Any tool output or readiness report claiming `level: "R5"` or `released: true` is rejected with a `RangeError`.

## Link-Only Sibling References

Physical hardware sketches and construction-concept registers live in separate repositories and are referenced here **link-only** (no sibling files, manifests, or code bytes are copied or imported into this repository):

- Perfusion pump/syringe-pusher sketch and software bounds: [open-perfusion-rig](https://github.com/dylanstechmann/open-perfusion-rig)
- Concept construction and robotics-interface register: [open-construction-equipment](https://github.com/dylanstechmann/open-construction-equipment)

For the workbench's equipment-to-concept mapping and software-only bounds context, see [LAB_FABRICATION_CONTEXT.md](LAB_FABRICATION_CONTEXT.md).

## Verification

- `src/fabrication-readiness.js` builds and validates the R0 report (`bioprinting-workbench/fabrication-readiness/1`) against `assets/manifest.json` SHA-256 digests.
- `scripts/check-fabrication-readiness.mjs --check` (wired as `npm run readiness:check` and inside `npm run verify:release`) verifies on-disk `.glb` byte lengths and SHA-256 digests against `assets/manifest.json` and checks byte-for-byte parity with `assets/fabrication-readiness.json`.
- `scripts/check-fabrication-readiness.mjs --write` regenerates `assets/fabrication-readiness.json` deterministically after verifying on-disk `.glb` digests.
