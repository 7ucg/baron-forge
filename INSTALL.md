# Baron Forge — Installation

Anleitung, um das Plugin global in Claude Code zu installieren (gilt dann in jedem Projekt). Drei Wege: per Slash-Command (empfohlen), direkt über `settings.json`, oder per CLI (`claude plugin …`, headless/CI-tauglich).

## Inhaltsverzeichnis

- [Weg A — Slash-Command](#weg-a--slash-command-empfohlen)
- [Weg B — settings.json](#weg-b--direkt-in-settingsjson-headless--ohne-ui)
- [Weg C — CLI](#weg-c--claude-plugin-cli)
- [Prüfen](#prüfen)
- [Updaten](#updaten)
- [Troubleshooting](#troubleshooting)
- [Deinstallieren](#deinstallieren)
- [Memory-Pfad](#memory-pfad-optional)

---

## Weg A — Slash-Command (empfohlen)

In Claude Code:

```
/plugin marketplace add https://github.com/7ucg/baron-forge
/plugin install baron-forge@baron-forge-marketplace
```

Beim Install **scope: user/global** wählen → aktiv in allen Projekten.

---

## Weg B — direkt in settings.json (headless / ohne UI)

Datei: `~/.claude/settings.json` (Windows: `c:/Users/<user>/.claude/settings.json`). Zwei Einträge ergänzen:

```jsonc
{
  "extraKnownMarketplaces": {
    "baron-forge-marketplace": {
      "source": { "source": "git", "url": "https://github.com/7ucg/baron-forge.git" }
    }
  },
  "enabledPlugins": {
    "baron-forge@baron-forge-marketplace": true
  }
}
```

(Bestehende Keys nicht überschreiben — nur die zwei Einträge mergen.) Danach **Claude Code neu starten**.

---

## Weg C — `claude plugin` CLI

Gleiches Ergebnis wie Weg A/B, aber scriptbar (CI, Dotfiles-Setup, ein frischer Rechner):

```bash
claude plugin marketplace add https://github.com/7ucg/baron-forge --scope user
claude plugin install baron-forge@baron-forge-marketplace
```

---

## Prüfen

Im Chat, nach dem Neustart:

```
/plugin                 # baron-forge enabled?
/help                   # /re /fix /mem-save /mem-load /mem-set /proto-decode /brain /debt sichtbar?
```

Oder per CLI, ohne Session:

```bash
claude plugin list                                   # Version, Status
claude plugin validate plugins/baron-forge           # Manifest/Mod korrekt?
```

---

## Updaten

```
/plugin update baron-forge@baron-forge-marketplace
```

Oder per CLI (gleiche zwei Schritte, die auch ein Rebuild aus dem eigenen Fork braucht):

```bash
claude plugin marketplace update baron-forge-marketplace   # Cache vom Remote neu ziehen
claude plugin update baron-forge@baron-forge-marketplace   # installierte Version nachziehen
```

**Danach neu starten** — eine laufende Session hat die alte Version schon geladen, egal welcher Weg.

---

## Troubleshooting

### "Ich hab was geändert, aber nichts ist anders"

Der Marketplace zieht vom Git-Remote, nicht vom lokalen Arbeitsverzeichnis. Ein lokaler Edit ohne Commit+Push existiert für jede installierte Session schlicht nicht — und selbst nach dem Push bleibt der lokale Plugin-Cache (`~/.claude/plugins/cache/baron-forge-marketplace/`) auf der alten Version, bis er explizit aktualisiert wird.

Reihenfolge, die wirklich zieht:

```bash
git add -A && git commit -m "…" && git push origin main
claude plugin marketplace update baron-forge-marketplace
claude plugin update baron-forge@baron-forge-marketplace
```

Dann **jede offene Session neu starten** (auch die, in der gerade editiert wurde) — ein Reload während der Session reicht nicht, der Plugin-Code wird nur beim Start geladen.

### `enabledPlugins` steht auf `true`, trotzdem inaktiv

Prüfen, ob `extraKnownMarketplaces.baron-forge-marketplace.source` wirklich auf `7ucg/baron-forge` zeigt (Tippfehler, falscher Fork) und ob der Key exakt `baron-forge@baron-forge-marketplace` lautet — beides case- und tippfehlersensitiv.

### Manifest/Mod lässt sich nicht laden

```bash
claude plugin validate plugins/baron-forge --strict
```

Läuft auch automatisch in CI (`.github/workflows/validate-plugin.yml`) bei jedem Push/PR.

---

## Deinstallieren

- Slash-Command: `/plugin uninstall baron-forge@baron-forge-marketplace`
- CLI: `claude plugin uninstall baron-forge@baron-forge-marketplace`
- Oder in `settings.json` die zwei Einträge wieder entfernen und neu starten.

---

## Memory-Pfad (optional)

Memory liegt global unter `~/.claude/baron-forge/memory.md`. Überschreibbar via Env-Var `BARON_FORGE_HOME`.
