---
description: List every `shortcut:` comment in the repo as a debt ledger — deferred work that must not quietly become permanent.
argument-hint: "[marker word, default: shortcut]"
allowed-tools: Bash(git grep:*)
---
Scan for deliberate shortcuts and report them as a ledger. Changes nothing.

$ARGUMENTS

!`git grep --no-index --exclude-standard -nE '(#|//|/[*]) ?(shortcut):' 2>/dev/null || echo "no markers found"`

If the line above gave a marker word instead of nothing, ignore the grep result and re-run it yourself with `-E '(#|//|/[*]) ?(<that word>):'` instead of `shortcut`.

For each hit, output one row: `<file>:<line>, <what was simplified>. ceiling: <the limit named>. upgrade: <the trigger to revisit>.` Pull the ceiling and trigger straight from the comment (`shortcut: <ceiling>, <upgrade path>`). Skip hits that aren't a deferral (e.g. a comment just mentioning the word). Flag any marker with no named ceiling/trigger as `no-trigger` — those rot silently.

End with `<N> markers, <M> with no trigger.` Nothing found: `No shortcut debt. Clean ledger.`
