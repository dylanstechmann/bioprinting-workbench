# Synthetic oxygen handoff: `synthetic-oxygen-profile/1`

This is a bounded, deterministic export of the workbench's synthetic slab oxygen
idealization for later cross-model comparison with `organoid-oxygen-lab`. It is a
software/model serialization, not a measurement, calibration, viability prediction,
transplant-readiness score or hypoxia threshold. The workbench is a personal hobby and
learning project developed with AI assistance; this handoff changes no biological claim.

## What is exported

The schema deliberately fixes `geometry` to `slab`. Two existing workbench models can
produce it:

- The dimensionless steady 1-D slab in `src/oxygen.js`. `handoffFromDemand` (or
  `handoffFromSlab`) maps its half-profile to physical units using a caller-supplied
  half-thickness `size_m`, diffusivity `diffusion_m2_s` and surface concentration
  `surface_concentration_mol_m3`. The mapping is
  `q = M size_m^2 / (D C0)`, so `M = q D C0 / size_m^2`, and
  `c(X)/C0 = 1 - q (1 - (X/size_m)^2) / 2` for `X` from the center/symmetry plane to the
  surface. This is a unit re-expression of the same dimensionless teaching model, not a
  new fit.
- The Krogh reference in `src/vascular-supply.js`. `handoffFromKrogh` exports its planar
  limit `L = sqrt(2 D C0 / M)` as a critical zero-order slab,
  `c(X) = M X^2 / (2 D)`, with zero concentration at the center and `C0` at the surface.
  The cylindrical Krogh profile is not exported and is not claimed to equal the slab.

`buildOxygenHandoff` serializes an explicitly supplied profile, including a
Michaelis-Menten profile computed elsewhere. The generic builder validates the contract;
it does not solve a new uptake law. `serializeOxygenHandoff` returns the canonical text.

## Contract fields and units

Exactly these top-level fields are present:

| Field | Meaning | Unit / rule |
| --- | --- | --- |
| `schema` | Contract identifier | `synthetic-oxygen-profile/1` |
| `source_repo` | Exporting repository | `bioprinting-workbench` |
| `source_revision` | Caller-supplied full git HEAD | lowercase hex, 40 or 64 characters |
| `geometry` | Idealization | `slab` |
| `size_m` | Half-thickness, center/symmetry plane to surface | m, finite `> 0` |
| `diffusion_m2_s` | Uniform diffusivity | m^2/s, finite `> 0` |
| `uptake_model` | Consumption law | `michaelis-menten`, `zero-order` or `none` |
| `vmax_mol_m3_s` | Maximum volumetric uptake | mol m^-3 s^-1; `null` for `none` |
| `km_mol_m3` | Michaelis constant | mol m^-3; `null` unless `michaelis-menten` |
| `surface_concentration_mol_m3` | Surface boundary concentration | mol m^-3, finite `>= 0` |
| `profile` | Half-profile | array of `{position_m, concentration_mol_m3}` |
| `synthetic` | Provenance marker | `true` |
| `boundaries` | Fixed interpretation flags | all three `true` |

`profile` runs from `position_m = 0` at the center/symmetry plane to
`position_m = size_m` at the surface. Positions are strictly increasing, finite and
non-negative; concentrations are finite, non-negative and monotone non-decreasing
from the center/symmetry plane to the surface. The array is bounded to 2-1001
points. The first and last positions must equal `0` and `size_m` exactly, and the
final concentration must equal `surface_concentration_mol_m3` exactly. Both
`buildOxygenHandoff` and `validateOxygenHandoff` (and therefore the serializer)
enforce these rules.

`source_revision` is a required caller parameter. The module does not run git or any
other process. The caller must supply the full HEAD it wants recorded. The example below
uses the base HEAD verified for the 2026-11-28 wave
(`6fb7c382468d4fbbfbe5601202f23714127e8c85`); the worktree itself is uncommitted, so that
value identifies the base commit, not a commit containing this module.

## Validation and serialization

Inputs are snapshotted with `structuredClone`, then passed through the project
canonicalizer. Cycles, nonfinite numbers, unsupported values and forged/extra fields are
rejected before a handoff is returned. The validator also rejects:

- short, uppercase or non-hex `source_revision` values;
- wrong `schema`, `source_repo`, `geometry` or `synthetic` markers;
- missing or false `boundaries` flags, or extra boundary keys;
- a `none` model carrying `vmax`/`km`, a `zero-order` model carrying `km`, or a
  `michaelis-menten` model missing either parameter;
- non-positive `size_m`/`diffusion_m2_s`/`km`, or a negative `vmax`/surface value;
- duplicate, decreasing, out-of-range, nonfinite or endpoint-mismatched positions;
- negative or nonfinite concentrations, or concentrations that decrease from the
  center/symmetry plane to the surface;
- a final profile concentration that differs from `surface_concentration_mol_m3`.

The only structural bounds are 2-1001 profile points and the project canonicalizer's
1 MB JSON limit. `size_m`, `diffusion_m2_s`, rates and concentrations otherwise accept any
finite value meeting the sign rules above. These are software bounds, not physiological
ranges or safety thresholds.

`serializeOxygenHandoff` uses the project's `sorted-json-lf/1` canonical form:
recursively sorted keys, `JSON.stringify` leaf formatting, UTF-8 and exactly one trailing
LF. The same handoff object therefore produces byte-identical text regardless of input
key order.

## Explicit non-equivalence with the spherical organoid model

The matching `organoid-oxygen-lab` export is a homogeneous **sphere** with radial
coordinates and, typically, Michaelis-Menten uptake. This export is a **slab** with a
center/symmetry plane and either zero-order uptake, no uptake, or an externally supplied
Michaelis-Menten profile. The differences are material:

- **Geometry:** a sphere's volume element grows as `r^2`; a slab's does not. Equal center
  distance does not imply equal volume-averaged oxygen or equal surface-to-volume ratio.
- **Uptake:** the workbench's slab model is zero-order (constant consumption); the
  organoid model's default is Michaelis-Menten. Even when both files say
  `michaelis-menten`, the geometries differ.
- **Boundary:** this schema has a fixed surface concentration and no surface
  mass-transfer coefficient. `transfer_m_s` in the organoid model is a surface
  mass-transfer coefficient, **not pump flow**; it is not part of this schema and is not
  comparable to a pump rate.
- **No calibration:** the two models are independent. Neither repository fits the other's
  parameters, and no shared dataset or biological measurement is used. A comparison is an
  illustrative model-form/geometry sensitivity exercise, never calibration, validation or
  evidence that either model describes a real tissue.

The fixed `boundaries` flags make these limits machine-readable:

- `not_a_pump_flow: true` - the profile is not a flow or perfusion measurement.
- `not_a_calibration: true` - nothing was fitted to the other model or to data.
- `threshold_not_hypoxia: true` - zero or low model concentration is not a hypoxia
  threshold, viability limit or safety boundary.

## Compare a fresh export with the sphere fixture

From this repository, write the slab fixture to a fresh file. The CLI emits
canonical UTF-8 JSON on standard output and reads the source revision from the input.

```sh
node scripts/export-slab-handoff.mjs tests/fixtures/oxygen-handoff/example-input.json > slab-handoff.json
```

With the sibling organoid-oxygen-lab package installed and its checkout alongside
this one, run the shape comparison into a fresh directory.

```sh
oxygenlab compare-handoffs slab-handoff.json ../organoid-oxygen-lab/examples/oxygen-handoff/handoff.json --out comparison
```

The report records both input byte digests and compares the profiles after dividing
positions by each profile's size and concentrations by its surface concentration.
The shapes reflect both models' geometry and uptake assumptions.

## API and example

```js
import { readFileSync } from 'node:fs';
import { handoffFromDemand, serializeOxygenHandoff } from './src/oxygen-handoff.js';

const input = JSON.parse(readFileSync('tests/fixtures/oxygen-handoff/example-input.json', 'utf8'));
const handoff = handoffFromDemand(input);
process.stdout.write(serializeOxygenHandoff(handoff));
```

The fixture uses `demand = 1.2`, `points = 41`, `size_m = 2e-4 m`,
`diffusion_m2_s = 2e-9`, `surface_concentration_mol_m3 = 0.2` and the base revision above.
It produces a 21-point half-profile with `vmax = 0.012 mol m^-3 s^-1`, a center
concentration of `0.08 mol m^-3` and a surface concentration of `0.2 mol m^-3`. The
canonical text is 1899 bytes and its SHA-256 is:

```
ed74a28a42374f21110409dbcb07eafc1d1a3ff0161f8605f12506f18e8e454d
```

Other entry points:

```js
handoffFromSlab(slabResult, { sourceRevision, size_m, diffusion_m2_s, surface_concentration_mol_m3 });
handoffFromKrogh(kroghResultOrRecord, { sourceRevision, points = 41 });
buildOxygenHandoff({ sourceRevision, size_m, diffusion_m2_s, uptake_model, vmax_mol_m3_s, km_mol_m3, surface_concentration_mol_m3, profile });
validateOxygenHandoff(handoff);
serializeOxygenHandoff(handoff);
```

No UI button is wired: the browser app has no trustworthy git HEAD and no dimensional
envelope controls for this export. Both the module and the command-line exporter use the
revision supplied by the caller.

## Committed-exporter replay (2026-11-30)

Agent-run, read-only replay recorded to pin reproducibility from the committed exporter
rather than from any uncommitted worktree bytes. This is a software provenance check of
the synthetic model, not a biological finding.

| Item | Value |
| --- | --- |
| Replay revision | `1bcec2af8a8670c12599a2216143766b5e1c016d` (current `main` HEAD) |
| Command | `node scripts/export-slab-handoff.mjs tests/fixtures/oxygen-handoff/example-input.json` |
| Input fixture SHA-256 | `91b7634d48ef27c5f6edc6d6d84ee83176c112c6eb624931dd72811580423dea` |
| Output SHA-256 | `ed74a28a42374f21110409dbcb07eafc1d1a3ff0161f8605f12506f18e8e454d` |
| Output size | 1899 bytes |
| Node | v24.18.1 |

`tests/oxygen-handoff.test.js` spawns this command and asserts the pinned input digest,
output digest and byte length, so the replay is part of the test suite, not only a note.

The exporter module (`handoffFromDemand`/`serializeOxygenHandoff` in
`src/oxygen-handoff.js`) and this fixture were first committed in
`813dac6e2a04d0072a0fc55eca01b1516a099d5d`, the direct child of the recorded base
`6fb7c382468d4fbbfbe5601202f23714127e8c85`. Replaying the module from an isolated
`git archive` snapshot of that commit with Node v24.18.1 reproduces the same bytes. The
command-line wrapper `scripts/export-slab-handoff.mjs` was first committed in
`dd412af9ba6bd7e90b6bd8aff736acf6982fe465` and reproduces them as well, so
reproducibility is established from the first committed exporter onward.

This does not establish which uncommitted bytes produced the original artifact: the
historical generator worktree was never captured, and the recorded `source_revision`
inside the fixture identifies the base revision, not a commit containing the exporter.

## Krogh planar-limit exporter (2026-12-01)

A second command-line exporter wraps `handoffFromKrogh` in the same bounded-read pattern
as the slab exporter (1 MB project limit, fatal UTF-8 decode, canonical output). The input
is a `validateVascularSupplyRecord`-shaped record from `src/vascular-supply.js` (`settings`
plus `parameterOrigin: "hypothetical-controls"`); an evaluated result carrying a `computed`
block is also accepted, and its `planarLimitUm` is cross-checked against the model before
export. The full source revision is supplied on the command line, never read from git:

```sh
node scripts/export-krogh-handoff.mjs tests/fixtures/oxygen-handoff/krogh-example-input.json --source-revision 5a590e3d81b0d6dea43f5d6fd8607bfdce682b5e > krogh-handoff.json
```

The fixture uses `diffusivityD_m2PerS = 2e-9`, `consumptionM_molPerM3S = 0.02`,
`inletC0_molPerM3 = 0.2` and `channelRadiusUm = 100`. The planar limit is
`L = sqrt(2 D C0 / M) = 2e-4 m`, and the exported critical zero-order slab is
`c(X) = M X^2 / (2 D)` from zero at the center/symmetry plane to `C0` at the surface; the
cylindrical Krogh profile is still not exported. The recorded base revision is
`5a590e3d81b0d6dea43f5d6fd8607bfdce682b5e` (the base commit used when the exporter fixture was recorded). The replay command
above records that historical revision to reproduce the 41-point canonical output of 3442 bytes with SHA-256:

```
4987c8a033a28d090216ac64ec8dcd5bcdba82b38208d32cee6da96f1b1baa26
```

`tests/krogh-handoff.test.js` spawns the command, asserts the pinned digest and byte
length, checks the arithmetic against `evaluateVascularSupply`, and rejects tampered
records (wrong `parameterOrigin`, out-of-range settings, missing settings, extra fields,
forged `computed.planarLimitUm`, bad revisions and bad usage).

The output is still a `geometry: "slab"` `synthetic-oxygen-profile/1` document, so the
sibling `organoid-oxygen-lab` comparison accepts it unchanged:

```sh
oxygenlab compare-handoffs krogh-handoff.json ../organoid-oxygen-lab/examples/oxygen-handoff/handoff.json --out comparison
```

As with the slab fixture, the comparison is an illustrative model-form/geometry
sensitivity exercise between two synthetic idealizations, never calibration or evidence
about a real tissue.

## Verification

`tests/oxygen-handoff.test.js` checks arithmetic against the dimensionless slab and the
Krogh planar limit, determinism and key-order independence, the pinned SHA-256, exact
field completeness, fixed boundary flags, Michaelis-Menten field rules, and rejection of
nonfinite, cyclic, forged and inconsistent inputs. The full suite and syntax check remain
the release gate. These are software checks of a synthetic model, not biological
validation.
