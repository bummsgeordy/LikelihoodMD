import fs from 'node:fs';
import path from 'node:path';
import { cases } from '../src/app/caseIndex.ts';
import { scenarios } from '../src/data/cases.ts';

const root = process.cwd();
const tests = JSON.parse(fs.readFileSync(path.join(root, 'src/data/tests.json'), 'utf8'));
const findings = JSON.parse(fs.readFileSync(path.join(root, 'src/data/physical-findings.json'), 'utf8'));
const assumptions = JSON.parse(fs.readFileSync(path.join(root, 'src/data/pretest-assumptions.json'), 'utf8'));
const modifiers = JSON.parse(fs.readFileSync(path.join(root, 'src/data/clinical-modifiers.json'), 'utf8'));
const chains = JSON.parse(fs.readFileSync(path.join(root, 'src/data/diagnostic-chains.json'), 'utf8'));
const guidance = JSON.parse(fs.readFileSync(path.join(root, 'src/data/condition-guidance.json'), 'utf8'));
const questions = JSON.parse(fs.readFileSync(path.join(root, 'src/data/practice-questions.json'), 'utf8'));
const gaps = JSON.parse(fs.readFileSync(path.join(root, 'src/data/pretest-evidence-gaps.json'), 'utf8'));
const allSettings = JSON.parse(fs.readFileSync(path.join(root, 'src/data/clinical-settings.json'), 'utf8'));
const settings = allSettings.filter(s => !s.manualOnly);
const conditions = JSON.parse(fs.readFileSync(path.join(root, 'src/data/conditions.json'), 'utf8'));
const sourceStatus = check => ({verified:'Fundstelle abgeglichen',restricted:'Eingeschränkt / offen',withdrawn:'Numerische Nutzung zurückgezogen'})[check?.status] ?? 'Nicht einzeln geprüft';
const profiles = tests.flatMap(test =>
  test.evidenceProfiles.map(profile => ({ test, profile }))
);

const checkDates = [
  ...profiles.map(row => row.profile), ...assumptions, ...modifiers, ...chains, ...guidance, ...questions,
  ...Object.values(scenarios).flatMap(item => item.sources),
].map(row => row.sourceCheck?.checkedAt).filter(Boolean);
const latestCheck = checkDates.sort().at(-1);
const testNames = new Map(tests.map(test => [test.id, test.name]));

const modeCounts = Object.fromEntries(
  ['binary-lr', 'categorical', 'workflow-only'].map(mode => [
    mode,
    profiles.filter(entry => entry.profile.calculationMode === mode).length
  ])
);
const escapeCell = value => String(value ?? '–').replaceAll('|', '\\|').replaceAll('\n', ' ');
const sources = entries => entries.map(entry => {
  const title = escapeCell(entry.title);
  const link = entry.url ? `[${title}](${entry.url})` : title;
  return entry.year ? `${link} (${entry.year})` : link;
}).join('; ') || '–';
const conditionNames = new Map(tests.map(t => [t.conditionId, t.condition]));
const startingBasisLabel = basis => ({reported:'Berichteter Wert',rounded:'Gerundeter Referenzwert','working-estimate':'Arbeitsannahme (nicht validiert)'})[basis] ?? 'Kein numerischer Startwert';
const rangeKindLabel = kind => ({'study-interval':'95%-Intervall der Quelle','between-study':'Berichtete Spannweite',scenario:'Szenariospanne, kein KI'})[kind] ?? 'Spanne';
const rows = profiles
  .sort((a, b) =>
    a.test.condition.localeCompare(b.test.condition, 'de') ||
    a.test.name.localeCompare(b.test.name, 'de') ||
    a.profile.label.localeCompare(b.profile.label, 'de')
  )
  .map(({ test, profile }) => {
    const source = sources(profile.sources);
    return `| ${escapeCell(test.condition)} | ${escapeCell(test.name)} | ${escapeCell(profile.label)} | ${profile.calculationMode} | ${source} | ${sourceStatus(profile.sourceCheck)}: ${escapeCell(profile.sourceCheck?.location)} | ${profile.reviewStatus} |`;
  });

const percent = value => (value * 100).toLocaleString('de-DE', {maximumFractionDigits:6}) + ' %';
const settingRows = conditions.map(condition => {
  const base = assumptions.filter(a => a.conditionId === condition.id && !a.applicableTestIds);
  const cells = [...settings, {id: 'general'}].map(setting => {
    const item = base.find(a => a.settingId === setting.id);
    if (!item || item.probability == null) return '–';
    let mark = item.startingPoint?.basis === 'working-estimate' ? ' (A)' : '';
    if (item.excludedTestIds?.length) mark += ' †';
    return '[' + percent(item.probability) + mark + '](' + item.sources[0].url + ')';
  });
  return '| ' + [escapeCell(condition.label), ...cells].join(' | ') + ' |';
});
const assumptionRows = assumptions
  .sort((a, b) => a.condition.localeCompare(b.condition, 'de') || a.setting.localeCompare(b.setting, 'de'))
  .map(assumption => {
    const source = sources(assumption.sources);
    const range = assumption.rangeLow != null && assumption.rangeHigh != null
      ? `${(assumption.rangeLow * 100).toLocaleString('de-DE', {maximumFractionDigits:6})}–${(assumption.rangeHigh * 100).toLocaleString('de-DE', {maximumFractionDigits:6})} % (${rangeKindLabel(assumption.rangeKind)})`
      : '–';
    const point = assumption.probability == null ? 'Kein Punktwert' : `${(assumption.probability * 100).toLocaleString('de-DE', {maximumFractionDigits:6})} %`;
    const exceptions = assumption.excludedTestIds?.map(id => escapeCell(testNames.get(id) ?? id)).join('; ');
    const excluded = exceptions ? ' **Nicht für:** ' + exceptions + '.' : '';
    return `| ${escapeCell(assumption.condition)} | ${escapeCell(assumption.setting)}: ${escapeCell(assumption.population)} | ${point}; ${startingBasisLabel(assumption.startingPoint?.basis)} | ${range} | ${escapeCell(assumption.startingPoint?.justification ?? assumption.rationale)}${excluded} | ${escapeCell(assumption.origin)}; ${sourceStatus(assumption.sourceCheck)}: ${escapeCell(assumption.sourceCheck?.location)} | ${source} | ${assumption.reviewStatus} |`;
  });

const chainRows = chains
  .sort((a, b) => a.label.localeCompare(b.label, 'de'))
  .map(chain => {
    const source = sources(chain.sources);
    const stages = chain.stages.map(stage => escapeCell(stage.label)).join(' → ');
    return `| ${escapeCell(chain.label)} | ${stages} | ${source} | ${chain.reviewStatus} |`;
  });

const strongRuleIn = findings.filter(finding => (finding.lrPositive.value ?? 0) >= 10).length;
const strongRuleOut = findings.filter(finding => finding.lrNegative.value != null && finding.lrNegative.value <= 0.1).length;
const missingNegative = findings.filter(finding => finding.lrNegative.notReported).length;

const document = `# Evidenz-Audit

Jüngster dokumentierter Quellenabgleich: ${latestCheck} · Datenschema v7

Dieser Bericht dokumentiert den maschinell prüfbaren Stand der kuratierten Daten. Ein Quellenabgleich oder eine strukturelle Prüfung setzt einen Eintrag **nicht** automatisch auf \`reviewed\`. Die fachliche Einzelprüfung durch einen benannten Reviewer bleibt erforderlich.

Die fachlichen Änderungen mit Primärbelegen, zurückgezogenen Aussagen und offenen Fragen stehen im [Praxis-Review](PRACTICE_REVIEW.md). Die folgende Inventur ist reproduzierbar, aber keine pauschale medizinische Freigabe.

## Zentrale Korrekturen

- Nicht quantifizierbare Verfahren sind \`categorical\` oder \`workflow-only\`; LR 1/1 wird nicht als Platzhalter verwendet.
- LR− 0 und nicht endliche LR werden blockiert. Bei separat gepoolten LR werden keine Testgüten zurückgerechnet.
- Troponin ist vom stabilen KHK-Kontext getrennt und als serieller ACS-/Myokardschaden-Workflow geführt.
- Diagnostikketten enthalten bedingte Fortsetzungen und Stopppfade; nach negativem D-Dimer wird im geeigneten Standardpfad keine Bildgebung fortgerechnet.
- \`pretest-assumptions.json\` ist die einzige kanonische Prätestbasis. Evidenzlücken werden separat dokumentiert.
- 1000er-Veranschaulichungen werden nur aus direkt hinterlegter Sensitivität und Spezifität erzeugt.
- Seltene Wahrscheinlichkeiten werden nicht auf 0,1 % angehoben; fehlende Quellen-Punktwerte sind von ausdrücklich begründeten Projekt-Arbeitsannahmen getrennt.
- Calcitonin bleibt wegen Verifikationsbias und problematischem Null-LR ein Workflow; die untere Sensitivitäts-KI-Grenze wird nicht als Punktwert verwendet.
- TRAK nach Assaygeneration, NT-proBNP nach Population und Grenzwert sowie D-Dimer nach Einheit und klinischer Wahrscheinlichkeit unterscheiden. Keine Verkettung unbedingter LR.
- EU-TIRADS 3–5 erhalten gekennzeichnete Projekt-Startanker innerhalb der berichteten Spannen, keine vermeintlichen Leitlinien-Punktwerte. EU-TIRADS 1/2 bleiben ohne FNA-Rechnung; Bethesda wird kategorisch dargestellt.

## Profilübersicht

- Profile insgesamt: ${profiles.length}
- Binär berechenbar: ${modeCounts['binary-lr']}
- Kategorisch: ${modeCounts.categorical}
- Nur Workflow/Kontext: ${modeCounts['workflow-only']}

Für binäre Profile betrifft der Abgleich die numerischen Angaben in der genannten Fundstelle (je nach Zugang Volltext, Tabelle oder Abstract). Die Liste enthält auch ergänzende Literatur. Eine geprüfte Zahl bestätigt weder alle Begleittexte noch die Übertragbarkeit der Population.

| Erkrankung | Test | Profil | Modus | Quellen | Quellenabgleich / Fundstelle | Menschlicher Review |
|---|---|---|---|---|---|---|
${rows.join('\n')}

## Prätestannahmen

- Kanonische Annahmen: ${assumptions.length}
- Davon mit Punktwert: ${assumptions.filter(a => a.probability != null).length}, darunter ${assumptions.filter(a => a.startingPoint?.basis === 'working-estimate').length} unvalidierte Arbeitsannahmen
- Klinische Modifikatoren: ${modifiers.length}

Eine Quellenprüfung bestätigt bei einer Arbeitsannahme den klinischen Kontext, **nicht** die ausgewählte Prozentzahl. Arbeitsannahmen sind nicht validiert und bleiben ebenso wie quellenbezogene Werte bis zur menschlichen Freigabe \`needs-review\`. Referenzen allgemeiner Populationen sind keine gemessenen Häufigkeiten jeder Fachabteilung. Follow-up benötigt eine eigene Verlaufsbeurteilung.

### Grundannahmen nach Setting

${allSettings.filter(s => s.manualOnly).map(s => `**${s.label}** (ohne Vorgabe und ohne Rückgriff auf die allgemeine Referenz): ${s.reason}`).join('\n\n')}

Jede Zahl verlinkt auf die erste Quelle. **(A)** kennzeichnet eine Arbeitsannahme. **†** bedeutet, dass für einzelne Tests Ausnahmen gelten (siehe Populationen und Fundstellen). **–** bedeutet: keine eigene Grundannahme in diesem Setting. Die letzte Spalte enthält settingübergreifende Referenzen, sofern diese zur Frage passen. Die Werte gelten **nur für die unten beschriebene Population**, nicht für alle Praxisbesucher. Sie können sich auf verschiedene Zielgrößen oder Zeiträume beziehen und sind keine Rangliste der Fachgebiete.

| Erkrankung | ${settings.map(s => escapeCell(s.label.replace('Ambulant: ', ''))).join(' | ')} | Allgemeine Referenz |
|---|${settings.map(() => '---|').join('')}---|
${settingRows.join('\n')}

Testspezifische Populationen (z. B. Achsenerholung nach Glukokortikoiden) haben Vorrang. Zusätzlich wählbare Risikogruppen, klinische Score-Strata und die vollständige Begründung stehen in der folgenden Tabelle.

### Populationen und Fundstellen

| Erkrankung | Setting/Population | Startwert und Grundlage | Spanne und Bedeutung | Begründung des Startwerts | Herkunft / Quellenabgleich | Quellen | Menschlicher Review |
|---|---|---|---|---|---|---|---|
${assumptionRows.join('\n')}

## Klinische Modifikatoren

| Erkrankung | Merkmal | Quantifizierung | Quellen | Menschlicher Review |
|---|---|---|---|---|
${modifiers.map(m => `| ${escapeCell(conditionNames.get(m.conditionId))} | ${escapeCell(m.label)} | ${escapeCell(m.quantificationStatus)} | ${sources(m.sources)} | ${m.reviewStatus} |`).join('\n')}

## Diagnostikketten und Guidance

- Klinische Diagnostikketten: ${chains.length}; numerische Verkettung im Bestand: ${chains.filter(chain => chain.calculationPolicy === 'conditional-lr').length}
- Krankheitsbezogene Guidance-Einträge: ${guidance.length}

| Kette | Bedingte Stufen | Quellen | Status |
|---|---|---|---|
${chainRows.join('\n')}

| Erkrankung | Quellen der Orientierungskarte | Menschlicher Review |
|---|---|---|
${guidance.map(g => `| ${escapeCell(conditionNames.get(g.conditionId))} | ${sources(g.links)} | ${g.reviewStatus} |`).join('\n')}

## Grenzen der Prätestdaten

| Erkrankung | Einschränkung | Berücksichtigte Quellen |
|---|---|---|
${gaps.map(g => `| ${escapeCell(conditionNames.get(g.conditionId))} | ${escapeCell(g.summary)} | ${sources(g.searchedSources)} |`).join('\n')}

## Praxisfragen

${questions.length} strukturierte Fragen; Quellenabgleich und menschliche Freigabe bleiben getrennt.

| Frage | Fundstelle | Quellen | Quellenprüfung | Menschlicher Review |
|---|---|---|---|---|
${questions.map(q => `| ${escapeCell(q.label)} | ${escapeCell(q.sourceCheck?.location)} | ${sources(q.sources)} | ${sourceStatus(q.sourceCheck)} | ${q.reviewStatus} |`).join('\n')}

## Ambulante Fallbeispiele

${cases.length} Einstiege in ${new Set(cases.map(c => c[1])).size} Perspektiven. Situationen und Varianten sind redaktionelle Beispiele, keine beobachteten Fälle. Die Prüfung umfasst die jeweils bezeichnete Fundstelle. Eingeschränkter Zugriff oder Abstract-Abgleich ist kein Volltexturteil. Angegeben ist der Quellenabgleich, nicht das Datum einer ärztlichen Freigabe.

| Frage / Status | Beleg und Fundstelle | Aussage und Grenze | Abgleich | Erneute Prüfung |
|---|---|---|---|---|
${cases.flatMap(([id, field, title]) => scenarios[id].sources.map(s => {
  const check = s.sourceCheck;
  return `| ${field}: [${escapeCell(title)}](https://likelihood.engert.me/rechner/#praxis=${id}) · ${scenarios[id].reviewStatus} | ${sources([s])}, ${escapeCell(check.location)} | ${escapeCell(s.note)} | ${check.checkedAt}, ${sourceStatus(check)} | ${escapeCell(s.recheck)} |`;
})).join('\n')}

## Körperliche Untersuchung nach McGee

- Befunde insgesamt: ${findings.length}
- Prioritäre Einzelprüfung LR+ ≥ 10: ${strongRuleIn}
- Prioritäre Einzelprüfung LR− ≤ 0,1: ${strongRuleOut}
- LR− nicht berichtet: ${missingNegative}
- Zuordnung unklar, beide LR zurückgestellt: ${findings.filter(f => f.withheld).length}. ${findings.filter(f => f.withheld).map(f => f.findingLabel + " (" + f.source.sourceBox + "). " + f.withheld.reason).join(" ")}
- Öffentlicher Status: alle Einträge \`needs-review\`

Die Zahlenkombinationen aus LR, KI und Prätestbereich wurden den Buchseiten in Tabelle 71.1 (6. Auflage) zugeordnet. Das ist keine Validierung jedes einzelnen Befundkriteriums anhand der Primärstudien. Fragestellungen, Befundkriterien und Buchverweise wurden [sprachlich vereinheitlicht](BEFUNDSPRACHE.md). Diese redaktionelle Prüfung ist keine fachliche Freigabe der LR oder ihrer Übertragbarkeit. Vor einer breiteren Wiederverwendung bleiben fachliche und urheberrechtliche Einzelprüfungen erforderlich.

## Verbleibende Grenzen

- Viele LR gelten nur für die jeweilige Population, Methode und den jeweiligen Cut-off.
- Bei fehlenden Konfidenzintervallen kann kein vollständiger Posttest-Unsicherheitsbereich berechnet werden.
- Klinische Modifikatoren bleiben ohne direkt belegten numerischen Effekt qualitativ.
- Lokale Prävalenzen, Laborassays und Behandlungspfade können von den kuratierten Startwerten abweichen.
- Die verbleibende Aufteilung der großen UI-Startdatei in weitere unabhängige Renderer ist technischer Folgebedarf; medizinische Berechnungen und 1000er-Logik sind bereits DOM-unabhängig getestet.
`;

fs.writeFileSync(path.join(root, 'docs/EVIDENCE_AUDIT.md'), document);
console.log(`Evidenz-Audit mit ${profiles.length} Profilen geschrieben.`);
