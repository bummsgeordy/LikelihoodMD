# Lokal starten

Die Datei `index.html` im Projektordner ist die Entwicklungs-Einstiegsdatei der Vite-App und ist nicht für den direkten Doppelklick gedacht.

Auf macOS mit Node.js 26 LTS und npm kannst du stattdessen doppelklicken:

```text
Likelihood-Ratio-Rechner starten.command
```

Der Starter macht automatisch:

1. Bei fehlenden oder unpassenden Paketen: `npm ci --include=dev --ignore-scripts`
2. `npm run build` einschließlich Datenprüfung
3. Start eines lokalen Servers für `dist/`
4. Öffnen der App unter `http://127.0.0.1:5174/`

Das Terminalfenster muss offen bleiben, solange du die App nutzt. Zum Beenden `Ctrl-C` drücken oder das Fenster schließen.

Alternativ im Terminal:

```bash
npm ci --include=dev --ignore-scripts
npm run build
npm run preview -- --host 127.0.0.1 --port 5174 --strictPort
```

Wenn der Port belegt ist, die bisherige Vorschau schließen oder einen anderen Port angeben. Eigene Daten sind an die jeweilige Adresse einschließlich Port gebunden. Bei Verwendung des Standardports im Browser öffnen:

```text
http://127.0.0.1:5174/
```

## Als App speichern

[LikelihoodMD](https://likelihood.engert.me/) online öffnen. Der kleine Hinweis **Als App speichern** erscheint nur beim ersten Aufruf pro Browserprofil. Die Geräteauswahl lässt sich korrigieren. Auch nach dem Ausblenden bleibt die Installation im Browser möglich:

- [iPhone und iPad in Safari](https://support.apple.com/de-de/guide/iphone/iphea86e5236/ios): Teilen → Zum Home-Bildschirm → ggf. „Als Web-App öffnen“ → Hinzufügen.
- [Mac in Safari](https://support.apple.com/de-de/104996) ab macOS Sonoma: Ablage → Zum Dock hinzufügen.
- [Android in Chrome](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=de): Menü → Zum Startbildschirm hinzufügen → Installieren.
- [Chrome](https://support.google.com/chrome/answer/9658361?hl=de) oder [Edge](https://support.microsoft.com/de-de/edge/install-manage-or-uninstall-apps-in-microsoft-edge) am Computer: Installationssymbol in der Adressleiste oder Installationsoption im Browsermenü.

Auf dem iPhone **jede App über ihr eigenes Symbol einmal online vollständig laden**. Safari und die installierten Apps haben getrennte Speicher. Wer Querverweise auch in Safari nutzen möchte, öffnet beide Seiten dort ebenfalls einmal online. Bei einer Aktualisierung „Neue Version laden“ wählen oder alle Fenster der App schließen und neu öffnen.

Zum Prüfen WLAN ausschalten, Flugmodus aktivieren und den Rechner über das Symbol neu öffnen. Auch zuvor nicht aufgerufene Befunde und die Simulation sollten laden. Externe Quellen benötigen Internet. Nur die öffentlichen App-Dateien werden pro Version zusätzlich in IndexedDB gesichert. Nach dem Löschen der Websitedaten erneut online laden; eigene Ergänzungen regelmäßig als JSON exportieren.
