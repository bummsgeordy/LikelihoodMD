# Lokal starten

Die Datei `index.html` im Projektordner ist die Entwicklungs-Einstiegsdatei der Vite-App und ist nicht für den direkten Doppelklick gedacht.

Auf macOS kannst du stattdessen doppelklicken:

```text
Likelihood-Ratio-Rechner starten.command
```

Der Starter macht automatisch:

1. Falls nötig: `npm install`
2. Falls nötig: `npm run build`
3. Start eines lokalen Servers für `dist/`
4. Öffnen der App unter `http://127.0.0.1:5174/`

Das Terminalfenster muss offen bleiben, solange du die App nutzt. Zum Beenden `Ctrl-C` drücken oder das Fenster schließen.

Alternativ im Terminal:

```bash
npm install
npm run build
python3 -m http.server 5174 --bind 127.0.0.1 --directory dist
```

Danach im Browser öffnen:

```text
http://127.0.0.1:5174/
```

## Als App speichern

[LikelihoodMD](https://likelihood.engert.me/) online öffnen. Der kleine Hinweis **Als App speichern** erscheint nur beim ersten Aufruf pro Browserprofil. Die Geräteauswahl lässt sich korrigieren. Auch nach dem Ausblenden bleibt die Installation im Browser möglich:

- [iPhone und iPad in Safari](https://support.apple.com/de-de/guide/iphone/iphea86e5236/ios): Teilen → Zum Home-Bildschirm → ggf. „Als Web-App öffnen“ → Hinzufügen.
- [Mac in Safari](https://support.apple.com/de-de/104996) ab macOS Sonoma: Ablage → Zum Dock hinzufügen.
- [Android in Chrome](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=de): Menü → Zum Startbildschirm hinzufügen → Installieren.
- [Chrome](https://support.google.com/chrome/answer/9658361?hl=de) oder [Edge](https://support.microsoft.com/de-de/edge/install-manage-or-uninstall-apps-in-microsoft-edge) am Computer: Installationssymbol in der Adressleiste oder Installationsoption im Browsermenü.

Die App über das neue Symbol einmal online vollständig laden. Zum Prüfen anschließend im Flugmodus den Rechner öffnen. Externe Quellenlinks benötigen weiterhin Internet. Bei einer Aktualisierung „Neue Version laden“ wählen oder alle Fenster der App schließen und neu öffnen. Browser können den Gerätespeicher löschen; eigene Ergänzungen regelmäßig als JSON exportieren.
