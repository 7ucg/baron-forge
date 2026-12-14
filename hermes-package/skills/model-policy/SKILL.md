---
name: model-policy
description: "Model selection policy for every subagent (Agent tool) and Workflow script dispatch. Default is always the haiku alias — never a pinned snapshot — escalate to sonnet only when the task genuinely needs more reasoning effort. Use this whenever spawning an agent, writing agent frontmatter, or authoring a Workflow pipeline."
---

# Model Policy

## Rule

Default model for any agent, subagent dispatch, or Workflow `agent()` call: **haiku** (the alias, not a pinned snapshot like `claude-haiku-5-5`). Aliases always resolve to the current model, so this policy never goes stale across model generations. Escalate to **sonnet** only when the step genuinely needs more effort. Never jump straight to opus/xhigh for routine work.

## When haiku is enough (default)

Mechanical, rule-based, single-pass, or well-templated tasks: file inventory/reports, string/byte decoding, output parsing (lint/audit/clippy triage), staging + templated commit messages, format conversion, structured extraction, straightforward grep-and-report.

## When to escalate to sonnet

Only when the step needs real reasoning: ambiguous root-cause debugging, security/correctness review, cross-file refactors that must keep tests green, writing tests that must pass on first run, synthesizing a compact brain file from a messy codebase. If a haiku-run agent reports it's stuck or genuinely under-equipped, re-dispatch the same task on sonnet — don't pre-escalate out of caution.

## Applying it

- **Agent frontmatter** (`plugins/baron-forge/agents/*.md`): `model: haiku` unless the agent's job matches an escalation case above.
- **Agent tool calls**: pass `model: "haiku"` by default; override to `"sonnet"` only for a specific invocation that needs it, never as the agent's new baseline.
- **Workflow scripts** (`agent()` calls in a `Workflow` pipeline): same split — cheap/parallel fan-out steps on haiku, the step that verifies or judges correctness on sonnet.
- Never pin a dated snapshot ID in any of the above — always the bare alias.
- Still need more than sonnet gives? Opus is the one further escalation, used sparingly and never by default.
