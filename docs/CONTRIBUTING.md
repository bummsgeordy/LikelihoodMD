# Beitragen

Dieses Projekt soll auch für medizinische Fachpersonen nachvollziehbar bleiben. Beiträge sind willkommen, müssen aber die Herkunft jeder diagnostischen Zahl transparent machen.

## Diagnostischen Test ergänzen

Ein neuer Test gehört in `src/data/tests.json`. Ein Test beschreibt nur das diagnostische Verfahren und die Fragestellung. Die Testgüte wird separat in Evidenzprofilen dokumentiert, damit mehrere Studien, Cut-offs oder Populationen nebeneinander auswählbar bleiben.

Bitte pro Test angeben:

- `name`: verständlicher Name des Tests.
- `category`: Fachgebiet oder thematische Gruppe.
- `conditionId`: stabile ID aus `src/data/conditions.json`.
- `condition`: lesbarer Name des Krankheitsbilds als Anzeige-Fallback.
- `description`: kurze Beschreibung, wofür dieser Testeintrag steht.

## Evidenzprofil ergänzen

Ein Evidenzprofil gehört zu genau einem Test. Es kann direkt im jeweiligen Test unter `evidenceProfiles` stehen oder als nutzereigenes Profil exportiert/importiert werden. Bitte pro Profil angeben:

- `label`: verständlicher Name der Quelle oder Annahme, z. B. "Meta-Analyse 2019" oder "Cut-off 400 pg/ml".
- `calculationMode`: `binary-lr`, `categorical` oder `workflow-only`. Nur `binary-lr` darf eine Bayes-Berechnung auslösen.
- `kind`: `curated`, `custom` oder `scenario`.
- `method`: Messmethode oder Testprotokoll.
- `cutoff`: Schwellenwert mit Einheit.
- optional `procedure`: sehr knappe Durchführung für die Testkarte.
- optional `sensitivity` und `specificity`: als Dezimalzahlen zwischen 0 und 1, wenn sie direkt für Population, Methode und Cut-off berichtet sind.
- optional `lrPositive` und `lrNegative`, wenn sie direkt aus der Quelle übernommen werden.
- `population`: für wen gelten die Zahlen?
- `rationale`: warum ist dieses Profil geeignet oder warum weicht es von anderen Profilen ab?
- `limitations`: wann ist der Wert nicht übertragbar?
- `sources`: mindestens eine Quelle mit Titel, Jahr, URL, Quellentyp und Kurznotiz.
- `lastReviewed`: Datum im Format `YYYY-MM-DD`.
- `isDefault`: bei kuratierten Profilen genau einmal pro Test `true`.
- `reviewStatus`: `draft`, `needs-review` oder `reviewed`.
- `evidenceQuality`: `high`, `moderate`, `low`, `expert-opinion` oder `unclear`.
- `dataCompleteness`: `complete`, `partial` oder `minimal`.
- optional `reviewNote`: knappe Notiz, was noch geprüft werden muss.

Szenarien sind bewusst abweichende Werte. Sie müssen zusätzlich `deviationFromProfileId` und `deviationReason` enthalten, damit die Abweichung sichtbar bleibt.

## Prätest-Annahme ergänzen

Eine neue Annahme gehört in `src/data/pretest-assumptions.json`. Bitte angeben:

- `condition`: Krankheitsbild.
- `conditionId`: stabile ID aus `src/data/conditions.json`.
- `setting`: z. B. Hausarztpraxis, Klinik-Notaufnahme, Ambulant: Endokrinologie.
- `settingId`: stabile Setting-ID; allgemeine Erkrankungs-Fallbacks nutzen `general`.
- `evidenceLevel`: `direct` für konkrete Setting-Daten, `fallback` für allgemeine Erkrankungsannahmen.
- `population`: Patientengruppe, auf die sich die Annahme bezieht.
- `probability`: Ausgangswahrscheinlichkeit zwischen 0 und 1 oder `null`, wenn kein belastbarer Punktwert vorliegt.
- `origin`: `observed`, `transferred-cohort`, `guideline-estimate`, `expert-estimate` oder `unknown`.
- optional `rangeLow` und `rangeHigh` als plausible Spanne.
- `kind`: `curated`, `custom` oder `scenario`.
- `rationale`, `limitations`, `sources`, `lastReviewed`.
- `reviewStatus`, `evidenceQuality`, `dataCompleteness` und optional `reviewNote`.

Eigene Annahmen aus dem Drawer werden als `custom` gespeichert. Farbige Hinweise ersetzen keine Qualitätsbewertung. `direct` bezeichnet die Setting-Zuordnung, nicht automatisch eine direkt gemessene Prävalenz. Ein numerischer Startwert wird nur mit verifiziertem Quellenstatus angeboten; Schätzungen bleiben erkennbar und müssen bewusst begründet werden.

## Klinischen Modifikator ergänzen

Klinische Modifikatoren gehören in `src/data/clinical-modifiers.json`. Sie beschreiben Symptome, Zeichen, Anamnese- oder Kontextfaktoren, die die Prätestwahrscheinlichkeit beeinflussen können.

Bitte pro Modifikator angeben:

- `conditionId`: stabile ID der Erkrankung, auf die sich der Modifikator bezieht.
- `label`: kurze, klinisch verständliche Bezeichnung.
- `category`: `Symptom`, `Klinisches Zeichen`, `Anamnese`, `Kontext` oder `Labor/Vorbefund`.
- `direction`: `increases`, `decreases` oder `uncertain`.
- optional `likelihoodRatio` oder `probabilityFactor`, nur wenn dafür eine belastbare Quelle angegeben ist.
- `quantificationStatus`: `qualitative`, `likelihood-ratio` oder `probability-factor`.
- optional `overlapWarning`: Hinweis, wenn der Faktor wahrscheinlich bereits in einer Setting-Annahme steckt und Doppelzählung droht.
- `rationale`: warum verändert dieser Faktor die Prätestwahrscheinlichkeit?
- `limitations`: Grenzen der Übertragbarkeit.
- `sources`, `lastReviewed`, `kind`.
- `reviewStatus`, `evidenceQuality`, `dataCompleteness` und optional `reviewNote`.

Qualitative Faktoren ändern keine Zahl. Eine numerische Vorschau ist auf einen einzelnen quellengeprüften diagnostischen LR ohne Überlappung begrenzt und wird erst nach aktiver Übernahme genutzt. `role` unterscheidet `disease-risk`, `test-validity` und `both`; Interferenzen sind keine automatisch berechenbaren Risikomultiplikatoren.

## Praxisfragen und Ergebniskategorien

`practice-questions.json` enthält klinischen Anlass, Indikation, Voraussetzungen, passende Test-IDs, fünf Befundkonstellationen, Dringlichkeit, Belastung und Reflexionsfrage. Alle Aussagen benötigen verknüpfte Quellen und eine konkrete `sourceCheck`-Fundstelle. Neue Fragen beginnen als `needs-review`.

Kategorische Profile nutzen `resultCategories` mit stabiler ID, Label und Interpretation. Ein Bethesda- oder Workfloweintrag erhält keine künstliche LR. Diagnostikketten bleiben ohne belegte bedingte Testgüte `workflow-only`.

## Reviewstatus und Datenqualität

Neue oder importierte Vorschläge starten grundsätzlich als `draft` oder `needs-review`. `reviewed` wird nur gesetzt, wenn die fachliche Prüfung abgeschlossen ist. Unsichere Annahmen bleiben sichtbar markiert, z. B. `expert-opinion`, `unclear`, `partial` oder `minimal`.

Empfohlene Einordnung:

- `high`: systematischer Review, hochwertige diagnostische Studie oder belastbare Leitlinie mit klarer Population.
- `moderate`: plausible Studie/Leitlinie, aber begrenzte Übertragbarkeit oder indirekte Ableitung.
- `low`: kleine Studie, relevante Unsicherheit oder unklare Übertragbarkeit.
- `expert-opinion`: lokale oder fachliche Annahme ohne direkte quantitative Studie.
- `unclear`: Quelle oder Übertragbarkeit ist noch nicht ausreichend geprüft.

Der Datenkatalog im Drawer zeigt diese Felder als Badges und kann danach filtern. Korrekturen aus dem Tool werden als JSON-Vorschläge exportiert und überschreiben kuratierte Daten nicht automatisch.

## Quellenqualität

Bevorzugt sind Leitlinien, systematische Reviews, diagnostische Genauigkeitsstudien und gut beschriebene lokale Daten. Einzelne Expertenschätzungen können als lokale Annahmen dokumentiert werden, müssen aber klar als solche markiert sein.

## Prüfung vor einem Beitrag

```bash
npm run validate:data
npm run test:run
npm run build
npm run check:pages
npm run check:bundle
npm run smoke:test
npm run test:e2e
```

Die Datenstruktur ist zusätzlich als JSON Schema dokumentiert. `npm run validate:data` prüft die zugehörigen Datensammlungen und den Beispielexport dagegen, bevor es fachliche Zusammenhänge prüft. Die Schema-IDs dienen nur der lokalen Zuordnung, es gibt keine externen Abrufe:

- `schemas/diagnostic-test.schema.json`
- `schemas/evidence-profile.schema.json`
- `schemas/pretest-assumption.schema.json`
- `schemas/clinical-modifier.schema.json`
- `schemas/condition-guidance.schema.json`
- `schemas/user-data-export.schema.json`
- `schemas/practice-question.schema.json`
- `schemas/source-check.schema.json`

Ein vollständiges Beispiel für eigene importierbare Daten steht in `examples/user-data-example.json`.

## Medizinischer Hinweis

Dieses Projekt ist als Lehr- und Rechentool angelegt. Beiträge dürfen nicht so formuliert werden, dass die Anwendung eine individuelle Diagnose- oder Therapieentscheidung vorgibt.
