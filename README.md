# LikelihoodMD

[Startseite](https://likelihood.engert.me/) · [Rechner](https://likelihood.engert.me/rechner/) · [Hintergrund](https://likelihood.engert.me/info/vierfeldertafel/) · [CKD-Risiko](https://likelihood.engert.me/info/ckd-risiko/) · [Simulation / Vortrag](https://likelihood.engert.me/simulation/) · [Über](https://likelihood.engert.me/ueber/)

## Die Idee

Ein Testergebnis ist nicht einfach „positiv oder negativ“. Seine Bedeutung hängt davon ab, wie wahrscheinlich die Erkrankung zuvor war, ob der Test zur klinischen Frage passt und unter welchen Bedingungen er durchgeführt wurde.

LikelihoodMD verbindet diese Fragen mit einer visuellen Bayes-Berechnung. Ein positiver Test bei einer seltenen Erkrankung kann häufig falsch positiv sein; ein negativer Test bei hoher Ausgangswahrscheinlichkeit muss nicht ausreichend beruhigen. Die anschließende Entscheidung hängt außerdem von Folgen, Belastung, Alternativen und Patientenpräferenzen ab.

## Benutzung

Unter **Klinisch denken** ergänzen sich zwei Werkzeuge: [TANTE PIAV](https://piav.engert.me/) führt vom Symptom zur Verdachtsdiagnose. LikelihoodMD zeigt, wie stark Befunde den Verdacht stützen oder entkräften. Ob das zur Diagnose oder zum Ausschluss reicht, ist klinisch zu beurteilen. Beim Projektwechsel werden keine Eingaben übertragen.

Beim ersten Besuch startet der Rechner mit der **körperlichen Untersuchung**. Was klärt der Befund schon, und würde ein zusätzlicher Test das Vorgehen ändern? Die beiden Ansichten rechnen unabhängig voneinander. Bei weiteren Besuchen bleibt die letzte Auswahl erhalten. Praxisbeispiele und Direktlinks öffnen jeweils das passende Thema.

### Diagnostische Tests

1. Über **A · Gebiete** ein Fachgebiet und eine Erkrankung wählen. Alternativ über **B · Suche** direkt nach Beschwerde, Erkrankung, Test oder Evidenzprofil suchen oder über **C · Fragen** mit einer klinischen Fragestellung beginnen. Die Suche liefert keine Rangfolge wahrscheinlicher Diagnosen.
2. Setting und Anlass prüfen, Verfahren und gegebenenfalls Evidenzprofil wählen. Die Testliste berücksichtigt den klinischen Kontext. Der Wechsel zwischen A, B und C allein verändert die Berechnung nicht.
3. Population, Quelle und Startannahme prüfen; die Prätestwahrscheinlichkeit bei Bedarf selbst anpassen.
4. Positive und negative Ergebnisse, Unsicherheit und mögliche nächste Klärung vergleichen. Auf dem Smartphone schalten die Felder „Positiv“ und „Negativ“ das Nomogramm um; beide Zahlen bleiben sichtbar.

Bei berechenbaren Tests zeigt die Übersicht beide möglichen Ergebnisse gleichzeitig. Beispiel: Beim 1-mg-Dexamethason-Hemmtest ergeben sich aus einer **angenommenen** Ausgangswahrscheinlichkeit von 5 % rund 35,6 % bei auffälligem und 0,081 % bei unauffälligem Ergebnis. Die Testgüte stammt aus [Galm et al., Tabelle 1](https://doi.org/10.1210/clinem/dgaa105), die 5 % sind keine gemessene Praxisprävalenz. Das Beispiel betrifft den Verdacht auf ein manifestes Cushing-Syndrom, nicht die Abklärung einer milden autonomen Cortisolsekretion.

Kategorische Befunde und klinische Abläufe bleiben ohne künstliche Posttestzahl. Unklare oder nicht verwertbare Befunde haben eigene Hinweise. [Erstbesuch und didaktische Vorschläge](docs/ERSTBESUCH.md).

## Ansichten

- **Praxisbeispiele:** [Dexamethason-Hemmtest](https://likelihood.engert.me/tests/dexamethason-hemmtest/), [dritter Herzton](https://likelihood.engert.me/befunde/dritter-herzton/), [TRAK](https://likelihood.engert.me/tests/trak-morbus-basedow/) und [tTG-IgA](https://likelihood.engert.me/tests/zoeliakie-ttg-iga/). Die Seiten erklären das jeweilige Testprofil. Der Link zum Rechner öffnet das ursprüngliche Beispiel.
- **Praxis:** 13 strukturierte Fragestellungen mit Voraussetzungen, Befundkonstellationen und Quellen. Primäre und zentrale Nebenniereninsuffizienz sowie die Achsenerholung nach Glukokortikoiden sind getrennt.
- **Rechner:** Der LR-Vergleich stellt die Testprofile einer Erkrankung bei gleichem Prätest gegenüber. Eine Zeile öffnet die passenden Nomogramme, ohne den gemeinsamen Ausgangswert zu wechseln. Die reguläre Testauswahl berücksichtigt dagegen den jeweiligen Quellenkontext. Seltene Wahrscheinlichkeiten wie 0,006 % bleiben rechnerisch erhalten.
- **Körperliche Untersuchung:** Suche nach Befund, Erkrankung oder Kürzel (z. B. „TVT“) oder über sechs Körpersysteme. Der LR-Vergleich zeigt die einzelnen Befunde einer Fragestellung bei gleicher Prätestwahrscheinlichkeit. Die Auswahl aktualisiert die Nomogramme. Auf kleinen Displays schalten die beiden Ergebnisfelder zwischen LR+ und LR− um.
- **[Simulation / Vortrag](https://likelihood.engert.me/simulation/):** Freie Testsimulation ohne vorgegebenen Test, wahlweise mit Katalogprofilen, Szenarien und Häufigkeitsbäumen. Der [LR-Vergleich körperlicher Befunde](https://likelihood.engert.me/simulation/#ansicht=untersuchung) ist direkt erreichbar und übernimmt beim Umschalten den Prätestwert. Sechs Fallfragen, Vortragsmodus und Druckansicht ergänzen die Darstellung.
- **Hintergrund:** diagnostische Kennzahlen, [Nachtestwahrscheinlichkeit berechnen](https://likelihood.engert.me/wissen/nachtestwahrscheinlichkeit/) und [Fagan-Nomogramm lesen](https://likelihood.engert.me/wissen/fagan-nomogramm/).
- **CKD-Risiko:** qualitative KDIGO-Klassifikation und belegte, endpunktspezifische Hazard Ratios. Prognostische HR sind keine diagnostischen LR.
- **Administration:** filterbarer Datenkatalog mit 50 Einträgen je Seite, lokale Ergänzungen und JSON-Import/-Export.

## Was die Zahlen bedeuten

Die körperliche Untersuchung umfasst 732 Befunde zu 82 Fragestellungen nach McGee, *Evidence-Based Physical Diagnosis*, 6. Auflage. LR+ bezieht sich auf das erfüllte Kriterium, auch wenn dieses „Puls nicht tastbar“ lautet. Die [deutsche Arbeitsfassung](docs/BEFUNDSPRACHE.md) ersetzt weder das Buch noch die fachliche Einzelprüfung.

Im LR-Vergleich markiert die gestrichelte Linie den Prätest, der Kreis den positiven und das Quadrat den negativen Posttestwert. Sortiert wird nach hoher LR+ oder niedriger LR− innerhalb der jeweiligen Gruppe. [LR+ > 10 bzw. LR− < 0,1](https://doi.org/10.1001/jama.271.9.703) sind Faustregeln für starke Evidenz in der jeweiligen Richtung, keine Entscheidungsschwellen. Fehlende Werte bleiben offen. Die Zeilen sind Alternativen, keine Testkette oder Qualitätsrangliste.

Für 24 Krankheitsbilder sind 92 Prätesteinträge hinterlegt. 90 enthalten einen Startwert, davon sind 20 unvalidierte Arbeitsannahmen. EU-TIRADS 1 und 2 bleiben ohne Punktwert. Die [Übersicht nach Setting](docs/EVIDENCE_AUDIT.md#grundannahmen-nach-setting) unterscheidet zugeordnete Populationen von allgemeinen Referenzen.

**Studienwerte und Arbeitsannahmen sind nicht dasselbe.** Beobachtete Häufigkeiten, übertragene Kohorten, gerundete Referenzwerte und nicht validierte Arbeitsannahmen sind getrennt gekennzeichnet. Bei einer Arbeitsannahme begründen Quellen den klinischen Kontext, nicht zwingend die gewählte Prozentzahl. Deren Auswahl ist eigens erläutert. Studienintervalle, Unterschiede zwischen Studien und hypothetische Szenariospannen bleiben unterscheidbar; eine Spanne liefert nicht automatisch einen Mittelpunkt.

Eigene Eingaben bleiben erhalten. Ohne anwendbare Startannahme steht ein separat markiertes Lehrbeispiel von 5 % bereit; bewusst geleerte oder ungültige Eingaben werden nicht berechnet. EU-TIRADS 1/2 eröffnen keine FNA-Rechnung. Die körperliche Untersuchung behält ihre manuelle Prätesteingabe.

Quellenprüfung (`sourceCheck`) und menschliche Freigabe (`reviewStatus`) sind getrennt. Eine recherchierte Fundstelle macht einen Eintrag nicht automatisch klinisch übertragbar oder freigegeben. Einschränkungen stehen am Ergebnis und im [Evidenz-Audit](docs/EVIDENCE_AUDIT.md).

Häufigkeitsbäume verwenden nur direkt hinterlegte Sensitivität und Spezifität. LR-Werte werden nicht rückwärts in scheinexakte Testgüte umgerechnet. Kombinierte Extremwerte ergeben eine **Szenariospanne**, kein gemeinsames 95-%-Konfidenzintervall. Die derzeitigen Diagnostikketten sind klinische Abläufe ohne numerische LR-Verkettung.

## Zweck und Grenzen

Ziel ist die Schulung analytischen Denkens in der erwachsenen ambulanten Versorgung, nicht eine automatische Diagnose, Therapie oder vollständige Laborinterpretation. Weniger Untersuchungen sind nicht grundsätzlich besser. Eine Verbesserung realer Patientenversorgung ist durch die App nicht nachgewiesen.

Keine Patientenakte, kein Login, kein Backend und kein Tracking. Eigene Ergänzungen bleiben im jeweiligen Browser; Webseitenbesucher verändern die öffentliche Datenbasis nicht. Externe Quellen brauchen Internet. Vor patientenbezogener Entscheidungsunterstützung muss die konkrete Zweckbestimmung fachlich und regulatorisch geprüft werden; ein Disclaimer allein genügt nicht.

[Medizinische Änderungen und offene Prüfungen](docs/PRACTICE_REVIEW.md) · [Fachliche Regeln](docs/GOVERNANCE.md)

## Lokal starten

Node.js 22 verwenden (`.nvmrc`):

```bash
npm ci
npm run dev
```

Die Simulation liegt unter `/simulation/`. Für einen Produktions- oder Offline-Test:

```bash
npm run build
npm run preview -- --host 127.0.0.1
```

Beim ersten Besuch von [LikelihoodMD](https://likelihood.engert.me/) führt **Als App speichern** zur passenden Anleitung oder zur Installation. Die installierte App einmal online vollständig laden. Rechner, Simulation, Unterseiten und Untersuchungsbefunde sind danach offline verfügbar, externe Quellen nicht. Browser können Speicher löschen; eigene Daten regelmäßig exportieren. [Installationswege und Updates](LOKAL_STARTEN.md#als-app-speichern).

## Daten und Entwicklung

Vite erzeugt die [Sitemap](https://likelihood.engert.me/sitemap.xml), `robots.txt`, kanonische URLs und das Offline-Paket aus demselben Seitenverzeichnis. Die öffentlichen Adressen enthalten keine Fallparameter. `scripts/guides.ts` setzt Werte und Quellen der Praxisbeispiele beim Build in das HTML ein. Bei Profiländerungen auch die erklärenden Texte und die passenden Rechnerlinks prüfen.

Für die Suche sind die Fachseiten eigenständige Ziele. Voreinstellungen wie `/rechner/#beispiel=cushing` und `/simulation/#ansicht=untersuchung` wählen nur eine Ansicht derselben Seite. Ältere Links mit `?beispiel=` oder `?ansicht=` funktionieren weiterhin und können in der Search Console als alternative URLs erscheinen. Für die Indexierung die Fachseite oder die parameterfreie Hauptadresse prüfen.

Seitenkopf und Startlayout (`src/diagnostic-brand.css`, `src/diagnostic-start.css`) sowie Installationshilfe (`src/installGuide*`, `src/installHelp*`) in beiden Repositories ([TANTE PIAV](https://github.com/bummsgeordy/Tante-Piav/tree/main/src) und LikelihoodMD) identisch halten. Lokale Kopien erlauben unabhängige Builds ohne externe Abhängigkeit zur Laufzeit.

Kuratierte Daten liegen in `src/data/`: Erkrankungen, Settings, Tests, Prätestannahmen, Evidenzlücken, Modifikatoren, Diagnostikketten, Guidance, Praxisfragen und Untersuchungsbefunde. `pretest-assumptions.json` ist die einzige kanonische Prätestbasis; `probability: null` bedeutet **kein belastbarer Punktwert**, nicht null Prozent.

Exportformat **v7**; v1–v6 bleiben importierbar. Optionale Angaben zu Startwertbegründung, Spannenart und Testzuordnung ergänzen v7, ohne ältere eigene Einträge ungültig zu machen. Bestehende IDs und lokale Profile werden erhalten. Die private Mac-App gehört nicht zu diesem Repository und wurde nicht angepasst; ihre v7-Kompatibilität ist separat zu prüfen.

Importe ergänzen vorhandene eigene Daten. Änderungen an derselben ID benötigen eine Bestätigung; kuratierte Einträge werden nicht überschrieben.

Die Prüfungen vor einer Veröffentlichung:

```bash
npx playwright install chromium webkit
npm run validate:data
npm run test:run
npm run audit:evidence
npm run build
npm run check:pages
npm run check:bundle
npm run smoke:test
npm run test:e2e
npm audit --audit-level=high
```

Der Bundlecheck begrenzt den statischen JavaScript-Einstiegsgraphen je Seite auf 600 kB beziehungsweise 120 kB gzip. Nachgeladene Kontextdaten und die vollständige Offline-Vorhaltung sind zusätzlich zu berücksichtigen. Produktions-Sourcemaps werden nicht veröffentlicht.

[Veröffentlichung mit GitHub Desktop](docs/PUBLISHING.md) · [Datenbeiträge](docs/CONTRIBUTING.md)

## Lizenz

Projektcode: [MIT](LICENSE). Rechte an zitierten Quellen und am McGee-Buch verbleiben bei ihren Rechteinhabern. Die Code-Lizenz ersetzt keine Prüfung der Weiterverwendung von Quelleninhalten.
