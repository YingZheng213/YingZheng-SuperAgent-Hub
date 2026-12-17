# dsh-vibe-translator · Vibe-to-Spec Feasibility Translator

<img src="./assets/icon.svg" width="96" height="96" align="right" alt="dsh-vibe-translator">

> Turn "I want to build an X" into an **executable, acceptance-testable, downgrade-able** spec — and get a concrete next step when things fail.

A community plugin for DeepSeek Harness (DSH). Zero dependencies, pure JS ESM, touches only public seams (`tools`, `skills`), zero DSH core changes.

---

## The problem

People say wishes, not specs. Wishes have three traits:

| Trait of a wish | Consequence |
| --- | --- |
| No boundaries | "Oh and add an AI assistant" — when is it done? |
| No definition of success | "Make search faster" — how fast is fast? |
| No cost named | "Auto-sync to the wiki" — who grants access? who maintains it? |

This plugin turns DSH from a *wish receiver* into a **translator**: translate first, then write a single line of code.

The translator deliberately does two things *not*:

- **It does not decide for you.** Clarification is multiple choice only; the user fills in the answer.
- **It does not promise beyond the spec.** The human-readable spec is *rendered from* the machine spec, so one extra feature cannot sneak in.

---

## Five hard constraints

The tools enforce these one by one. Bypassing them only postpones rework until acceptance time.

| # | Constraint | Why |
| --- | --- | --- |
| **C1** | Clarification must be **multiple choice**, ≥2 options per question | Open questions get "whatever you think", then you guess the wrong direction for three days |
| **C2** | Every "can't do" needs a **reason category + a concrete reason** | "Can't do it" is not a conclusion. "The payment provider doesn't support foreign cards (missing dependency)" is |
| **C3** | Downgrade must reach an **executable minimum** (minimal tier needs scope_in / scope_out / covers / first_step) | "Just do a simplified version" is not a plan. It needs boundaries or it grows forever |
| **C4** | Failure fallback must **land on a next step**: one plain sentence + one immediately executable action | "It failed, try again" is not a next step |
| **C5** | **Never promise deliverables outside the Spec** | The spec is the contract; the human-readable version is rendered from the machine one, so extra promises don't count |

---

## Two tools

### `vibe_analyze` — translate and finalize

Validates and finalizes a translation draft. Input: `user_input` (the raw wish) + `draft`.

```jsonc
{
  "intent":     { "goal": "...", "audience": "...", "form": "web-app|mobile-app|cli|..." },
  "questions":  [ { "id": "q1", "question": "...", "options": [ { "id": "a", "label": "...", "hint": "..." } ], "recommended": "a", "why": "..." } ],
  "feasibility":{ "verdict": "feasible|feasible_with_tradeoffs|not_feasible_as_stated",
                  "can": ["..."],
                  "cannot": [ { "item": "...", "reason_category": "技术不可行|规模超限|成本不可承受|时间不足|依赖缺失|合规风险|资源不足|目标冲突", "reason": "...", "salvage": "..." } ],
                  "needs": ["..."] },
  "downgrade":  { "minimal": {...}, "mvp": {...}, "full": {...} },
  "spec_machine": { "goal": "...", "audience": "...", "form": "...", "features": [...], "constraints": [...], "boundaries": [...], "defaults_applied": [...], "non_goals": [...] }
}
```

Output: `ok` / `violations` (itemized violation list) / `spec_human` / `spec_machine` / `questions` / `feasibility` / `downgrade`.

**Three downgrade tiers** are steps, from "runnable" to "wanted":

- `minimal` — **you can start today**; smallest scope, clearest boundary, most concrete first step;
- `mvp` — **someone else can try it**; covers the real happy path;
- `full` — **the original wish**; usually the part tier one never finishes.

Each tier requires `deliverable` / `scope_in` / `scope_out` / `covers` / `first_step` / `effort`, optionally `requires` / `tradeoffs`.

**`spec_machine` is a closed field set** (extra fields are rejected):

- `features[].acceptance` must be testable — "100 results in <200ms" is acceptance; "search is fast" is not;
- `features[].priority`: `must` / `should` / `could`;
- `boundaries[]` — at least one (inputs outside the happy path must still have defined behavior);
- `defaults_applied[]` — the decisions you made on the user's behalf (honesty, and the user's hook to reverse them);
- every `must` feature must appear in `downgrade.minimal.covers` (cross-consistency check).

### `vibe_diagnose` — failure fallback

Compares execution results against the machine spec and returns `warning` / `blocking` + one plain sentence + one immediately executable next step.

```jsonc
{ "attempts": 1,
  "features": [ { "name": "feature name", "status": "passed|failed|unknown", "note": "why" } ],
  "errors": ["concrete error"] }
```

Rules:

- a `must` feature that failed **or cannot be verified** (a missing acceptance record *is* unverified) → `blocking`;
- `should` / `could` failures → `warning`;
- once the retry budget (default 3) is spent, `next_step` switches to "downgrade or shrink scope and re-plan" — **no more brute forcing**;
- when `blocking`, fix only the item `next_step` names; don't rewrite everything.

---

## How it feels to use

Just state the wish — the plugin takes over:

> "I want a tool that automatically organizes meeting notes and syncs them to the team knowledge base."

DSH will:

1. ask **multiple-choice questions** (where does the knowledge base live / what do I deliver today / how error-proof must this be), each with a recommendation and its cost;
2. give a **three-column feasibility verdict**: can do / can't do (with reason category and a salvage plan) / prerequisites before starting;
3. give **three tiers**: the minimal version you can start today, an MVP someone can test, the full wish — each with a first step;
4. emit a **human-readable spec + a machine-readable spec**;
5. after you build, verify against it, and on failure hand back a **concrete next step**.

You can also invoke the skill directly: `vibe-translator`.

---

## Install

```bash
# from GitHub
dsh plugin --profile web add github:YingZheng213/YingZheng-SuperAgent-Hub#path:plugins/dsh-vibe-translator

# or from a local path
dsh plugin --profile web add D:/path/to/YingZheng-SuperAgent-Hub/plugins/dsh-vibe-translator

# or from a Release tarball (bundled automatically when a v* tag is pushed)
dsh plugin --profile web add https://github.com/YingZheng213/YingZheng-SuperAgent-Hub/releases/latest/download/dsh-vibe-translator-0.1.0.tgz
```

> Reload the profile afterwards. The bundle patch (`cordis.patch.yml`) inserts the host row into the profile roster automatically — do **not** add the same row to the profile patch by hand (duplicate ids crash the loader).

> When calling the `dsh` CLI, remember to set the `DSH_HOME` environment variable, otherwise plugins install into the default `~/.dsh` instead of the profile directory you actually use.

---

## Run it locally (without installing)

```bash
cd plugins/dsh-vibe-translator
node index.js --demo     # full walkthrough: reject → finalize → acceptance fallback
npm test                 # 22 contract tests
```

The demo prints, in order:

1. a vague wish;
2. a non-compliant draft rejected item by item (`[Q_NOT_CHOICE]` / `[C_NO_CATEGORY]` / `[D_NO_BOUNDARY]` / `[D_NO_COVERS]`);
3. the full translation of a compliant draft (human-readable + machine-readable JSON);
4. a `must` feature stuck → `blocking` + a concrete next step;
5. retry budget exhausted → stop brute forcing, downgrade instead.

---

## Example drafts (`examples/`)

Four JSON files ship with the plugin — they are documentation *and* regression-test inputs, ready to feed straight into the tools:

| File | Purpose | Expected result |
| --- | --- | --- |
| `examples/bad-draft.json` | non-compliant draft | `vibe_analyze` rejects it, hitting `Q_NOT_CHOICE` / `C_NO_CATEGORY` / `D_NO_BOUNDARY` / `D_NO_COVERS` |
| `examples/good-draft.json` | compliant draft | `vibe_analyze` passes, emits a human-readable + machine-readable spec |
| `examples/diagnose-blocked.json` | execution: a `must` feature failed | `vibe_diagnose` returns `blocking` with an executable next step |
| `examples/diagnose-exhausted.json` | execution: retry budget exhausted | `vibe_diagnose` returns `blocking` and demands a downgrade |

```bash
# These are exactly the tool inputs; run the core library directly to verify
node --input-type=module -e '
  const fs = await import("node:fs");
  const ex = JSON.parse(fs.readFileSync("examples/good-draft.json", "utf8"));
  const { analyze } = await import("./lib/core.js");
  const r = analyze(ex.user_input, ex.draft);
  console.log(r.ok ? r.result.spec_human : r.violations);'
```

---

## Layout

```
dsh-vibe-translator/
├── index.js                     # plugin entry (tool registration + skill registration)
├── demo.js                      # standalone demo
├── lib/
│   ├── schema.js                # contract layer: field sets, enums, validators
│   ├── core.js                  # core: analyze / diagnose / rendering
│   └── tools.js                 # DSH tool layer: vibe_analyze / vibe_diagnose
├── skills/vibe-translator/
│   └── SKILL.md                 # methodology (read by the model)
├── tests/contract.test.js       # contract tests (22)
├── examples/                    # example drafts (feed straight into the tools)
├── assets/icon.svg
├── cordis.patch.yml
├── CHANGELOG.md
└── package.json
```

**Two layers**: the skill (`SKILL.md`) carries the *methodology* — how to extract intent, how to write multiple-choice questions, how to slice downgrade tiers. The tool layer (`lib/`) carries the *mechanical constraints* — structure validation, blocking a "can't do" without a reason, rendering the human-readable spec from the machine one. Methodology can iterate; constraints are hard.

---

## 中文版

[README.md](./README.md)

## License

MIT
