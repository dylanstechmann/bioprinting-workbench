// Audited verbatim-fulltext evidence catalog for v0.29 real-experiment comparisons
// and the external SimVascular/svVascularize vascular-network benchmark.
// Pure browser ESM (no Node APIs, no network fetches). Every source is open-access
// on PubMed Central with verbatim quotes verified against the primary text.
// Reference context only: never biological validation, viability guarantee, or print protocol.
import { assertAllowedKeys, text } from './validation.js';

export const EXPERIMENT_EVIDENCE_SCHEMA = 'bioprinting-workbench/experiment-evidence/1';
export const EXPERIMENT_EVIDENCE_NOTICES = Object.freeze([
  'Agent-read open-access primary literature catalog for pre-registered experiment comparisons; not independent scientific review, not biological validation, and never a laboratory or clinical protocol.',
  'Carroll et al. 2021 Table 1 prints a unit typo for Km (63 umol/mm^3 = 63 mol/L, citing paywalled Heywood et al. 2010); this catalog discloses the typo verbatim and anchors Michaelis-Menten Km to open-access Li et al. 2014 (7.41 uM) alongside sensitivity checks.',
  'Published in-vitro hydrogel and embryoid-body observations remain specific to their tested cell lines, gels, and chambers; model hits and misses are reported side by side without extrapolation to clinical or human outcomes.',
]);

const SPECIES = Object.freeze(['human', 'porcine', 'mammalian-in-vitro', 'in-silico-and-human']);
const CONTEXTS = Object.freeze([
  'swift-benchmark',
  'carroll-benchmark',
  'km-parameter-audit',
  'magliaro-benchmark',
  'ocr-reference-range',
  'external-vascular-benchmark',
]);

const SOURCES = Object.freeze([
  {
    id: 'skylar-scott-2019-swift',
    doi: '10.1126/sciadv.aaw2459',
    journalYear: 'Sci Adv 2019',
    fullTextUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6731072/',
    license: 'CC-BY-NC 4.0',
    citation: 'Skylar-Scott MA, Uzel SGM, Nam LL, Ahrens JH, Truby RL, Damaraju S, Lewis JA. Biomanufacturing of organ-specific tissues with high cellular density and embedded vascular channels. Sci Adv. 2019;5(9):eaaw2459. doi:10.1126/sciadv.aaw2459',
  },
  {
    id: 'carroll-2021-agarose',
    doi: '10.3389/fbioe.2021.591126',
    journalYear: 'Front Bioeng Biotechnol 2021',
    fullTextUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8188180/',
    license: 'CC-BY 4.0',
    citation: 'Carroll SF, Buckley CT, Kelly DJ. Measuring and Modeling Oxygen Transport and Consumption in 3D Hydrogels Containing Chondrocytes and Stem Cells of Different Tissue Origins. Front Bioeng Biotechnol. 2021;9:591126. doi:10.3389/fbioe.2021.591126',
  },
  {
    id: 'li-2014-chondrocyte',
    doi: '10.1002/bit.25241',
    journalYear: 'Biotechnol Bioeng 2014',
    fullTextUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4284020/',
    license: 'CC-BY 3.0',
    citation: 'Li C, Oreffo ROC, Sengers BG, Tare RS. The effect of oxygen tension on human articular chondrocyte matrix synthesis: Integration of experimental and computational approaches. Biotechnol Bioeng. 2014;111(10):2043-2055. doi:10.1002/bit.25241',
  },
  {
    id: 'magliaro-2019-collagen',
    doi: '10.3389/fbioe.2019.00251',
    journalYear: 'Front Bioeng Biotechnol 2019',
    fullTextUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6796794/',
    license: 'CC-BY 4.0',
    citation: 'Magliaro C, Mattei G, Iacoangeli F, Corti A, Piemonte V, Ahluwalia A. Oxygen Consumption Characteristics in 3D Constructs Depend on Cell Density. Front Bioeng Biotechnol. 2019;7:251. doi:10.3389/fbioe.2019.00251',
  },
  {
    id: 'wagner-2011-ocr',
    doi: '10.1016/j.freeradbiomed.2011.05.024',
    journalYear: 'Free Radic Biol Med 2011',
    fullTextUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3147247/',
    license: 'author manuscript (PMC open access)',
    citation: 'Wagner BA, Venkataraman S, Buettner GR. The Rate of Oxygen Utilization by Cells. Free Radic Biol Med. 2011;51(3):700-712. doi:10.1016/j.freeradbiomed.2011.05.024',
  },
  {
    id: 'sexton-2025-svvascularize',
    doi: '10.1126/science.adj6152',
    journalYear: 'Science 2025',
    fullTextUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12490288/',
    license: 'author manuscript (PMC open access)',
    citation: 'Sexton ZA, Rutsche D, Herrmann JE, Hudson AR, Sinha S, Du J, Shiwarski DJ, Masaltseva A, Solberg FS, Pham J, Szafron JM, Wu SM, Feinberg AW, Skylar-Scott MA, Marsden AL. Rapid model-guided design of organ-scale synthetic vasculature for biomanufacturing. Science. 2025;388(6752):1198-1204. doi:10.1126/science.adj6152',
  },
]);

const CLAIMS = Object.freeze([
  {
    id: 'exp-bench-swift-avascular-rim',
    sourceId: 'skylar-scott-2019-swift',
    species: 'human',
    statement: 'An avascular 4.2 mm by 4.2 mm embryoid-body control tissue developed a necrotic core within 12 hours, with calcein-AM-positive cells restricted to an approximately 0.8 mm peripheral band.',
    verbatimQuote: 'We find that the control tissue (cross section, 4.2 mm by 4.2 mm) developed a necrotic core within 12 hours with viable, metabolically active cells (per calcein-acetoxymethyl (AM) ester staining) restricted to a narrow “band” (~0.8 mm thick) at the tissue periphery (Fig. 3B and fig. S8).',
    locator: 'Results, Cell viability in perfusable EB-based tissues (Fig. 3A-B)',
    supportStatus: 'reviewed',
    basis: 'primary-text',
    context: 'swift-benchmark',
    limitations: [
      'Calcein-AM ester staining measures intact esterase-active membranes after 12 hours, not direct local oxygen partial pressure; hypoxic cells may survive transiently on glycolysis before lysing.',
      'Compacted embryoid-body matrices have interstitial hydrogel channels and heterogeneous packing rather than uniform homogeneous diffusion.',
    ],
  },
  {
    id: 'exp-bench-swift-perfusion-250',
    sourceId: 'skylar-scott-2019-swift',
    species: 'human',
    statement: 'Bulk perfusable SWIFT tissue constructs were perfused after sacrificial ink evacuation at a volumetric flow rate of 250 uL/min using hyperoxygenated medium (95% O2, 5% CO2).',
    verbatimQuote: 'After printing, the tissue construct is warmed, the sacrificial ink is removed, and the resulting channels are perfused with hyperoxygenated medium (95% O2, 5% CO2) at a flow rate of 250 μl/min.',
    locator: 'Results, Bulk perfusable EB-based tissues (Fig. 3D)',
    supportStatus: 'reviewed',
    basis: 'primary-text',
    context: 'swift-benchmark',
    limitations: [
      'The 250 uL/min benchmark flow rate used hyperoxygenated medium (95% O2), whereas standard air-equilibrated incubator studies supply ~20% O2 (~0.185 mol/m^3); inlet oxygen concentration must be tracked separately.',
      'Benchtop perfusion setting for one in-vitro tissue mold, not a general or clinical perfusion protocol.',
    ],
  },
  {
    id: 'exp-bench-carroll-recess-geometry',
    sourceId: 'carroll-2021-agarose',
    species: 'porcine',
    statement: 'Carroll et al. seated cylindrical 5 mm diameter agarose constructs inside a 1.5 mm deep recess cut into a 3 mm acellular 2% agarose bed, leaving a 1.5 mm acellular agarose layer beneath the construct.',
    verbatimQuote: 'Sample test dishes were prepared by pouring acellular 2% agarose into cell culture dishes (Iwaki, Ø60 mm), thus creating a 3 mm deep agarose bed. A recess (1.5 mm deep, Ø5 mm) was created in the center of the dish, into which samples to be tested were placed (thus leaving a 1.5 mm deep agarose bed underneath the sample).',
    locator: 'Materials and Methods, Measurement of Local Oxygen Concentrations',
    supportStatus: 'reviewed',
    basis: 'primary-text',
    context: 'carroll-benchmark',
    limitations: [
      'Because the lower half of the 3 mm disc sits inside an acellular agarose recess above an impermeable dish bottom, a fully bathed cylinder overestimates center oxygen unless the recessed agarose bed is modeled.',
      'Porcine donor hydrogel assay geometry only; not a general bioprinted construct boundary condition.',
    ],
  },
  {
    id: 'exp-bench-carroll-day0-o2',
    sourceId: 'carroll-2021-agarose',
    species: 'porcine',
    statement: 'Measured center oxygen in 20M cells/mL porcine chondrocyte (CC) agarose constructs rose from 4.6% +/- 0.3% at day 0 to 7.6% +/- 0.7% at day 24, while BMSC constructs rose to 4.2% +/- 0.3% and FPSC constructs remained near 3.0% +/- 1.0%.',
    verbatimQuote: 'By day 24, O2c levels had increased in BMSC constructs (4.2% ± 0.3) and were similar to those observed in FPSC seeded constructs (3.0% ± 1.0). The oxygen levels in CC constructs also increased over the duration of the study (from 4.6% ± 0.3 at day 0 to 7.6% ± 0.7 at day 24), whereas no significant change in oxygen levels were measured in FPSC constructs.',
    locator: 'Results, Influence of Cell Source on Oxygen Gradients (Fig. 3A)',
    supportStatus: 'reviewed',
    basis: 'primary-text',
    context: 'carroll-benchmark',
    limitations: [
      'Porcine BMSC, FPSC, and articular chondrocyte constructs in 2% agarose; cellular consumption drifts substantially over 24 days of chondrogenic culture.',
      'Using Carroll et al. fitted Qm values to reproduce Carroll et al. day-0 O2c is a published-parameter consistency check, not an independent out-of-sample test.',
    ],
  },
  {
    id: 'exp-bench-carroll-qm-drop',
    sourceId: 'carroll-2021-agarose',
    species: 'porcine',
    statement: 'Inverse finite-element fitting in Carroll et al. estimated day-0 Qm of 43.2 +/- 6.2 amol/cell/s for porcine BMSCs (dropping ~70% to 13.1 +/- 0.6 by day 24) and 18.1 +/- 0.6 amol/cell/s for chondrocytes (14.9 +/- 0.9 by day 24).',
    verbatimQuote: 'FE modeling of oxygen transport revealed that BMSCs were found to have highest cellular oxygen consumption rate at day 0 (Figure 3B), but this value dropped by approximately 70% (Qm = 43.2 ± 6.2 vs. 13.1 ± 0.6 amol/cell/s) to a level similar to that of CCs by day 24. The CC oxygen consumption rate remained relatively unchanged throughout the study (Qm = 18.1 ± 0.6 vs. 14.9 ± 0.9 amol/cell/s)',
    locator: 'Results, Influence of Cell Source on Oxygen Gradients (Fig. 3B)',
    supportStatus: 'reviewed',
    basis: 'primary-text',
    context: 'carroll-benchmark',
    limitations: [
      'Qm values are model-inferred parameters conditioned on Carroll et al. axisymmetric FE assumptions and porcine cells, not direct respirometry of human bioprinted tissues.',
      'The 70% drop in BMSC Qm over 24 days shows that single constant-OCR assumptions cannot hold across long culture windows.',
    ],
  },
  {
    id: 'exp-bench-carroll-km-typo',
    sourceId: 'carroll-2021-agarose',
    species: 'porcine',
    statement: 'Carroll et al. text and Table 1 print Km = 63 umol/mm^3 (equivalent to 63 mol/L, an unambiguous unit typo citing paywalled Heywood et al. 2010) alongside Dmedia = 3.0 x 10^-3 mm^2/s; benchmarks therefore anchor Km to open-access Li et al. 2014 (7.41 uM) and report sensitivity across 6.3, 7.41, and 63 uM.',
    verbatimQuote: 'The Michaelis-Menten constant, Km was set to 63 μmol/mm3 (Heywood et al., 2010). The construct was modeled as axisymmetric (Figure 2C). Oxygen diffusion through the culture media, Dmedia (= 3.0 × 10–3 mm2/s), was assumed to be the same as in water',
    locator: 'Materials and Methods, Prediction of Oxygen Concentration (Table 1)',
    supportStatus: 'reviewed',
    basis: 'primary-text',
    context: 'km-parameter-audit',
    limitations: [
      '63 umol/mm^3 equals 63 mol/L (>340,000x air-equilibrated dissolved oxygen), proving a printed unit typo in Carroll et al. Table 1 and Methods text.',
      'Heywood et al. 2010 is paywalled and was not fetched; this workbench refuses to guess the paywalled figure and instead uses verified open-access Li et al. 2014 (7.41 uM) plus an explicit Km sensitivity sweep (6.3, 7.41, and 63 uM).',
    ],
  },
  {
    id: 'exp-bench-li-chondrocyte-km',
    sourceId: 'li-2014-chondrocyte',
    species: 'human',
    statement: 'Direct oxygen-depletion curve fitting for human articular chondrocytes measured a Michaelis-Menten half-saturation constant Km of 7.41 +/- 0.32 x 10^-9 mol/cm^3 (7.41 uM = 7.41 x 10^-3 mol/m^3).',
    verbatimQuote: 'the Michaelis–Menten constant (Km), that is, the oxygen concentration at which half-maximum uptake rate (Qcell/2) occurred, was found to be 7.41 ± 0.32 × 10−9 [mol cm−3] based on the [O2] depletion curve over time.',
    locator: 'Results, Oxygen consumption kinetics of human articular chondrocytes',
    supportStatus: 'reviewed',
    basis: 'primary-text',
    context: 'km-parameter-audit',
    limitations: [
      'Measured in human articular chondrocytes from osteoarthritis surgical donors in suspension/pellet depletion assays; Km can differ by cell lineage, density, and hydrogel microenvironment.',
      'Used here as an open-access audited Km anchor (7.41 uM) rather than a universal mammalian constant.',
    ],
  },
  {
    id: 'exp-bench-magliaro-geometry-bc',
    sourceId: 'magliaro-2019-collagen',
    species: 'human',
    statement: 'Magliaro et al. modeled 1D transient oxygen transport C(z, t) through a 1.25 mm thick, 7.5 mm radius HepG2 collagen gel with an impermeable sensor base and a uniform constant-concentration top boundary C(H, t) = Cb.',
    verbatimQuote: 'The oxygen concentration within the collagen gel of thickness H = 1.25 mm and radius of 7.5 mm is a function of both the vertical coordinate and time, C(z, t). The bulk environment (i.e., culture medium) directly above the collagen gel is assumed to maintain a uniform and time-invariant oxygen concentration, C(H, t) = Cb, representing the hypoxic boundary.',
    locator: 'Materials and Methods, Mathematical Model',
    supportStatus: 'reviewed',
    basis: 'primary-text',
    context: 'magliaro-benchmark',
    limitations: [
      'Assumes 1D purely vertical diffusion across a wide disc (radius/height = 6) with an instantaneous hypoxic step at z = H; any radial leakage or finite mixing delay in the bioreactor is omitted.',
      'Human HepG2 hepatoma cell line in collagen gel only; not primary human hepatocytes or vascularized constructs.',
    ],
  },
  {
    id: 'exp-bench-magliaro-hypoxic-medium',
    sourceId: 'magliaro-2019-collagen',
    species: 'human',
    statement: 'In the presence of the collagen hydrogel, the overlying sodium-bisulfite hypoxic medium maintained a measured constant oxygen concentration of 1 x 10^-2 mol/m^3 (Theta_b = 0.05) rather than 0 mol/m^3.',
    verbatimQuote: 'Even though the medium was the same as that used for sensor calibration, we found that—in presence of the hydrogel—the oxygen concentration in the overlying medium was maintained at a constant level of 1·10−2 mol·m−3, instead of the expected 0 mol·m−3, during the whole experiment',
    locator: 'Materials and Methods, Oxygen Consumption Measurements',
    supportStatus: 'reviewed',
    basis: 'primary-text',
    context: 'magliaro-benchmark',
    limitations: [
      'Empirical chamber boundary condition specific to Magliaro et al. bisulfite-deoxygenated bioreactor; raw experimental time-series files are not published, so workbench curve comparisons use figure-digitized points labeled accordingly.',
      'Residual sensor floor or boundary drift near 1 x 10^-2 mol/m^3 can separate experimental plateaus from ideal 1D PDE steady states.',
    ],
  },
  {
    id: 'exp-bench-magliaro-cooperative-ocr',
    sourceId: 'magliaro-2019-collagen',
    species: 'human',
    statement: 'Increasing HepG2 density from 0.5M to 5.0M cells/mL in 3D collagen increased volumetric Vmax only sublinearly while decreasing per-cell sOCR (122 to 26 amol/cell/s) and raising apparent Km (4.1 to 28 uM), indicating cooperative density-dependent consumption.',
    verbatimQuote: 'Notably, the expected increase in Vmax with increasing cell density was concomitant with a decrease in sOCR and an increase in Km, both of which suggest the presence of cooperative behavior in the cell oxygen consumption characteristics, which are dependent on cell density.',
    locator: 'Results and Discussion, Table 2',
    supportStatus: 'reviewed',
    basis: 'primary-text',
    context: 'magliaro-benchmark',
    limitations: [
      'Demonstrates why linearly extrapolating single-cell OCR across a 10x density jump fails badly; exact scaling laws depend on cell type, matrix, and culture state.',
      'In-vitro HepG2 collagen findings only, not validated across primary organs or clinical grafts.',
    ],
  },
  {
    id: 'exp-bench-wagner-ocr-range',
    sourceId: 'wagner-2011-ocr',
    species: 'mammalian-in-vitro',
    statement: 'Compiled measurements of mammalian cell oxygen utilization in culture span more than two orders of magnitude, from below 1 to above 350 amol/cell/s, loosely correlating with cell volume and protein content.',
    verbatimQuote: 'Measured rates of oxygen utilization by mammalian cells in culture range from <1 to >350 amol cell-1 s-1. There is a loose positive linear correlation of the rate of oxygen consumption (OCR) by mammalian cells in culture with cell volume and cell protein.',
    locator: 'Abstract & Results, Table 1',
    supportStatus: 'reviewed',
    basis: 'primary-text',
    context: 'ocr-reference-range',
    limitations: [
      'Heterogeneous compilation across diverse cultured mammalian cell lines and assay methods; a >350-fold span means no single generic OCR value predicts an untested cell type.',
      'Culture respirometry rates do not equal in-vivo tissue metabolic rates.',
    ],
  },
  {
    id: 'exp-bench-sexton-svvascularize',
    sourceId: 'sexton-2025-svvascularize',
    species: 'in-silico-and-human',
    statement: 'SimVascular/svVascularize accelerates synthetic vascular tree generation 230-fold and computationally vascularizes over 200 engineered and anatomic shapes as an open-source benchmark comparator.',
    verbatimQuote: 'Key algorithmic advances accelerate vascular generation 230-fold and enable application to arbitrarily complex shapes. We demonstrate that organ-scale vascular network models can be generated and used to computationally vascularize >200 engineered and anatomic models.',
    locator: 'Abstract & Data and materials availability',
    supportStatus: 'reviewed',
    basis: 'primary-text',
    context: 'external-vascular-benchmark',
    limitations: [
      'Computational vascular network generation is an in-silico design comparator; printed patency, endothelialization, thrombogenicity, and host anastomosis remain separate wet-lab and surgical challenges.',
      'Used strictly to benchmark in-repo vascular network topologies under matched construct volume and flow rules, never to claim biological or clinical validation.',
    ],
  },
]);

export function validateExperimentEvidenceCatalog(raw) {
  assertAllowedKeys(raw, ['schema', 'sources', 'claims'], 'experimentEvidenceCatalog');
  if (raw.schema !== EXPERIMENT_EVIDENCE_SCHEMA) throw new RangeError('Unknown experiment-evidence schema');
  if (!Array.isArray(raw.sources) || !Array.isArray(raw.claims)) throw new TypeError('Catalog needs sources and claims');
  if (raw.sources.length < 6) throw new RangeError('Experiment evidence catalog requires all 6 primary sources');
  if (raw.claims.length < 12) throw new RangeError('Experiment evidence catalog requires all 12 benchmark claims');

  const sourceIds = new Set();
  for (const s of raw.sources) {
    assertAllowedKeys(s, ['id', 'doi', 'journalYear', 'fullTextUrl', 'license', 'citation'], 'experimentEvidenceSource');
    text(s.id, 64, 'source.id');
    if (sourceIds.has(s.id)) throw new RangeError(`Duplicate source: ${s.id}`);
    sourceIds.add(s.id);
    if (typeof s.doi !== 'string' || !/^10\.[0-9]{4,}[^ ]+$/.test(s.doi)) throw new RangeError(`Malformed DOI for ${s.id}`);
    if (typeof s.fullTextUrl !== 'string' || !/^https:\/\/[^ ]+$/.test(s.fullTextUrl)) throw new TypeError(`fullTextUrl must be https for ${s.id}`);
    text(s.license, 64, 'source.license');
    text(s.journalYear, 64, 'source.journalYear');
    text(s.citation, 2000, 'source.citation');
  }

  const claimIds = new Set();
  const referencedSources = new Set();
  for (const c of raw.claims) {
    assertAllowedKeys(
      c,
      ['id', 'sourceId', 'species', 'statement', 'verbatimQuote', 'locator', 'supportStatus', 'basis', 'context', 'limitations'],
      'experimentEvidenceClaim',
    );
    const claimId = text(c.id, 96, 'claim.id');
    if (!claimId.startsWith('exp-bench-')) throw new RangeError(`Experiment evidence claim id must carry exp-bench- prefix: ${claimId}`);
    if (claimIds.has(c.id)) throw new RangeError(`Duplicate claim: ${c.id}`);
    claimIds.add(c.id);
    if (!sourceIds.has(c.sourceId)) throw new RangeError(`Claim ${c.id} references unknown source ${c.sourceId}`);
    referencedSources.add(c.sourceId);
    if (!SPECIES.includes(c.species)) throw new RangeError(`Unknown species for ${c.id}: ${c.species}`);
    if (!CONTEXTS.includes(c.context)) throw new RangeError(`Unknown context for ${c.id}: ${c.context}`);
    text(c.statement, 2000, 'claim.statement');
    if (c.statement.length < 40) throw new RangeError(`Statement too short for ${c.id}`);
    text(c.verbatimQuote, 2000, 'claim.verbatimQuote');
    if (c.verbatimQuote.length < 60) throw new RangeError(`Verbatim quote too short (<60 chars) for ${c.id}`);
    text(c.locator, 120, 'claim.locator');
    if (c.supportStatus !== 'reviewed') throw new RangeError(`Unsupported supportStatus for ${c.id}`);
    if (c.basis !== 'primary-text') throw new RangeError(`Experiment benchmark claims must use primary-text basis: ${c.id}`);
    if (!Array.isArray(c.limitations) || c.limitations.length < 1 || c.limitations.some(l => typeof l !== 'string' || !l.trim())) {
      throw new RangeError(`Claim ${c.id} requires non-empty honest limitations`);
    }
  }
  for (const sid of sourceIds) {
    if (!referencedSources.has(sid)) throw new RangeError(`Unreferenced source in experiment-evidence catalog: ${sid}`);
  }
  return structuredClone(raw);
}

const CATALOG = validateExperimentEvidenceCatalog({
  schema: EXPERIMENT_EVIDENCE_SCHEMA,
  sources: SOURCES,
  claims: CLAIMS,
});

export function getExperimentEvidenceCatalog() {
  return structuredClone(CATALOG);
}
