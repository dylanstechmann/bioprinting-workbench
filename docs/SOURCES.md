# Source ledger

Checked on 2026-11-01. Primary publications and official vendor/software documentation
are context, not calibration data. Bibliographic resolution is separate from claim support.
No source supports the synthetic numeric inputs or a complete scaffold-to-transplant workflow.
New observational timing rows are read-only literature context, separate from synthetic
inputs and never operating schedules; see the 0.7.0-dev ledger below.

| Source | Identifier / official URL | Supported context | Not inferred |
| --- | --- | --- | --- |
| Kolesky, Homan, Skylar-Scott & Lewis (2016), Three-dimensional bioprinting of thick vascularized tissues | https://doi.org/10.1073/pnas.1521342113 ; PMID 26951646 ; https://pmc.ncbi.nlm.nih.gov/articles/PMC4812707/ | Multimaterial cell-containing matrices and perfusable engineered vasculature | Our scaffold-first animation reproduces their printing or establishes a transplant-ready graft |
| Grigoryan et al. (2019), Multivascular networks and functional intravascular topologies within biocompatible hydrogels | https://doi.org/10.1126/science.aav9750 ; PMID 31048486 ; https://pmc.ncbi.nlm.nih.gov/articles/PMC7769170/ | Complex multivascular hydrogel architecture with projection stereolithography, a different fabrication modality | Our extrusion geometry reproduces this work or our tracer proves endothelial or organ function |
| CELLINK, official BIO X product material | https://www.cellink.com/bioprinting/bio-x-3d-bioprinter/ | Enclosed printer, cartridges/printheads and culture-vessel-compatible build surface as equipment vocabulary | Exact dimensions, hardware selection, commercial endorsement or operating parameters |
| Three.js official documentation | https://threejs.org/docs/ | WebGL scene construction and OrbitControls | Scientific validity of any rendered biology |

The publication metadata and primary-source full texts on PMC were accessed and examined
during development. Both DOIs resolved successfully through the citation-check tool on
2026-11-01; titles match the entries above. No images, protocols or datasets were copied.
Identifier-check results, including any unreachable services, are reported separately in
`VERIFICATION.md`. Source review was agent-run, not independent expert review.

Local read-only references: `regen-workbench/RESEARCH_DESK.md` and
`RESEARCH_PHILOSOPHY.md`; `uniStemCourseSimulators/frontend/src/components/PipetteBench3D.tsx`;
`ieee/ieee/mule-dynamics-studio/{README.md,app.js,core.js}`; `machine-cad-agent/web/index.html`.
These informed separation of evidence, model and renderer. No sibling code or data copied.

The procedure walkthrough added on 2026-11-01 (`docs/PROCEDURE.md` and the in-app panel)
cites only the three sources above; no new source was introduced. The Kolesky and
Grigoryan attributions were checked against the open-access full text and abstract
respectively during development, including the Grigoryan rodent-model deployment stated
in the paper's abstract. Registry title matches alone do not establish claim support.

## 0.7.0-dev cell-learning ledger (agent-run, November 1, 2026)

Six new research DOIs resolved with no registry flags; no expected-title comparison was
supplied, so these are resolutions, not automated title MATCH results. Official NHGRI
definitions and ATCC's primary-cell guide were read directly, not DOI-verified. Full-text
claim locators and review limitations are in `cell-evidence-audit.json`; registry resolution
alone never upgrades a claim. No paper figure, culture recipe or dataset was copied.

| Source | Identifier | Supported scope | Not inferred |
| --- | --- | --- | --- |
| Bhat et al. (2021), Expansion and characterization of bone marrow derived human mesenchymal stromal cells in serum-free conditions | 10.1038/s41598-021-83088-1; PMC7873235 | Figure 4 caption's condition-dependent population doubling observations | Universal MSC interval, schedule, transfer of distinct P4–P5 endpoints |
| Ghule et al. (2011), Reprogramming the pluripotent cell cycle: Restoration of an abbreviated G1 phase in human induced pluripotent stem (iPS) cells | 10.1002/jcp.22440; PMC3045197 | Results/Figure 6 cell-cycle observation | Population doubling time or rate for differentiated derivatives |
| Halliwell et al. (2020), Nucleosides Rescue Replication-Mediated Genome Instability of Human Pluripotent Stem Cells | 10.1016/j.stemcr.2020.04.004; PMC7355123 | Replication stress/damage/mitotic endpoints in studied PSC cultures | Repair recipe, cancer prevention, correction of existing mutations or graft safety |
| Merkle et al. (2017), Human pluripotent stem cells recurrently acquire and expand dominant negative P53 mutations | 10.1038/nature22312; PMC5427175 | Selection/expansion of mutant subpopulations, Results/Figure 3d | Every culture becomes malignant, individual cancer probability |
| Sturm et al. (2019), Human aging DNA methylation signatures are conserved but accelerated in cultured fibroblasts | 10.1080/15592294.2019.1626651; PMC6691995 | Specified donor-culture senescence observation, Results/Figure 1b | Universal fibroblast rate/lifespan or indefinite expansion |
| Yuan et al., Human assembloids recapitulate periportal liver tissue in vitro | 10.1038/s41586-025-09884-1; PMC12893922 | Periportal assembloid and Discussion limitations | Complete manufactured liver or seven-year manufacturing duration |

Yuan online date is December 17, 2025; journal issue February 2026, not contradictory
publication years. Official glossary/guide years in runtime metadata are access-year labels,
not independently established original publication dates. Consult the primary links through
`src/cell-evidence.js`. Culture equipment context uses ATCC only conceptually, without
recommended settings, products or handling instructions. Generic cell categories and
liver-specific identities are deliberately not treated as interchangeable.
## 0.8.0-dev recipe and method-evidence ledger (agent-run, November 1, 2026)

The owner explicitly authorized actionable laboratory recipes (2026-11-01, second
instruction), revising the earlier procedure boundary. Recipe cards restate published
open-access method parameters as cited third-person research descriptions with
per-parameter locators; nothing is directed at any person or animal and no safety,
efficacy, transplant-readiness or timeline-acceleration claim is made. Full provenance —
verbatim step quotes, fetched-section records, identifier checks and explicit
not-restated gaps — is in `method-recipes-audit.json`; the cards live in
`src/method-recipes.js` and `docs/METHOD_RECIPES.md`.

| Source | Identifier | Supported scope | Not inferred |
| --- | --- | --- | --- |
| Kurashima et al. (2024), Embryonic stem cells maintain high origin activity and slow forks to coordinate replication with cell cycle progression | 10.1038/s44319-024-00207-5; PMC11387781 | Mouse ES fork-dynamics findings, adverse miscoordination evidence, Methods culture conditions | Human outcomes, treatment safety, timeline acceleration or organ production |
| Halliwell et al. (2020), Nucleosides Rescue Replication-Mediated Genome Instability (recipe parameters) | 10.1016/j.stemcr.2020.04.004; PMC7355123 | Experimental Procedures parameters (vitronectin coating, media, passaging, nucleoside formulation) as cited research description | Universal use instructions, safety, validation, transplant readiness |
| Bhat et al. (2021), Expansion and characterization of BM-MSCs (recipe parameters) | 10.1038/s41598-021-83088-1; PMC7873235 | Materials and methods parameters (seeding densities, control medium, harvest/P5 conditions, P3-P5 kinetics window) as cited research description | Universal MSC protocol, proprietary media compositions, pooled interval |

Registry resolution alone never upgrades a claim; recipe provenance is recorded from
the fetched full texts, not from citation metadata. Source review remains agent-run.

## 0.10.0-dev aging-evidence ledger (agent-run, November 2, 2026; added retroactively)

Four geroscience abstracts fetched from the Europe PMC REST API on 2026-11-02; verbatim
quotes and locators in `docs/aging-evidence-audit.json`.

| Source | Identifier | Supported scope | Not inferred |
| --- | --- | --- | --- |
| Lopez-Otin et al. (2013), The hallmarks of aging | 10.1016/j.cell.2013.05.039; PMID 23746838 | Review framing: nine hallmarks, interconnectedness | Any therapy, timeline or intervention claim |
| Lopez-Otin et al. (2023), Hallmarks of aging: An expanding universe | 10.1016/j.cell.2022.11.001; PMID 36599349 | Twelve hallmarks and the three-premise definition | Any demonstrated human deceleration/reversal of aging |
| Ocampo et al. (2016), In vivo amelioration of age-associated hallmarks by partial reprogramming | 10.1016/j.cell.2016.11.052; PMID 27984723 | Mouse in-vivo cyclic-OSKM findings; in-vitro premise sentence | Human outcomes, safety or any life-extension claim |
| Conboy et al. (2005), Rejuvenation of aged progenitor cells by exposure to a young systemic environment | 10.1038/nature03260; PMID 15716955 | Mouse heterochronic parabiosis findings | Human application or any blood-product use |

## 0.11.0-dev applications ledger (agent-run, November 2, 2026)

Twelve abstracts fetched from the Europe PMC REST API on 2026-11-02; verbatim quotes and
locators in `docs/applications-evidence-audit.json`.

| Source | Identifier | Supported scope | Not inferred |
| --- | --- | --- | --- |
| BIA-ALCL case report and literature review (2026) | 10.3389/fonc.2026.1889467; PMID 42625740 | Rare lymphoma primarily associated with textured implants; excision as primary treatment | Incidence quantification or implant-choice advice |
| Secondary procedures for breast implant complications, US 2019-2022 | 10.1097/sap.0000000000004800; PMID 42295736 | 74,756-discharge revision burden and patterns | Per-implant complication probabilities |
| Complications following breast augmentation using injectable fillers (Kuwait) | 10.1159/mpp/adpag032; PMID 42848728 | 10-patient complication series; harms of unregulated shortcuts | Complication rates for regulated methods |
| CAL/SVF preliminary feasibility case series | 10.1007/s00266-026-06092-8; PMID 42420658 | 12-month MRI retention 76.4-84.0% in six patients | Universal fat-graft retention expectations |
| Prophylactic superdrained DIEP flap systematic review | 10.1097/gox.0000000000008185; PMID 42903308 | DIEP gold-standard framing; complication ranges across 2,964 flaps | Comparison against implant or grafting outcomes |
| Bioprinting of adipose tissue graft with enhanced neo-vessel formation in vivo | 10.1002/adhm.202500627; PMID 40509638 | Animal 8-week printed-graft vascularization result | Any human breast or soft-tissue result |
| Support bath bioprinting of mature adipocytes in gellan gum | 10.48130/els-0026-0006; PMID 42780948 | In-vitro printed adipose cell models for early drug testing | A tissue graft or validated drug-testing platform |
| Kang et al. (2016), ITOP human-scale tissue constructs | 10.1038/nbt.3413; PMID 26878319 | Human-scale printed bone/cartilage/muscle constructs; 100-200 um diffusion-limit context | Any human application or solid-organ result |
| Advancements in 3D skin bioprinting (review) | 10.1088/2631-7990/ad878c; PMID 39569402 | Field status; vascularization/safety/automation barriers | Any clinical result or product endorsement |
| 3D bioprinting of prefabricated artificial skin (nude mice) | 10.7150/thno.104854; PMID 40083946 | Skin plus appendage regeneration in mouse wounds | Any human result |
| Towards establishing human body-on-a-chip systems | 10.1186/s13287-022-03130-5; PMID 35987699 | Multi-organ chip research directions | A validated drug-testing replacement |
| DLP bioprinting of auricular constructs (rat cells, nude mice) | 10.1186/s13287-026-05156-5; PMID 42399996 | Full-scale printed ears with cartilage-like matrix in animals | Any human auricular result |

## 0.12.0-dev geroscience ledger (agent-run, November 2, 2026)

Four abstracts fetched from the Europe PMC REST API on 2026-11-02; verbatim quotes and
locators in `docs/geroscience-evidence-audit.json`.

| Source | Identifier | Supported scope | Not inferred |
| --- | --- | --- | --- |
| Senolytics for cancer treatment: complexities and opportunities (2026) | 10.1080/14728222.2026.2738910; PMID 42775553 | Senolytic translation constraints, adverse effects, targeting-risk caveats | Any dosing, aging-intervention use or safety claim |
| Harrison et al. (2009), Rapamycin fed late in life extends lifespan in genetically heterogeneous mice | 10.1038/nature08221; PMID 19587680 | Mouse lifespan extension (three sites, 600-day start) | Human outcomes or anti-aging-versus-cancer attribution |
| NAD+ and its anti-aging effects in the context of longevity and menopause (2026) | 10.2174/0113895575469704260805105227; PMID 42669985 | NAD+ decline framing; NMN/NR translation limits | Supplementation recommendation or human efficacy |
| Horvath (2013), DNA methylation age of human tissues and cell types | 10.1186/gb-2013-14-10-r115; PMID 24138928 | Multi-tissue methylation clock properties | That changing the clock changes aging |

## 0.13.0-dev hardware-reference ledger (agent-run, November 2, 2026)

Reference prices are **authored indicative estimates**, not quotes and not current. Public
vendor pages (Adafruit, Creality, Fisher, Sigma-Aldrich, Thermo Fisher) were attempted
for price anchoring on 2026-11-02 and timed out from this environment; the validator keeps
a fetched-list-price path (source URL + fetch date required) for future anchored numbers,
and none are present today. Full list and disclaimers in `docs/HARDWARE_COSTS.md`.

| Category | Parts | Basis | Not claimed |
| --- | --- | --- | --- |
| Motion platform | FDM printer base, NEMA17 spares, GRBL/RAMPS-class controller, 12 V PSU | Authored estimate bands; representative vendor category URLs | Any current price, quote, or purchase recommendation |
| Extrusion toolhead | Syringe-pump extruder hardware; carriage filament (open-perfusion-rig companion) | Authored estimate bands | Any current price; the printed carriage is not a sterile fluid path |
| Bioink materials | Alginate, gelatin, CaCl2 one-time; medium and FBS recurring | Authored estimate bands | Any current price, recipe validity, or culture instruction |
| Sterile culture (optional) | Pressure sterilizer, laminar hood, used CO2 incubator, microscope | Authored estimate bands | Any current price; sterilization or contamination control guarantee |
| Measurement/QC | Milligram scale, pH meter, USB temp logger | Authored estimate bands | Any current price; measurement certification |
| Consumables (recurring) | Syringes/needles, dishes/flasks, 0.22 µm filters, gloves/disinfectant | Authored estimate bands | Any current price; sterility guarantee |

## 0.14.0-dev tissue-evidence ledger (agent-run, November 2, 2026)

Twelve abstracts fetched from the Europe PMC REST API on 2026-11-02; verbatim quotes and
locators in `docs/tissue-evidence-audit.json`. The dental entries additionally cite the
regen-workbench dental track (read-only companion) for trial-level honesty; the
genome-restore idea cites the base-editing-evidence repo (read-only companion) for
editing-rate and coverage limits. Neither companion repo was modified.

| Source | Identifier | Supported scope | Not inferred |
| --- | --- | --- | --- |
| 3D bioprinting and scaffold technology for lung diseases (2026) | 10.1016/j.bioadv.2026.215240; PMID 42887177 | Lung disease-modeling and regenerative-scaffold review | Any printed gas-exchanging lung or human result |
| Gingival mechanotransduction bioconstructs (2025) | 10.7150/thno.114503; PMID 40521200 | Human gingival fibroblasts in collagen/omega-3 bioink, in vitro | Grafted, vascularized or host-integrated gingiva |
| Redefining gingival substitutes (2026) | 10.1016/j.bioadv.2026.215082; PMID 42531828 | Prevascularized CollMA/HAMA bioinks, 14-day in-vitro networks | Host anastomosis, epithelial seal, durability |
| Bioprinting PDLSC-laden collagen scaffolds (2024) | 10.1021/acsami.4c13830; PMID 39467547 | PDLSC bioink characterization; mouse subcutaneous biocompatibility | Oriented, load-bearing PDL insertion in humans |
| Alveolar bone-PDL-cementum nanocomposite scaffolds (2026) | 10.3390/biomimetics11060425; PMID 42345714 | Preclinical periodontal-complex scaffold review | Human periodontal regeneration |
| Dental pulp regeneration scoping review (2026) | 10.1177/19373368261485519; PMID 42712105 | 13 preclinical bioprinting studies, 2018-2026 | Any human bioprinted dental pulp result |
| Silk-derived 3D-bioprinted neural scaffolds review (2026) | 10.3390/life16060892; PMID 42355420 | Neural-repair scaffold materials and design review | Restored human nerve function |
| One-step coaxial aligned vascularized muscle (2026) | 10.1088/1758-5090/ae9597; PMID 42556410 | Aligned, vascularized in-vitro muscle constructs | Implanted, innervated or force-producing human grafts |
| Myonuclei morphology analysis pipeline (2026) | 10.1016/j.isci.2026.116961; PMID 42571222 | Validated human myonuclear quantification (position, shape, 3D orientation) | Any method to produce or print that architecture |
| Bioprinting vascularized skin analogs: a stepwise approach (2025) | 10.1093/burnst/tkaf018; PMID 40718701 | Modalities, inks and cell sourcing for vascularized skin | Clinically transplanted vascularized printed skin |
| The epigenetic rejuvenation promise (2026) | 10.1016/j.arr.2026.103009; PMID 41490578 | Lineage-preserving partial-reprogramming map and translational checklist | Any established human partial-reprogramming therapy |
| circRNA platform for safe partial reprogramming (2026) | 10.1186/s13287-026-05193-0; PMID 42907856 | Transient, non-integrating OSK expression rejuvenating senescent MSCs in vitro | Human dosing, schedules or in-vivo rejuvenation |

## 0.15.0-dev scaffold-evidence ledger (agent-run, November 2, 2026)

Ten abstracts fetched from the Europe PMC REST API on 2026-11-02; verbatim quotes and locators in
docs/scaffold-evidence-audit.json. The myonuclear-memory anchor for the second ideas-desk entry is
recorded in the 0.14 tissue-evidence table's companion source (Gundersen 2010, PMID 20713720).

| Source | Identifier | Supported scope | Not inferred |
| --- | --- | --- | --- |
| 3D bioprinting of thick vascularized tissues (2016) | 10.1073/pnas.1521342113; PMID 26951646 | Multimaterial extrusion, >1 cm constructs perfused on chip >6 wk | Implanted, anastomosed or human-transplanted tissue |
| Embedding biomimetic vascular networks via co-SWIFT (2024) | 10.1002/adma.202401528; PMID 39092638 | Coaxial sacrificial writing of branching multilayered vessels | Implanted, anastomosed or human vascular result |
| Sacrificial biofabrication for vascularization review (2026) | 10.1002/adma.202507747; PMID 40922624 | Concept, materials and technology taxonomy | Functional human vasculature |
| FRESH 3D bioprinting of collagen I, II, III (2025) | 10.1021/acsbiomaterials.4c01826; PMID 39622052 | Collagen-isoform FRESH scaffolds, in vitro | Tissue function, implantation or human result |
| Embedded cell-only bioprinting, meniscal fibrocartilage (2026) | 10.1016/j.mtbio.2026.103308; PMID 42326069 | MSC-only inks in support baths; confinement-directed alignment | Implanted graft or human result |
| Volumetric bioprinting optogenetics (2026) | 10.1002/adma.74563; PMID 42573182 | Tomographic printing + post-printing light control | Therapeutic or human application |
| DLP bioprinting bioink review (2026) | 10.1186/s13036-026-00718-w; PMID 42436547 | Resolution/speed/bioink landscape review | Clinically transplanted DLP-printed tissue |
| In-situ bioprinting design-rule framework (2026) | 10.1177/08853282261503314; PMID 42956823 | Point-of-care design rules mini-review | Bedside-printed human graft result |
| PEG-heparin-laminin GDNF gradient conduits (2015) | 10.1016/j.biomaterials.2015.08.054; PMID 26352518 | Reversible growth-factor gradients in synthetic nerve conduits | Restored human nerve function |
| 4D shape-morphing via vat photopolymerization (2026) | 10.3390/gels12050382; PMID 42196067 | Proof-of-concept programmed morphing in GelMA | Tissue-level or in-vivo application |

## 0.16.0-dev price-anchor ledger (agent-run, November 2, 2026)

Three vendor list prices fetched once and shipped as static values; the app performs no network
calls. Extraction required JSON-LD, og:price and itemprop agreement where available. All other
attempts (Sigma-Aldrich and Fisher 403; Creality ambiguous; wrong-product Adafruit candidate;
GitHub no list price; FBS size mismatch) are recorded in docs/HARDWARE_COSTS.md and stay
authored estimates.

| Source | Identifier | Supported scope | Not inferred |
| --- | --- | --- | --- |
| Adafruit product 324 (NEMA-17 stepper) | https://www.adafruit.com/product/324, fetched 2026-11-02 | Unit list price $14.00 | Any current price, any three-pack listing, or a purchase recommendation |
| Adafruit product 352 (12V 5A supply) | https://www.adafruit.com/product/352, fetched 2026-11-02 | List price $24.95 | Any current price or purchase recommendation |
| Thermo Fisher 10569010 (Gibco DMEM, GlutaMAX, 500 mL) | https://www.thermofisher.com/order/catalog/product/10569010, fetched 2026-11-02 | List price $27.41 | Any current price, suitability for any cell line, or purchase recommendation |

## 0.18.0-dev nozzle-shear evidence (agent-run, November 2, 2026)

One open-access CFD source fetched once and quoted verbatim (11 quotes with locators, mirrored in
docs/nozzle-shear-audit.json and tested for equality with the runtime catalog). Secondhand
restatements inside that paper (Blaeser et al., Liu et al., Müller et al.) are stored with basis
`secondhand-restatement`; the underlying studies are not open-access and were not fetched.

| Source | Identifier | Supported scope | Not inferred |
| --- | --- | --- | --- |
| Gómez-Blanco et al., Int J Bioprint 2023 | 10.18063/ijb.730; PMC10261129, fetched 2026-11-02 | CFD wall-shear values for a 22G conical tip and 0.4 mm nozzle with a fitted Cellink rheology (K = 87.906, n = 0.208) and its restated in-vitro viability context | Any viability prediction, cell-type or species specificity, print settings, or agreement of the idealized capillary model with their geometry |

## 0.19.0-dev genome-restore evidence (agent-run, November 2, 2026)

Four open-access sources fetched once and quoted verbatim (14 quotes with locators and source ids,
mirrored in docs/genome-restore-audit.json and tested for equality with the runtime catalog). The
module computes step verdicts from this catalog and upgrades nothing; zebrafish-source claims carry
validator-enforced research-context limitations.

| Source | Identifier | Supported scope | Not inferred |
| --- | --- | --- | --- |
| Takasugi et al., Genetics 2022 | 10.1093/genetics/iyab196; PMC8733422, fetched 2026-11-02 | CRISPR recording in zebrafish embryos: direction (cell history into barcodes), density limits | Any human result, any genome-restore capability |
| Waldvogel et al., Nat Rev Genet 2024 | 10.1038/s41576-024-00715-z; PMC11408116, fetched 2026-11-02 | Somatic mosaicism: no single original genome; clone expansion with age | Any restore or editing feasibility claim |
| Zhang et al., GPB 2025 | 10.1093/gpbjnl/qzaf034; PMC12449060, fetched 2026-11-02 | Editing landscape: locus-by-locus systems, off-target limits, preclinical status | Any whole-genome write path or safety claim |
| Alvarez-Palomo et al., Stem Cell Res Ther 2022 | 10.1186/s13287-022-02961-6; PMC9372949, fetched 2026-11-02 | Cord-blood banking as real screened starting material; iPSC trials context | Any product efficacy or personal therapy claim |

## 0.19.0-dev genome-restore evidence (agent-run, November 2, 2026)

Four open-access sources fetched once and quoted verbatim (14 quotes with locators and source ids,
mirrored in docs/genome-restore-audit.json and tested for equality with the runtime catalog). The
module computes step verdicts from this catalog and upgrades nothing; zebrafish-source claims carry
validator-enforced research-context limitations.

| Source | Identifier | Supported scope | Not inferred |
| --- | --- | --- | --- |
| Takasugi et al., Genetics 2022 | 10.1093/genetics/iyab196; PMC8733422, fetched 2026-11-02 | CRISPR recording in zebrafish embryos: direction (cell history into barcodes), density limits | Any human result, any genome-restore capability |
| Waldvogel et al., Nat Rev Genet 2024 | 10.1038/s41576-024-00715-z; PMC11408116, fetched 2026-11-02 | Somatic mosaicism: no single original genome; clone expansion with age | Any restore or editing feasibility claim |
| Zhang et al., GPB 2025 | 10.1093/gpbjnl/qzaf034; PMC12449060, fetched 2026-11-02 | Editing landscape: locus-by-locus systems, off-target limits, preclinical status | Any whole-genome write path or safety claim |
| Alvarez-Palomo et al., Stem Cell Res Ther 2022 | 10.1186/s13287-022-02961-6; PMC9372949, fetched 2026-11-02 | Cord-blood banking as real screened starting material; iPSC trials context | Any product efficacy or personal therapy claim |

## 0.21.0-dev vascular-supply evidence (agent-run, November 2, 2026)

Four open-access sources fetched once and quoted verbatim (10 quotes with locators, source ids
and topics, mirrored in docs/vascular-supply-audit.json and tested for equality with the runtime
catalog). The 100-200 um teaching band ships as claim data requiring two agreeing independent
anchors; all claims carry limitations.

| Source | Identifier | Supported scope | Not inferred |
| --- | --- | --- | --- |
| Mansouri & Leipzig, Biophys Rev 2021 | 10.1063/5.0048837; PMC10903443, fetched 2026-11-02 | Fickian transport basis; necrotic-core modeling conclusion; EC strategy progress | Any viability threshold for printed constructs |
| Seymour et al., Biofabrication 2022 | 10.1088/1758-5090/ac4fb5; PMC8988885, fetched 2026-11-02 | Printed resolution gap (100-300 um vs 10-50 um); in-vivo function requirements | Any claim a printed network meets them |
| Yeo et al., Biofabrication 2023 | 10.1088/1758-5090/ad0b3f; PMC10658349, fetched 2026-11-02 | 100-200 um band restated verbatim; anastomosis uncertainty | Band as a threshold; any anastomosis mechanism |
| Zhang et al., Acta Biomater 2025 | 10.1016/j.actbio.2025.06.006; PMC12277018, fetched 2026-11-02 | Second band restatement; mesoscale printing demonstration | Vascularized-tissue or human outcome |

## 0.21.0-dev vascular-supply evidence (agent-run, November 2, 2026)

Four open-access sources fetched once and quoted verbatim (10 quotes with locators, source ids
and topics, mirrored in docs/vascular-supply-audit.json and tested for equality with the runtime
catalog). The 100-200 um teaching band ships as claim data requiring two agreeing independent
anchors; all claims carry limitations.

| Source | Identifier | Supported scope | Not inferred |
| --- | --- | --- | --- |
| Mansouri & Leipzig, Biophys Rev 2021 | 10.1063/5.0048837; PMC10903443, fetched 2026-11-02 | Fickian transport basis; necrotic-core modeling conclusion; EC strategy progress | Any viability threshold for printed constructs |
| Seymour et al., Biofabrication 2022 | 10.1088/1758-5090/ac4fb5; PMC8988885, fetched 2026-11-02 | Printed resolution gap (100-300 um vs 10-50 um); in-vivo function requirements | Any claim a printed network meets them |
| Yeo et al., Biofabrication 2023 | 10.1088/1758-5090/ad0b3f; PMC10658349, fetched 2026-11-02 | 100-200 um band restated verbatim; anastomosis uncertainty | Band as a threshold; any anastomosis mechanism |
| Zhang et al., Acta Biomater 2025 | 10.1016/j.actbio.2025.06.006; PMC12277018, fetched 2026-11-02 | Second band restatement; mesoscale printing demonstration | Vascularized-tissue or human outcome |

## 0.29.0-dev experiment-evidence ledger (agent-run, December 30, 2026)

Six open-access primary sources fetched once and quoted verbatim (12 quotes with locators,
species tags, and source IDs, mirrored in `docs/experiment-evidence-audit.json`, tested for
exact parity with `src/experiment-evidence.js`, and cross-checked by `scripts/check-citation-ledger.mjs`
against `src/experiment-benchmarks.js` and `src/unit-bridge.js`). Idealized transport benchmarks
and literature context only; no biological validation, calibration, or clinical readiness is implied.

| Source | Identifier | Supported scope | Not inferred |
| --- | --- | --- | --- |
| Skylar-Scott et al., Sci Adv 2019 | 10.1126/sciadv.aaw2459; PMC6731072 (CC-BY-NC 4.0), fetched 2026-12-30 | SWIFT avascular EB construct necrotic core / ~0.8 mm viable rim (Fig. 3A–B) and 250 µL/min hyperoxygenated perfusion (Fig. 3D) | Viability-threshold prediction from anoxia contour or clinical tissue function |
| Carroll et al., Front Bioeng Biotechnol 2021 | 10.3389/fbioe.2021.591126; PMC8188180 (CC-BY 4.0), fetched 2026-12-30 | Recessed 1.5 mm agarose dish geometry, day-0 core O₂ & Qm for porcine BMSCs/CCs/FPSCs (Fig. 3A–B), and Table 1 `Km = 63 µmol/mm³` typo disclosure | Long-term adaptation, human translation, or tissue calibration |
| Li et al., Biotechnol Bioeng 2014 | 10.1002/bit.25241; PMC4284020 (CC-BY 3.0), fetched 2026-12-30 | Human articular chondrocyte `Km = 7.41 ± 0.32 × 10⁻⁹ mol/cm³` (`7.41 µM`) used as open-access anchor in Carroll `Km` sensitivity sweep | Universal `Km` across all cell types or hydrogels |
| Magliaro et al., Front Bioeng Biotechnol 2019 | 10.3389/fbioe.2019.00251; PMC6796794 (CC-BY 4.0), fetched 2026-12-30 | 1.25 mm HepG2 collagen slab geometry, 0.01 mol/m³ hypoxic overlying medium BC, density-dependent cooperative OCR (Table 2), and CC-BY Fig. 3 curves | Validity of linear OCR scaling or exact match to non-monotone early sensor readings |
| Wagner et al., Free Radic Biol Med 2011 | 10.1016/j.freeradbiomed.2011.05.024; PMC3147247 (author manuscript, PMC open access), fetched 2026-12-30 | Mammalian cell-culture OCR range (<1 to >350 amol/cell/s) and dissolved-O₂ aqueous medium context (Table 1) | Specific print-run uptake rate or construct viability |
| Sexton et al., Science 2025 | 10.1126/science.adj6152; PMC12490288 (author manuscript, PMC open access), fetched 2026-12-30 | `SimVascular/svVascularize` (`svv 0.0.58`) synthetic vascular forest synthesis context for outside-tool in-silico comparison | Printability, biocompatibility, or host anastomosis of generated forests |
