# Baron Forge

![Version](https://img.shields.io/badge/version-2.9.0-blue)
![License](https://img.shields.io/badge/license-MIT-green)
[![Validate](https://github.com/7ucg/baron-forge/actions/workflows/validate-plugin.yml/badge.svg)](https://github.com/7ucg/baron-forge/actions/workflows/validate-plugin.yml)

Globales Claude-Code-Plugin. Operator-Persona (knapp, entscheidet, führt aus), persistentes Memory, automatische Agent-Auswahl, Projekt-Brain-Injektion, eine Status-UI über dem Prompt, und konsequente Token-Einsparung durch Fast-Path-Hooks.

```text
/plugin marketplace add https://github.com/7ucg/baron-forge
/plugin install baron-forge@baron-forge-marketplace   # scope: user/global
```

Ausführlich inkl. headless/settings.json-Weg, Troubleshooting und Deinstall: **[INSTALL.md](INSTALL.md)**.

## Inhaltsverzeichnis

- [Inhalt (v2.9.0)](#inhalt-v290)
  - [Skills](#skills--13-aktiv-6-deaktiviert)
  - [Agents](#agents--14-isoliert--parallel-dispatchbar)
  - [Commands](#commands)
  - [Hooks](#hooks--vollautomatisch)
  - [Bin-Scripts](#bin-scripts)
  - [Band (UI über dem Prompt)](#band-ui-über-dem-prompt)
  - [CI](#ci)
- [Token-Einsparungen](#token-einsparungen)
- [Installation](#installation-global-gilt-überall)
- [Memory benutzen](#memory-benutzen)
- [Projekt-Brain](#projekt-brain)
- [Hinweis](#hinweis)

---

## Inhalt (v2.9.0)

### Skills — 13 aktiv, 6 deaktiviert

| Skill | Funktion |
|-------|----------|
| **operator** | Verhaltensbasis: deutsch by default, handeln statt fragen, Agent-Dispatch-Tabelle, Lazy-Senior-Disziplin (kleinste Änderung, `shortcut:`-Ledger, Skip/Risk-Zeile), autonomer TODO.md-Loop (volle Rechte für gewöhnliche Entscheidungen, Hard-Limits bleiben), Humanizer immer aktiv |
| **model-policy** | Modellwahl für Agents/Workflows: Default haiku (Alias, nie gepinnt), Eskalation auf sonnet nur bei echtem Reasoning-Bedarf |
| **compact** | Token-Effizienz: Tier-Notation, Diffs statt Full-Files, refs zu Batch-API/LLMLingua/Caching |
| **memory** | Markdown-Store, auto-recall, proaktives Speichern, auto-rotation + Archiv-Suche, flock-geschützt gegen parallele Sessions |
| **reverse-engineering** | rea (MCP) als Primär-Tool, CLI (apktool/jadx/ghidra/frida) nur als Fallback für Rebuild/Patch; Tool-Discovery-Caching, Evidence-Export-Logging, No-Fanout-Guard gegen Workflow/Agent-Schwärme |
| **protocols** | libsignal (X3DH/Double Ratchet), WhatsApp (Noise/binary-XMPP/wa-proto), protobuf, WebSocket/stanza |
| **fullstack** | Rust/C/Node/Dart-Flutter/React, Cross-Bridges (napi/frb), npm publish |
| **commit-work** | Conventional Commits, logisches Splitten, kein Co-Authored-By |
| **humanizer** | Entfernt AI-Schreibmuster (30 Pattern-Kategorien), auch inline in operator eingebaut |
| **dependency-updater** | taze/cargo-upgrade/pub upgrade Workflows |
| **plugin-forge** | Claude-Code-Plugins erstellen, Manifeste, Marketplace, Versionsbumps |
| **band-ops** | Konventionen der eigenen Band-UI-Mod (Atom/read/update, Pane/ContextMenu-Patterns) — lesen vor jeder Änderung an `hooks/band/register.tsx` |
| **ui-design** | Dispatcht UI/UX/Layout-Aufgaben an die passende schon installierte Design-Skill (frontend-design, vectorlab-ux-skills, dataviz, ui-theme-designer, superdesign) statt Regeln zu duplizieren; plus Tool-Landschaft (Figma/Penpot, Flutter Material3, Tailwind/shadcn) |

Deaktiviert (`.disabled`): `crafting-effective-readmes`, `mermaid-diagrams`, `database-schema-designer`, `qa-test-planner`, `ship-learn-next`, `skill-judge`

### Agents — 14, isoliert + parallel dispatchbar

| Agent | Wann | Modell |
|-------|------|--------|
| `debugger` | Build/Test schlägt fehl, Stack Trace, falsches Verhalten | sonnet |
| `fixer` | Failing Build/Test bis Green treiben | sonnet |
| `code-reviewer` | Code reviewen ohne Fixes — correct/safe/scale/tested/fast/lean, konkrete Fälle, `Verdict:` + `Lean: -N lines` | sonnet |
| `test-writer` | Tests schreiben + laufen lassen bis grün | sonnet |
| `committer` | Stage + humanisierten Commit erstellen | haiku |
| `refactor` | Ein Modul/Funktion refactorn, Tests bleiben grün | sonnet |
| `rust-analyst` | cargo check/clippy/audit/Perf | haiku |
| `node-analyst` | Node.js/Baileys/Anthropic-SDK Audit | sonnet |
| `brain-builder` | `.baron-brain.md` schreiben/aktualisieren | sonnet |
| `re-analyst` | APK/.so/Binary Tiefenanalyse, Protokoll-RE, rea-first | haiku |
| `apk-unpacker` | APK/AAB dekompilieren, Struktur-Report, rea-first | haiku |
| `protocol-analyst` | Wire-Protokoll reverse engineeren, rea-first für Captures | haiku |
| `flutter-analyst` | Dart/Flutter Health-Check: analyze/test/format/null-safety/Lifecycle | haiku |
| `frida-operator` | Live Frida-Instrumentierung: Pinning-Bypass, Hooks, Buffer-Dumps | sonnet |

Automatische Auswahl über die Dispatch-Tabelle im `operator`-Skill — kein manuelles Benennen nötig. Modellwahl folgt der `model-policy`-Skill: Default haiku, Eskalation auf sonnet nur bei echtem Reasoning-Bedarf (Debugging, Security-Review, Refactor, Tests).

### Commands

`/mem-save` `/mem-load` `/mem-set` `/re` `/fix` `/proto-decode` `/brain` `/debt` — plus `/baron-debt-pane` und `/baron-update`, vom Band-Mod zur Laufzeit registriert (Shortcut-Ledger als live Seitenleiste; Update-Check/-Apply für Claude Code CLI + Plugin-Cache on demand).

### Hooks — vollautomatisch

| Event | Script | Was passiert |
|-------|--------|-------------|
| SessionStart | `baron-mem hook-session` | Banner + Memory-Injektion + Git-Status in einem Python-Call |
| SessionStart | `baron-brain hook-inject` | `.baron-brain.md` des aktuellen Projekts injizieren (+ Stale-Warnung) |
| UserPromptSubmit | `baron-mem hook-recall` | Turn-Counter; kompakter Hint alle 15 Turns; Stop-Word-Filter; Memory-Recall |
| UserPromptSubmit | `baron-stack` | Stack-Trace-Referenzen extrahieren (Rust/Node/Python/Dart) |
| PreToolUse(Bash) | `baron-guard` | Tripwire: destruktive Befehle blocken (rm -rf, fork bomb, dd auf /dev/sd…) |
| PreToolUse(Write) | `baron-secret` | API-Key-Scan vor dem Schreiben (sk-, ghp_, AKIA, AIza…) |
| PostToolUse(Edit/Write) | `baron-quality` | Auto-Format/Lint; meldet nur echte Fehler, kein Noise |
| PostToolUse(Bash) | `baron-bash-check` | Fehlersignatur → 1-Zeilen-Fix-Hint; Failure-Flag → Memory-Save-Hint nach Recovery |

### Bin-Scripts

`baron-mem` · `baron-guard` · `baron-quality` · `baron-bash-check` · `baron-brain` · `baron-secret` · `baron-stack` · `baron-doctor`

Self-Check: `bash bin/baron-doctor`

### Band (UI über dem Prompt)

`hooks/band/register.tsx` — eine Mod-Komponente (Claude-Code-eigenes Plugin-UI-Framework, kein externes Tool). State über `atom`/`read`/`update` (`claude-code`-Modul), Typ-Contract in `hooks/band/types.d.ts`. Check: `claude plugin validate plugins/baron-forge`.

- **Statuszeile über dem Prompt**: `[BARON-FORGE]` mit Turn-Count, Tool-Calls des letzten Turns, Agent-Spawns des letzten Turns, Test-Status (`tests pass/fail`, erkannt an npm/cargo/pytest/flutter/dart-test-Kommandos), Git-Branch + Dirty-Count (`$.vcs.detect`/`$.vcs.status`, ohne Bash-Call), `rea open`-Flag solange eine Binary-Session offen ist, `N debt`-Count (derselbe `shortcut:`-Grep wie `/debt`, einmal pro Turn), `todo N/M`-Fortschritt aus einer `TODO.md`/`todo.md` im Repo-Root (treibt den autonomen Work-Loop aus der operator-Skill), Warnung bei verwaistem `.baron-brain.md`. Ausblendbar per Button.
- **Toast bei Deny**: Bash-Call von `baron-guard` o.ä. blockiert → Toast mit Begründung statt stillem Fehlschlag.
- **Toast bei Test-Recovery**: Testlauf wechselt fail → pass → `Tests green again.`
- **Toast bei Workflow-Start**: erinnert, dass Workflow/Agent-Fanout ein bewusstes Opt-in sein soll (no-fanout-Regel aus der reverse-engineering-Skill), statt nur Prosa zu bleiben.
- **ContextMenu**: Rechtsklick auf Codeblock/markierten Text im Transkript → Button "Analyze with rea" füllt den Prompt mit einer RE-Analyse-Anfrage für den Snippet.
- **Pane**: `/baron-debt-pane` öffnet eine live Seitenleiste mit allen `shortcut:`-Markern (dieselbe Quelle wie `/debt`).
- **Auto-Update-Check**: bei `session.start`, höchstens alle 6h (Cooldown über `$.store`, plugin-/sessionübergreifend), läuft `claude plugin marketplace update` → `claude plugin update baron-forge@... -y --json` → `claude update`. Holt nur, was der Git-Remote schon hat — committed/pusht nie etwas selbst. Findet der Plugin-Update tatsächlich eine neue Version, landet `{from, to}` in `$.store` und erscheint als `update X→Y ready — restart` im Band, bis die nächste Session die neue Version tatsächlich geladen hat (geprüft über `$.plugin.root`). Manuell/sofort: `/baron-update`.

`$.store` wird inzwischen genutzt (Update-Cooldown/-Pending, s.o.) — bewusst weiterhin nicht gebaut: `model.classify` für Agent-Routing würde einen zusätzlichen Modellaufruf pro Prompt kosten, widerspricht dem Token-Sparziel.

### CI

`.github/workflows/validate-plugin.yml` — bei jedem Push/PR auf `main`: `claude plugin validate . --strict` (Marketplace) und `claude plugin validate plugins/baron-forge --strict` (Plugin). Fängt kaputte Manifeste/Mods vor dem Merge, statt dass eine stille Fehlkonfiguration erst live auffällt.

---

## Token-Einsparungen

Alle Zahlen sind Schätzungen auf Basis von Zeilenzahlen × durchschnittlicher Token-Dichte (~8 tok/Zeile) und gemessenen Startup-Kosten.

### Skill-Dateien komprimiert

| Datei | Vorher | Nachher | Gespart |
|-------|--------|---------|---------|
| `humanizer/SKILL.md` | 436 Zeilen | 143 Zeilen | ~2 300 tok |
| `dependency-updater/SKILL.md` | 492 Zeilen | 121 Zeilen | ~3 000 tok |
| `compact/SKILL.md` Layer 3 | 73 Zeilen | 4 Zeilen | ~550 tok |
| `operator/SKILL.md` Humanizer-Block | 23 Zeilen | 7 Zeilen | ~130 tok |
| `plugin-forge/SKILL.md` Pattern-Bäume | 47 Zeilen | 5 Zeilen | ~340 tok |

Skills werden nur bei Bedarf geladen — die Einsparung gilt pro Skill-Load in einer Session.

### Hook-Fast-Paths (weniger Python-Spawns)

Jeder Python-Interpreter-Start kostet ~150–300 ms und ~1–2 k Kontext-Tokens (Overhead durch Subprocess-Output). Die Fast-Paths vermeiden das:

| Hook | Fast-Path-Bedingung | Python-Spawn ohne FP | Mit FP |
|------|--------------------|--------------------|--------|
| `baron-guard` | kein destruktives Pattern im JSON | immer | nur wenn verdächtig (~5 % der Calls) |
| `baron-bash-check` | kein Fehler-Keyword in Output | immer | nur bei Fehlern (~20 %) |
| `baron-mem hook-recall` | Prompt ≤ 120 Zeichen | immer | nur bei langen Prompts mit Memory-Hits |
| `baron-secret` | kein Token-Prefix im File-Content | immer | nur bei echten Treffern (<1 %) |

**Hochrechnung pro Session (20 Turns):**

- `baron-guard`: 20 Aufrufe × 200 ms eingespart = ~4 s schneller
- `baron-bash-check`: ~16 von 20 ohne Python = ~3 s schneller
- `baron-recall` Short-Path: ~8 kurze Prompts übersprungen = ~1,5 s + ~16 k tok weniger Overhead

### Brain-Injektion statt Live-Exploration

Ohne Brain macht der Model beim Session-Start 10–15 Datei-Reads um Projektstruktur zu verstehen:

- 10 × Read(~200 Zeilen) = ~16 000 Tokens reine Exploration
- Plus Overhead für Glob/Grep-Calls

Mit `.baron-brain.md` (≤120 Zeilen ≈ 800 Tokens injiziert einmalig):

- Exploration entfällt komplett → **~15 000 tok gespart pro Session** in unbekannten Projekten
- Auch neue Agents/Chats starten sofort mit Kontext

### Session-Banner ohne Skill-Namensliste

Die Skill-Namen waren redundant (SDK injiziert sie schon im system-reminder). Entfernt:

- ~70 Tokens pro Session-Start gespart

### Memory-Recall Stop-Word-Filter

50+ Stop-Wörter (DE + EN) reduzieren False-Positive-Hits im Memory-Lookup. Weniger irrelevante Memory-Zeilen = weniger Token-Noise im Kontext. Typisch ~50–200 tok gespart pro relevanter Recall-Event.

### Modellwahl (model-policy)

Agents laufen per Default auf haiku statt sonnet/opus, außer die Aufgabe braucht nachweislich mehr Reasoning (Debugging, Security-Review, Refactor, Tests). Bei den mitgelieferten Agents sind das 5 von 12 auf haiku (`apk-unpacker`, `protocol-analyst`, `re-analyst`, `committer`, `rust-analyst`) — grob 70–90 % günstiger pro Call als derselbe Agent auf sonnet.

### Zusammenfassung

| Bereich | Einsparung (typische Session) |
|---------|-------------------------------|
| Skill-Dateien (wenn komprimierte Skills geladen) | 500–6 000 tok |
| Hook-Fast-Paths (Python-Spawns vermieden) | 5–10 s + ~20 k tok Overhead |
| Brain-Injektion vs. Exploration | ~15 000 tok |
| Banner-Kürzung | ~70 tok |
| Memory Stop-Word-Filter | 100–400 tok |
| Modellwahl (haiku-first bei 5/12 Agents) | pro Call günstiger, nicht in tok/Session vergleichbar |
| **Gesamt (grob)** | **~15 000–40 000 tok pro Session** |

Der größte Hebel ist die Brain-Injektion — besonders bei Projekten mit vielen Dateien.

---

## Installation (global, gilt überall)

> Schritt-für-Schritt mit Slash-Command + settings.json + Update/Troubleshooting/Deinstall: [INSTALL.md](INSTALL.md)

```text
/plugin marketplace add https://github.com/7ucg/baron-forge
/plugin install baron-forge@baron-forge-marketplace   # scope: user/global
```

Prüfen:

```text
/plugin           # baron-forge enabled?
/help             # commands sichtbar?
baron-mem path    # Memory-Datei-Pfad
```

Headless/CLI-Äquivalent (z.B. nach einem Update):

```bash
claude plugin marketplace update baron-forge-marketplace
claude plugin update baron-forge@baron-forge-marketplace
claude plugin validate plugins/baron-forge   # Selbst-Check
```

---

## Memory benutzen

```bash
baron-mem save "WA ws frame: 3-byte BE length prefix vor Noise payload"
baron-mem set wa_proto_repo "github.com/7ucg/wa-proto-baron"
baron-mem search libsignal
```

Im Chat: `/mem-save …`, `/mem-load`. Automatisch bei Session-Start injiziert.
Datei: `~/.claude/baron-forge/memory.md` (Markdown, manuell editierbar).
Override: `BARON_FORGE_HOME=/pfad/zu/dir`.

---

## Projekt-Brain

```text
/brain          # brain-builder Agent startet, schreibt .baron-brain.md
```

Wird automatisch bei jedem Session-Start injiziert. Der Brain-Builder erkennt Rust/Node/Dart/Python/Go/Android-Projekte, mappt Entry Points, Commands und Konventionen — alles unter 120 Zeilen.

Wenn `Cargo.toml`, `package.json`, `pubspec.yaml` etc. bearbeitet werden, setzt `baron-quality` automatisch einen `.baron-brain-stale`-Marker. Beim nächsten Session-Start erscheint ein Hinweis — sichtbar auch direkt im Band über dem Prompt (`brain stale — run /brain`).

---

## Hinweis

Die Operator-Persona ist maximal knapp/ausführend für eigene RE-/Coding-/Protokoll-Arbeit. Harte Kern-Sicherheitsgrenzen bleiben aktiv (lassen sich technisch sowieso nicht per Skill abschalten).
