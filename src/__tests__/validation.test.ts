import { describe, expect, it } from 'vitest';
import modifiers from '../data/clinical-modifiers.json';
import conditions from '../data/conditions.json';
import diagnosticChains from '../data/diagnostic-chains.json';
import physicalConditions from '../data/physical-conditions.json';
import physicalFindings from '../data/physical-findings.json';
import { packFindings, unpackFindings } from '../lib/physicalCatalog';
import physicalSystems from '../data/physical-systems.json';
import assumptions from '../data/pretest-assumptions.json';
import tests from '../data/tests.json';
import gaps from '../data/pretest-evidence-gaps.json';
import {
  validateClinicalModifier,
  validateDiagnosticChain,
  validateDiagnosticTest,
  validateKnownConditionIds,
  validatePhysicalData,
  validatePretestAssumption
} from '../lib/validation';
import type { ClinicalCondition, ClinicalModifier, DiagnosticChain, DiagnosticTest, PhysicalCondition, PhysicalFinding, PhysicalSystem, PretestAssumption } from '../types';

describe('curated data', () => {
  it('keeps every physical finding and source intact in the compact offline catalog', () => {
    const catalog = packFindings(physicalFindings as PhysicalFinding[]);
    expect(unpackFindings(JSON.parse(JSON.stringify(catalog)))).toStrictEqual(physicalFindings);
    expect(JSON.stringify(catalog).length).toBeLessThan(JSON.stringify(physicalFindings).length * 0.6);
  });
  it('validates all curated diagnostic tests', () => {
    const issues = (tests as DiagnosticTest[]).flatMap(validateDiagnosticTest);
    expect(issues).toEqual([]);
  });

  it('validates all curated pretest assumptions', () => {
    const issues = (assumptions as PretestAssumption[]).flatMap(validatePretestAssumption);
    expect(issues).toEqual([]);
  });

  it('validates all curated clinical modifiers', () => {
    const issues = (modifiers as ClinicalModifier[]).flatMap(validateClinicalModifier);
    expect(issues).toEqual([]);
  });

  it('rejects conflicting effects instead of silently choosing one', () => {
    const modifier: ClinicalModifier = {
      ...(modifiers[0] as ClinicalModifier), direction: 'decreases',
      quantificationStatus: 'likelihood-ratio', likelihoodRatio: 0.3,
    };
    expect(validateClinicalModifier(modifier)).toEqual([]);
    expect(validateClinicalModifier({ ...modifier, probabilityFactor: 0.4 })).toContainEqual(
      expect.objectContaining({ field: 'quantificationStatus' }),
    );
    expect(validateClinicalModifier({ ...modifier, likelihoodRatio: 2 })).toContainEqual(
      expect.objectContaining({ field: 'direction' }),
    );
  });

  it('validates all curated diagnostic chains', () => {
    const curatedTests = tests as DiagnosticTest[];
    const issues = (diagnosticChains as DiagnosticChain[]).flatMap(chain =>
      validateDiagnosticChain(chain, conditions as ClinicalCondition[], curatedTests, curatedTests.flatMap(test => test.evidenceProfiles))
    );
    expect(issues).toEqual([]);
  });

  it('keeps German physical-exam labels unambiguous and references independent of English titles', () => {
    const labels = new Set<string>();
    for (const { conditionId, findingLabel, source } of physicalFindings) {
      const key = conditionId + ':' + findingLabel;
      expect(labels.has(key), key).toBe(false);
      labels.add(key);
      expect(source.sourceBox).toMatch(/^(?:Kapitel \d+|EBM-Box \d+\.\d+)$/);
    }
    const displayed = [
      ...physicalConditions.map(({ label }) => label),
      ...physicalFindings.map(({ findingLabel }) => findingLabel),
    ];
    for (const label of displayed) {
      // Split on non-letters, not ASCII word boundaries within words like Fußpulse.
      const words = label.toLowerCase().split(/[^\p{L}]+/u);
      expect(words, label).not.toContainEqual(expect.stringMatching(/^(with|without|detecting|patients|findings?|absent|missing|crackles|wheezing|murmur|chapter|pressure|or|and|the)$/));
    }
  });

  it('validates McGee physical-exam data', () => {
    const issues = validatePhysicalData(
      physicalSystems as PhysicalSystem[],
      physicalConditions as PhysicalCondition[],
      physicalFindings as PhysicalFinding[]
    );
    expect(issues).toEqual([]);
  });

  it('uses known centralized condition ids', () => {
    const issues = validateKnownConditionIds(
      conditions as ClinicalCondition[],
      tests as DiagnosticTest[],
      assumptions as PretestAssumption[],
      modifiers as ClinicalModifier[]
    );
    expect(issues).toEqual([]);
  });

  it('does not use PubMed search URLs as curated sources', () => {
    const sourceUrls = [
      ...(tests as DiagnosticTest[]).flatMap(test => test.evidenceProfiles.flatMap(profile => profile.sources.map(source => source.url))),
      ...(assumptions as PretestAssumption[]).flatMap(assumption => assumption.sources.map(source => source.url)),
      ...(modifiers as ClinicalModifier[]).flatMap(modifier => modifier.sources.map(source => source.url)),
      ...(diagnosticChains as DiagnosticChain[]).flatMap(chain => chain.sources.map(source => source.url))
    ];
    expect(sourceUrls.filter(url => url.includes('pubmed.ncbi.nlm.nih.gov/?term='))).toEqual([]);
  });

  it('documents a missing numerical assumption instead of requiring invented fallback probabilities', () => {
    const fallbackConditionIds = new Set(
      (assumptions as PretestAssumption[])
        .filter(assumption => assumption.evidenceLevel === 'fallback')
        .map(assumption => assumption.conditionId)
    );
    const testConditionIds = new Set((tests as DiagnosticTest[]).map(test => test.conditionId));
    expect([...testConditionIds].filter(conditionId => !fallbackConditionIds.has(conditionId) && !gaps.some(gap=>gap.conditionId===conditionId))).toEqual([]);
  });

  it('does not contain LR 1/1 placeholders or zero LR values', () => {
    const profiles = (tests as DiagnosticTest[]).flatMap(test => test.evidenceProfiles);
    expect(profiles.filter(profile => profile.lrPositive === 1 && profile.lrNegative === 1)).toEqual([]);
    expect(profiles.filter(profile => profile.lrNegative === 0)).toEqual([]);
  });

  it('keeps the documented McGee priority audit groups stable', () => {
    const findings = physicalFindings as PhysicalFinding[];
    expect(findings.filter(finding => (finding.lrPositive.value ?? 0) >= 10)).toHaveLength(99);
    expect(findings.filter(finding => finding.lrNegative.value != null && finding.lrNegative.value <= 0.1)).toHaveLength(51);
    expect(findings.filter(finding => finding.lrNegative.notReported)).toHaveLength(94);
    expect(findings.every(finding => finding.reviewStatus === 'needs-review')).toBe(true);
  });
});
