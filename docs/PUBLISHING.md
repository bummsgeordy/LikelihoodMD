# Veröffentlichung und Datenpflege

## GitHub Desktop

1. Änderungen an Code und Daten prüfen.
2. Die in der [README](../README.md#daten-und-entwicklung) aufgeführten Prüfungen ausführen; Browserprüfungen verwenden den zuvor erzeugten Produktionsbuild.
3. Evidenzbericht mit `npm run audit:evidence` aktualisieren und zusammen mit den Änderungen lokal committen.
4. In GitHub Desktop **Push origin** wählen.

Ein Push auf `main` startet die Pages-Prüfung und Veröffentlichung. Ein lokaler Commit allein verändert die öffentliche Seite nicht. Das Projekt führt selbst keine Git-Operationen aus.

## GitHub Actions

Unter **Settings → Pages** muss **GitHub Actions** ausgewählt sein. Der Workflow liest die Node.js-Version aus [`.nvmrc`](../.nvmrc). Er prüft Daten, Unit-Tests, Abhängigkeiten, den reproduzierbaren Evidenzbericht, den Build, relative Seitenpfade, die Größe des initialen JavaScripts und Browserfunktionen mit Chromium und WebKit.

Schlägt ein Lauf fehl, zuerst im betroffenen Job den ersten fehlgeschlagenen Schritt öffnen. Ein rotes `validate` bedeutet nicht automatisch einen Fehler im Pages-Hosting. Den Fehler lokal beheben, Bericht gegebenenfalls neu erzeugen und den geprüften Commit pushen.

## Direktlinks

TANTE PIAV verlinkt auf den Rechner über öffentliche Kennungen, z. B. `/rechner/#erkrankung=morbus-basedow`, `/rechner/#untersuchung=appendizitis` und `/rechner/#frage=central-ai`. Bestehende Kennungen erhalten oder auf kompatible Ziele abbilden. Für klinische Beispiele `#beispiel=` nutzen, für die Sitemap nur kanonische Seiten ohne Voreinstellungen. Keine individuellen Befunde in Links aufnehmen.

## Datenpflege

Kuratierte Daten liegen in `src/data/`; dazu gehören auch `practice-questions.json` und `pretest-evidence-gaps.json`. Die [Beitragsregeln](CONTRIBUTING.md) beschreiben Pflichtangaben und fachliche Prüfung.

Browser-Ergänzungen werden nur lokal gespeichert. Ein JSON-Vorschlag oder eine lokale Reviewmarkierung ist keine Änderung der öffentlichen Datenbasis und keine fachliche Freigabe. Erst die geprüfte Repository-Änderung wird veröffentlicht.

Das Exportformat ist **v7** mit optionalem numerischem Prätestwert (`null` bedeutet fehlend). v1–v6 werden importiert und migriert. Ältere externe Editoren müssen vor Nutzung neuer Felder gesondert geprüft werden. Die private Mac-App liegt außerhalb dieses Repositorys und wird nicht mit veröffentlicht.

## Offline-Aktualisierung

Der Build erzeugt eine inhaltsabhängige Version mit SHA-256-Prüfsummen für alle Offline-Dateien. Der Service Worker akzeptiert ein Update erst, wenn alle Dateien zur gleichen Version gehören. Ein vollständiger Online-Aufruf ist Voraussetzung. Unterseiten erhalten bei Verbindungsfehlern ihren eigenen Cacheinhalt, nicht die Hauptseite als Ersatz.

Nach einem Update die App online öffnen und „Neue Version laden“ wählen. Externe Leitlinienlinks sind nicht Teil des Offline-Caches. Browserspeicher kann gelöscht werden; eigene Ergänzungen als JSON sichern.

## Repository-Schutz

Branch Protection für `main`, verpflichtende erfolgreiche Prüfungen und fachlich nachvollziehbare Pull Requests sind empfohlen. `reviewed` wird erst nach dokumentierter menschlicher Einzelprüfung gesetzt.
