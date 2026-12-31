# LikelihoodMD

[Startseite](https://likelihood.engert.me/) · [Rechner](https://likelihood.engert.me/rechner/) · [Hintergrund](https://likelihood.engert.me/info/vierfeldertafel/) · [CKD-Risiko](https://likelihood.engert.me/info/ckd-risiko/) · [Simulation / Vortrag](https://likelihood.engert.me/simulation/) · [Über](https://likelihood.engert.me/ueber/)

## Die Idee

Ein Testergebnis ist nicht einfach „positiv oder negativ“. Seine Bedeutung hängt davon ab, wie wahrscheinlich die Erkrankung zuvor war, ob der Test zur klinischen Frage passt und unter welchen Bedingungen er durchgeführt wurde.

LikelihoodMD verbindet diese Fragen mit einer visuellen Bayes-Berechnung. Ein positiver Test bei einer seltenen Erkrankung kann häufig falsch positiv sein; ein negativer Test bei hoher Ausgangswahrscheinlichkeit muss nicht ausreichend beruhigen. Die anschließende Entscheidung hängt außerdem von Folgen, Belastung, Alternativen und Patientenpräferenzen ab.

## Benutzung

Unter **Klinisch denken** ergänzen sich zwei Werkzeuge: [TANTE PIAV](https://piav.engert.me/) führt vom Symptom zur Verdachtsdiagnose. LikelihoodMD zeigt, wie stark Befunde den Verdacht stützen oder entkräften. Ob das zur Diagnose oder zum Ausschluss reicht, ist klinisch zu beurteilen. Beim Projektwechsel werden keine Eingaben übertragen.

Auf der Startseite lässt sich bei unveränderter Testgüte die Ausgangswahrscheinlichkeit wechseln und in die Simulation übernehmen. Beim ersten Besuch startet der Rechner mit der **körperlichen Untersuchung**. Was klärt der Befund schon, und würde ein zusätzlicher Test das Vorgehen ändern? Die beiden Ansichten rechnen unabhängig voneinander. Bei weiteren Besuchen bleibt die letzte Auswahl erhalten. Praxisbeispiele und Direktlinks öffnen jeweils das passende Thema.

### Mit einer Praxisfrage beginnen

Im **Rechner → Praxisfragen** nach einem Befund suchen oder direkt ein Beispiel öffnen. Das Fachgebiet filtert nur die Liste. Beispiel: Bei Verdacht auf einen Pleuraerguss den gedämpften Klopfschall mit dem getasteten Stimmfremitus vergleichen. Was ändert sich, wenn die Daten von beatmeten Personen stammen? Die Varianten zeigen auch, wann eine Zahl nicht übertragbar ist. Für eine direkte Berechnung bleiben beide Rechner zugänglich.

### Diagnostische Tests

1. Über **A · Gebiete** ein Fachgebiet und eine Erkrankung wählen. Alternativ über **B · Suche** direkt nach Beschwerde, Erkrankung, Test oder Evidenzprofil suchen oder über **C · Fragen** mit einer klinischen Fragestellung beginnen. Die Suche liefert keine Rangfolge wahrscheinlicher Diagnosen.
2. Versorgungsbereich und, sofern angeboten, Anlass prüfen. Passendes Verfahren und gegebenenfalls Evidenzprofil wählen. Der Wechsel zwischen A, B und C allein verändert die Berechnung nicht.
3. Population, Quelle und Startannahme prüfen; die Prätestwahrscheinlichkeit bei Bedarf selbst anpassen.
4. Positive und negative Ergebnisse, Unsicherheit und mögliche nächste Klärung vergleichen. Auf dem Smartphone schalten die Felder „Positiv“ und „Negativ“ das Nomogramm um; beide Zahlen bleiben sichtbar.

Bei berechenbaren Tests zeigt die Übersicht beide möglichen Ergebnisse gleichzeitig. Beispiel: Beim 1-mg-Dexamethason-Hemmtest ergeben sich aus einer **angenommenen** Ausgangswahrscheinlichkeit von 5 % rund 35,6 % bei auffälligem und 0,081 % bei unauffälligem Ergebnis. Die Testgüte stammt aus [Galm et al., Tabelle 1](https://doi.org/10.1210/clinem/dgaa105), die 5 % sind keine gemessene Praxisprävalenz. Das Beispiel betrifft den Verdacht auf ein manifestes Cushing-Syndrom, nicht die Abklärung einer milden autonomen Cortisolsekretion.

Kategorische Befunde und klinische Abläufe bleiben ohne künstliche Posttestzahl. Unklare oder nicht verwertbare Befunde haben eigene Hinweise. [Erstbesuch und didaktische Vorschläge](docs/ERSTBESUCH.md).

## Ansichten

- **[Anamnese bei Hypothyreose](https://likelihood.engert.me/rechner/hypothyreose/):** 34 Einzelmerkmale oder die Anzahl von 13 ausgewählten Beschwerden im Nomogramm. Die Gruppen-LR ersetzt die Einzelwerte. Der Startwert von 5 % ist ein frei gewähltes Lehrbeispiel.
- **[Informationsgewinn nach Willis](https://likelihood.engert.me/simulation/informationsgewinn/):** Vier Diagnosen abwägen, beide Testausgänge einordnen und das weitere Vorgehen diskutieren. Die Balken zeigen für Testprofile mit direkt hinterlegter Sensitivität und Spezifität die Änderung der Wahrscheinlichkeit und der Unsicherheit. Für NT-proBNP lassen sich 125 und 400 pg/ml innerhalb derselben Population vergleichen. Das gewählte Beispiel lässt sich ins Nomogramm übernehmen. Der mittlere Informationsgewinn ist kein Maß für den klinischen Nutzen. Eine optionale Übung zeigt, wie häufig ein Ergebnis bei einer selbst gewählten Wahrscheinlichkeitsschwelle den nächsten Schritt ändern würde. Die Schwelle ist keine medizinische Empfehlung.
- **Praxisbeispiele:** [Dexamethason-Hemmtest](https://likelihood.engert.me/tests/dexamethason-hemmtest/), [dritter Herzton](https://likelihood.engert.me/befunde/dritter-herzton/), [TRAK](https://likelihood.engert.me/tests/trak-morbus-basedow/) und [tTG-IgA](https://likelihood.engert.me/tests/zoeliakie-ttg-iga/). Jede Praxisfrage auf der Startseite öffnet direkt den voreingestellten Rechner. Die hier verlinkten Fachseiten erklären Testprofil, Grenzen und Quellen.
- **Praxis:** 15 [ambulante Fallbeispiele](docs/EVIDENCE_AUDIT.md#ambulante-fallbeispiele) aus zwölf Fachperspektiven ergänzen die 13 strukturierten Fragestellungen der Testauswahl. Primäre und zentrale Nebenniereninsuffizienz sowie die Achsenerholung nach Glukokortikoiden sind getrennt.
- **Rechner:** Der LR-Vergleich stellt passende Profile bei gleichem Prätest gegenüber. Wechselt die Zielpopulation, muss die Startannahme neu geprüft werden. „Ambulant: Pneumologie“ setzt keinen Wert voraus. Seltene Wahrscheinlichkeiten wie 0,006 % bleiben rechnerisch erhalten.
- **Körperliche Untersuchung:** Suche nach Befund, Erkrankung oder Kürzel (z. B. „TVT“) oder über sechs Körpersysteme. Der LR-Vergleich zeigt die einzelnen Befunde einer Fragestellung bei gleicher Prätestwahrscheinlichkeit. Die Auswahl aktualisiert die Nomogramme. Auf kleinen Displays schalten die beiden Ergebnisfelder zwischen LR+ und LR− um.
- **[Simulation / Vortrag](https://likelihood.engert.me/simulation/):** Freie Testsimulation ohne vorgegebenen Test, wahlweise mit Katalogprofilen, Szenarien und Häufigkeitsbäumen. Die Reiter „Diagnostische Tests“ und „Informationsgewinn nach Willis“ behalten beim Wechsel ihre jeweiligen Eingaben. Den [LR-Vergleich körperlicher Befunde](https://likelihood.engert.me/rechner/#beispiel=herzton) gibt es im Rechner. Sechs Fallfragen, Vortragsmodus und Druckansicht ergänzen die Darstellung.
- **Hintergrund:** diagnostische Kennzahlen, [Nachtestwahrscheinlichkeit berechnen](https://likelihood.engert.me/wissen/nachtestwahrscheinlichkeit/) und [Fagan-Nomogramm lesen](https://likelihood.engert.me/wissen/fagan-nomogramm/).
- **CKD-Risiko:** KDIGO-Klassifikation, endpunktspezifische Hazard Ratios und ein externer Rechner für das absolute Nierenversagensrisiko. Prognostische HR sind keine diagnostischen LR.
- **Administration:** filterbarer Datenkatalog mit 50 Einträgen je Seite, lokale Ergänzungen und JSON-Import/-Export. „Rechnung zurücksetzen“ lässt eigene Daten bestehen. Nur „Eigene Daten löschen“ entfernt sie nach Bestätigung.

## Was die Zahlen bedeuten

Die körperliche Untersuchung umfasst 732 Einträge zu 82 Fragestellungen nach McGee, *Evidence-Based Physical Diagnosis*, 6. Auflage. Bei einem Eintrag zur Stimmübertragung ruht die Rechnung bis zur [Klärung der Zuordnung](docs/PRACTICE_REVIEW.md#ambulante-praxisfragen). LR+ bezieht sich auf das erfüllte Kriterium, auch wenn dieses „Puls nicht tastbar“ lautet. Die [deutsche Arbeitsfassung](docs/BEFUNDSPRACHE.md) ersetzt weder das Buch noch die fachliche Einzelprüfung.

Im LR-Vergleich markiert die gestrichelte Linie den Prätest, der Kreis den positiven und das Quadrat den negativen Posttestwert. Die Frage und der Untersuchungskontext haben Vorrang. Innerhalb einer Gruppe ist die Sortierung nach LR+ oder LR− optional. [LR+ > 10 bzw. LR− < 0,1](https://doi.org/10.1001/jama.271.9.703) sind Faustregeln für starke Evidenz in der jeweiligen Richtung, keine Entscheidungsschwellen. Fehlende Werte bleiben offen. Die Zeilen sind Alternativen, keine Testkette oder Qualitätsrangliste.

Zu 24 Krankheitsbildern gibt es 60 Tests mit 69 Evidenzprofilen: 34 für eine Bayes-Rechnung, fünf mit Kategorien und 30 zur klinischen Einordnung. Von 94 Prätesteinträgen enthalten 92 einen Startwert, davon sind 20 unvalidierte Arbeitsannahmen. EU-TIRADS 1 und 2 bleiben ohne Punktwert. Die [Übersicht nach Setting](docs/EVIDENCE_AUDIT.md#grundannahmen-nach-setting) unterscheidet zugeordnete Populationen von allgemeinen Referenzen.

**Studienwerte und Arbeitsannahmen sind nicht dasselbe.** Beobachtete Häufigkeiten, übertragene Kohorten, gerundete Referenzwerte und nicht validierte Arbeitsannahmen sind getrennt gekennzeichnet. Bei einer Arbeitsannahme begründen Quellen den klinischen Kontext, nicht zwingend die gewählte Prozentzahl. Deren Auswahl ist eigens erläutert. Studienintervalle, Unterschiede zwischen Studien und hypothetische Szenariospannen bleiben unterscheidbar; eine Spanne liefert nicht automatisch einen Mittelpunkt.

Eigene Eingaben bleiben erhalten. Ohne anwendbare Startannahme steht ein separat markiertes Lehrbeispiel von 5 % bereit; bewusst geleerte oder ungültige Eingaben werden nicht berechnet. EU-TIRADS 1/2 eröffnen keine FNA-Rechnung. Die körperliche Untersuchung behält ihre manuelle Prätesteingabe.

Quellenprüfung (`sourceCheck`) und menschliche Freigabe (`reviewStatus`) sind getrennt. Eine recherchierte Fundstelle macht einen Eintrag nicht automatisch klinisch übertragbar oder freigegeben. Einschränkungen stehen am Ergebnis und im [Evidenz-Audit](docs/EVIDENCE_AUDIT.md).

Häufigkeitsbäume verwenden nur direkt hinterlegte Sensitivität und Spezifität. LR-Werte werden nicht rückwärts in scheinexakte Testgüte umgerechnet. Kombinierte Extremwerte ergeben eine **Szenariospanne**, kein gemeinsames 95-%-Konfidenzintervall. Die derzeitigen Diagnostikketten sind klinische Abläufe ohne numerische LR-Verkettung.

## Zweck und Grenzen

Ziel ist die Schulung analytischen Denkens in der erwachsenen ambulanten Versorgung, nicht eine automatische Diagnose, Therapie oder vollständige Laborinterpretation. Weniger Untersuchungen sind nicht grundsätzlich besser. Eine Verbesserung realer Patientenversorgung ist durch die App nicht nachgewiesen.

Keine Patientenakte, kein Login, kein Backend und kein Tracking. Eigene Ergänzungen bleiben im jeweiligen Browser; Webseitenbesucher verändern die öffentliche Datenbasis nicht. Externe Quellen brauchen Internet. Vor patientenbezogener Entscheidungsunterstützung muss die konkrete Zweckbestimmung fachlich und regulatorisch geprüft werden; ein Disclaimer allein genügt nicht.

[Medizinische Änderungen und offene Prüfungen](docs/PRACTICE_REVIEW.md) · [Fachliche Regeln](docs/GOVERNANCE.md)

## Lokal starten

Empfohlen: Node.js 26 LTS (wie in der GitHub-Prüfung, siehe `.nvmrc`):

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

Für die Suche sind die Fachseiten eigenständige Ziele. Voreinstellungen wie `/rechner/#beispiel=cushing` wählen eine Ansicht derselben Seite. Der frühere Link `/simulation/#ansicht=untersuchung` öffnet die körperliche Untersuchung im Rechner. Ältere Links mit `?beispiel=` oder `?ansicht=` funktionieren weiterhin und können in der Search Console als alternative URLs erscheinen. Für die Indexierung die Fachseite oder die parameterfreie Hauptadresse prüfen.

LikelihoodMD orientiert sich an [engert.me](https://engert.me/): gemeinsame Bildzeichen, Typografie, Farben und kurze Einstiege. [TANTE PIAV](https://github.com/bummsgeordy/Tante-Piav) und LikelihoodMD teilen den klinischen Ablauf und ein stabiles [Linkformat](docs/PUBLISHING.md). Die Seiten bleiben unabhängig installierbar und laden keine Gestaltungselemente von anderen Projekten.

Kuratierte Daten liegen in `src/data/`: Erkrankungen, Settings, Tests, Prätestannahmen, Evidenzlücken, Modifikatoren, Diagnostikketten, Guidance, Praxisfragen und Untersuchungsbefunde. `pretest-assumptions.json` ist die einzige kanonische Prätestbasis; `probability: null` bedeutet **kein belastbarer Punktwert**, nicht null Prozent. Der Suchindex in [caseIndex.ts](src/app/caseIndex.ts) verweist über öffentliche Themenkennungen auf die bei Bedarf geladenen [Fallbeispiele](src/data/cases.ts). Ihre Eingaben und Varianten bleiben im geöffneten Dokument.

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

Die Browsertests starten den gebauten Stand auf einem eigenen Port (Standard: 45173, einstellbar über `LIKELIHOODMD_TEST_PORT`). Einen laufenden Server eines anderen Projekts verwenden sie nicht.

Der Bundlecheck begrenzt das initiale JavaScript des Rechners auf 260 kB beziehungsweise 80 kB gzip. Für Startseite und Simulation gelten 600/120 kB. Untersuchungsbefunde, Testdaten und Datenkatalog werden im Rechner getrennt geladen. Nachgeladene Kontextdaten und die vollständige Offline-Vorhaltung sind zusätzlich zu berücksichtigen. Produktions-Sourcemaps werden nicht veröffentlicht.

[Veröffentlichung mit GitHub Desktop](docs/PUBLISHING.md) · [Datenbeiträge](docs/CONTRIBUTING.md)

## Lizenz

Projektcode: [MIT](LICENSE). Rechte an zitierten Quellen und am McGee-Buch verbleiben bei ihren Rechteinhabern. Die Code-Lizenz ersetzt keine Prüfung der Weiterverwendung von Quelleninhalten.
