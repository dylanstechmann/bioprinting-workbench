# Lab fabrication context: bench equipment and link-only register anchors

Cross-domain reference for the workbench's bench equipment. This page is **link-only**: it
names sibling repositories, their register identifiers and one recorded digest, and it
copies or imports no bytes from them. It is not a fabrication release, not a construction
or robotics authorization, and not a physical validation of any equipment, bench or build.
The bioprinting workbench is a personal hobby and learning project developed with AI
assistance; its equipment is original illustrative artwork in arbitrary scene units, not
measured commercial hardware, and nothing here authorizes building anything.

## Bench equipment in this workbench

| Equipment | In this workbench | Honest limits |
| --- | --- | --- |
| Bioprinter | Original procedural and GLB artwork with an animated printhead; it deposits the synthetic scaffold shown in the browser scene. | Illustrative geometry; no motion control, no hardware connection, and no extrusion physics beyond the modeled teaching layers. |
| Incubator | Original artwork with a glass door; scene furniture for the culture story. | No temperature, gas or humidity control is modeled or claimed. |
| Microscope | Original inverted-microscope artwork used by the magnified cellular views. | Visual teaching magnification, not an instrument model or an imaging pipeline. |
| Perfusion chamber | Original artwork for the perfusion story; the workbench runs no fluid solver against it. | No flow, pressure or sterility model; the synthetic oxygen handoff is not a perfusion measurement. |

## Concept register anchors (open-construction-equipment, link-only)

The sibling [open-construction-equipment](https://github.com/dylanstechmann/open-construction-equipment)
repository keeps a concept-only construction register for its BUNKER-01 utility-enclosure
concept. Three of its humanoid-concept work packages are used here only as the nearest
available vocabulary anchors for the services a bench room would need if it were ever
built:

| Workbench equipment | Concept anchor | Why this anchor is the nearest one |
| --- | --- | --- |
| Perfusion chamber | RI-015 / BW-015 | The register's waterproofing, drainage and leak-containment work package; the nearest concept vocabulary for wet services under a perfusion bench. |
| Incubator | RI-019 / BW-019 | The register's ventilation, lighting, network, sensor and fire-systems fit-out package; the nearest concept vocabulary for a climate-controlled bench environment. |
| Bioprinter | RI-020 / BW-020 | The register's integrated-systems inspection and emergency-review package; the nearest concept vocabulary for bringing a machine into a bench system. |
| Microscope | RI-020 / BW-020 | The same integrated-systems inspection vocabulary; an inspection instrument is brought into the bench system rather than standing alone. |

These anchors are concept entries, not equipment requirements. The sibling export records
them as `humanoid-concept` work packages with `evidence_status: concept`, linked human
gates (BG-009, BG-010, BG-012) that are all unresolved, and release,
construction-authorization and physical-validation flags that are all false. Nothing in the
workbench asks for, schedules or performs any of that work, and no robotics capability is
claimed, authorized or implied.

Recorded component-manifest pin:
`e295a1fd6c7e1519a96bbef4bf86736b5f6d16b393f0f9151eaa8df93b44c736` - SHA-256 of the
sibling's synthetic `builds/bunker01/component-manifest.json` concept artifact (30
identities). The digest is quoted as a provenance reference only; no manifest bytes are
imported, and the pin does not transfer to anything in this repository.

## Perfusion bounds (open-perfusion-rig, link-only)

The sibling [open-perfusion-rig](https://github.com/dylanstechmann/open-perfusion-rig)
repository documents the software bounds of its syringe-pusher host and firmware: requested
flows above 2000 microlitres per minute and nonzero flows below 0.01 microlitres per minute
are rejected, barrel diameter is bounded to 1-40 millimetres, and segment durations are
bounded to 0.001-86400 seconds. Those are that repository's simulation-only bounds; they do
not establish delivered-flow accuracy, and they are cited here as reference points only.
The workbench has no pump control, no serial or hardware interface and no measured-flow
claim, and no fluid path, syringe, tubing or filter is represented as sterile.

## Boundaries

- Synthetic teaching content: no real cells, animals, people or equipment are connected.
- The workbench equipment remains illustrative artwork; the sibling registers remain
  concept-only planning artifacts. Neither is a fabrication release, and this page is not a
  build instruction.
- Nothing here authorizes robotics, construction, commissioning or physical work of any
  kind.
- Cross-repo links are provided for provenance; check the sibling repositories' own
  boundaries and licenses before reusing anything from them.
