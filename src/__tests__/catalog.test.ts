import { describe, expect, it } from 'vitest';
import { catalogContexts, filterCatalogRows, sortCatalogRows, type CatalogRow } from '../app/catalog';
import { resolveAssumption } from '../app/pretest';
import tests from '../data/tests.json';
import settings from '../data/clinical-settings.json';
import assumptions from '../data/pretest-assumptions.json';
import type { DiagnosticTest, PretestAssumption } from '../types';

const rows: CatalogRow[] = [
  {
    key: 'profile:arr',
    kind: 'profile',
    domain: 'diagnostic-tests',
    id: 'arr',
    status: 'curated',
    reviewStatus: 'needs-review',
    evidenceQuality: 'moderate',
    dataCompleteness: 'partial',
    conditionId: 'primaerer-hyperaldosteronismus',
    settingId: 'hausarztpraxis',
    testId: 'arr',
    cells: [],
    searchText: 'primärer hyperaldosteronismus aldosteron renin ratio leitlinie',
    sortValues: {
      condition: 'Primärer Hyperaldosteronismus',
      setting: 'Hausarztpraxis',
      test: 'Aldosteron-Renin-Ratio',
      lrPositive: 16.2,
      lrNegative: 0.03,
      reviewStatus: 'needs-review'
    },
    detail: {
      title: 'ARR',
      sources: 'Guideline',
      population: 'Population',
      rationale: 'Rationale',
      limitations: 'Limitations'
    }
  },
  {
    key: 'modifier:ppgl',
    kind: 'modifier',
    domain: 'diagnostic-tests',
    id: 'ppgl',
    status: 'custom',
    reviewStatus: 'draft',
    evidenceQuality: 'expert-opinion',
    dataCompleteness: 'minimal',
    conditionId: 'phaochromozytom-paragangliom',
    cells: [],
    searchText: 'paroxysmale symptome phäochromozytom',
    sortValues: {
      condition: 'Phäochromozytom',
      setting: '',
      test: '',
      lrPositive: null,
      lrNegative: null,
      reviewStatus: 'draft'
    },
    detail: {
      title: 'PPGL modifier',
      sources: 'Source',
      population: 'Population',
      rationale: 'Rationale',
      limitations: 'Limitations'
    }
  }
];

const baseFilters = {
  conditionId: 'all',
  settingId: 'all',
  testId: 'all',
  status: 'all',
  reviewStatus: 'all',
  evidenceQuality: 'all',
  dataCompleteness: 'all',
  domain: 'all',
  search: '',
  sortBy: 'condition' as const
};

describe('catalog helpers', () => {
  const all = assumptions as PretestAssumption[];
  const contexts = (test: DiagnosticTest) => catalogContexts(test, all, [
    ...settings.map(s => s.id),
    ...all.filter(a => a.conditionId === test.conditionId && a.settingId && a.settingId !== 'general')
      .map(a => a.settingId!),
  ]);
  it('only offers populations that open with the same prior in the calculator', () => {
    for (const test of tests as DiagnosticTest[]) {
      const entries = contexts(test);
      expect(entries.length, test.id).toBeGreaterThan(0);
      expect(new Set(entries.map(c => c.assumption?.id)).size, test.id).toBe(entries.length);
      for (const {settingIds, assumption} of entries)
        for (const setting of settingIds)
          expect(resolveAssumption(all, test.conditionId, setting, test.id)?.id, test.id).toBe(assumption?.id);
    }
  });
  it('keeps clinically incompatible groups separate', () => {
    const practice = "ambulant-pneumologie";
    expect(catalogContexts(tests[0] as DiagnosticTest, all, [practice], practice))
      .toEqual([{ settingIds: [practice], assumption: undefined }]);
    const forTest = (id: string) => contexts((tests as DiagnosticTest[]).find(t => t.id === id)!);
    expect(forTest("ntprobnp-af").map(c => c.assumption?.id)).toEqual(["heart-failure-ntprobnp-af"]);
    expect(forTest("ntprobnp").flatMap(c => c.settingIds)).not.toContain("klinik-notaufnahme");
    expect(forTest("d-dimer-pe").flatMap(c => c.settingIds)).not.toContain("pe-ptp-high");
    expect(forTest("dst-1mg").map(c => c.assumption?.id)).not.toContain("macs-incidentaloma-context");
    expect(forTest("dst-macs-context").map(c => c.assumption?.id)).toEqual(["macs-incidentaloma-context"]);
  });

  it('filters by search and review metadata', () => {
    const filtered = filterCatalogRows(rows, {
      ...baseFilters,
      search: 'leitlinie',
      reviewStatus: 'needs-review',
      dataCompleteness: 'partial'
    }, null);
    expect(filtered.map(row => row.id)).toEqual(['arr']);
  });

  it('keeps non-profile rows for a selected test through the matching condition', () => {
    const filtered = filterCatalogRows(rows, {
      ...baseFilters,
      testId: 'arr'
    }, 'primaerer-hyperaldosteronismus');
    expect(filtered.map(row => row.id)).toEqual(['arr']);
  });

  it('sorts numeric LR columns', () => {
    const weaker = {...rows[0], id:'other', sortValues:{...rows[0].sortValues,lrPositive:3,lrNegative:0.5}};
    for (const column of ['lrPositive','lrNegative'] as const)
      expect(sortCatalogRows([weaker,...rows], column).map(row => row.id)).toEqual(['arr', 'other','ppgl']);
  });
});
