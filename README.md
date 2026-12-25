# codex-agents-javascript

Subagents and skills for [OpenAI Codex](https://developers.openai.com/codex), built for solo JavaScript / TypeScript development. Seven subagents split the work into roles (implementation, tests, review, documentation), so you can act as the orchestrator and only make the decisions.

This is the Codex port of [claude-agents-javascript](https://github.com/psycloneEffect/claude-agents-javascript), which targets Claude Code. This README covers installation. The design rationale and the day-to-day workflow are in [SETUP.md](./SETUP.md).

> **Language note:** The agent instructions, skills, `AGENTS.md.template` and SETUP.md are written in Japanese. Codex follows them whatever language you use in your prompts.

---

## Requirements

| Item | Details |
| --- | --- |
| Codex | CLI, IDE extension or desktop app, in a version that supports custom subagents and skills |
| Authentication | A ChatGPT account or an OpenAI API key |
| Node.js | 22 or later (used by the skills' helper scripts; no packages to install) |
| Target project | JavaScript or TypeScript. The review skills work best in a `git` repository |

Each subagent runs its own model calls and tools, so running several in parallel uses noticeably more tokens.

---

## Installation

### 1. Copy the definitions

Copy the agents, skills and command rules into your project.

```bash
cd /path/to/your-project
mkdir -p .codex/agents .codex/rules .agents/skills
cp /path/to/codex-agents-javascript/.codex/agents/*.toml .codex/agents/
cp -r /path/to/codex-agents-javascript/.agents/skills/. .agents/skills/
cp -n /path/to/codex-agents-javascript/.codex/rules/default.rules .codex/rules/default.rules
```

`skills/_shared/` holds code that every helper script uses. If you copy only some skills, copy `_shared/` with them.

If you already have `.codex/rules/default.rules`, it is not overwritten. Add the `prefix_rule` entries to it by hand.

<details>
<summary>Installing for all projects (in your personal <code>~/.codex</code> and <code>~/.agents</code>)</summary>

The skills call their scripts with paths relative to the project root (`node .agents/skills/...`), so rewrite the paths after copying.

```bash
mkdir -p ~/.codex/agents ~/.agents/skills
cp /path/to/codex-agents-javascript/.codex/agents/*.toml ~/.codex/agents/
cp -r /path/to/codex-agents-javascript/.agents/skills/. ~/.agents/skills/
perl -pi -e 's#node \.agents/skills/#node ~/.agents/skills/#g' ~/.agents/skills/*/SKILL.md
```

</details>

### 2. Add AGENTS.md

Put it at the project root. **Codex loads this file in the main session and in every subagent, so keep shared conventions here.** If you already have an `AGENTS.md`, copy over only the sections you need.

```bash
cp -n /path/to/codex-agents-javascript/AGENTS.md.template ./AGENTS.md
```

Then edit it to match your project (see [Adapting to your project](#adapting-to-your-project)).

### 3. Trust the project and restart Codex

Codex loads the project's `.codex/` layer (config, rules and hooks) only for trusted projects. Trust the project when Codex asks on first launch. If skills or agents don't show up, restart Codex.

### 4. Check the setup

Make sure the helper scripts run:

```bash
node .agents/skills/dev-skills/scripts/skill-registry.mjs audit
```

Then start Codex in the project and type `$` in the input box. If skills such as `code-review` appear in the suggestions, they have been picked up. To check the agents, call one by name:

```text
Use the test-runner agent to run the tests and tell me the result.
```

---

## Adapting to your project

Align the following with your project. Otherwise the agents will try to run commands that don't exist.

### 1. `scripts` in `package.json`

The agents run tools through npm scripts, not `npx`. Add any that are missing. The example below assumes **ESLint + Prettier + tsc + Vitest**; you still need to install and configure those tools.

```json
{
  "scripts": {
    "lint": "eslint .",
    "format": "prettier --write .",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:coverage": "vitest run --coverage"
  }
}
```

| Assumed | Replace with, if you use something else |
| --- | --- |
| ESLint + Prettier | Biome (`biome check .` / `biome format --write .`) |
| Vitest | Jest (`jest`), `node --test` |
| `tsc --noEmit` | `vue-tsc --noEmit`, `astro check`, etc. |

As long as the script names stay the same, you can swap the tools behind them without touching the agents.

Add `.agents/` to ESLint's `ignores` and to `.prettierignore`, so the helper scripts are not linted or reformatted as part of your project.

### 2. `AGENTS.md`

Set the minimum Node.js version, module format, JavaScript or TypeScript, and directory layout to match your project.

### 3. Package managers other than npm

For pnpm, yarn or bun, update the commands in `AGENTS.md` and the `npm` rules in `.codex/rules/default.rules`. The agents pick commands from your lockfile, but the rules don't change on their own.

### Optional tuning

- **`.agents/skills/code-review/checklist.md`**: add your own conventions to §4 and §5. This has the biggest effect on review quality.
- **`.agents/skills/deploy-checklist/incidents.md`**: record past incidents, and they become pre-deploy checks (format described in that skill's `SKILL.md`).
- **`model_reasoning_effort` in each agent**: lower it to save cost (see the next section).

---

## Bundled permission rules

In Codex, the sandbox (`sandbox_mode`) controls file writes and network access, and `.codex/rules/default.rules` controls commands that run outside the sandbox.

| Decision | Commands |
| --- | --- |
| Ask every time (`prompt`) | Adding, removing or updating packages; `npx` |
| Never (`forbidden`) | `npm publish`, global installs |

The setup assumes the `workspace-write` sandbox with the `on-request` approval policy. Set them in your user config (`~/.codex/config.toml`) or with command-line options.

**Differences from the Claude Code version:**

- No rule blocks reading `.env` files. Codex can deny reads per path (a `"deny"` entry under `filesystem` in a permission profile), but that lives in your user config. Add it yourself if you need it; see the [configuration reference](https://developers.openai.com/codex/config-reference). The bundled `AGENTS.md` also lists `.env` handling under its prohibitions.
- Rules are an experimental Codex feature. If their format changes, follow the official documentation.

The `env-check` skill does read `.env` files, but its script prints only key names, never values.

---

## Models and cost

| Agent | Reasoning effort | Why |
| --- | --- | --- |
| `debugger` / `reviewer` | high | Judgment quality decides the outcome |
| `implementer` / `test-author` / `librarian` | medium | The steps are well defined |
| `documenter` | low | It transcribes facts from the code |
| `test-runner` | default | It only summarizes output |

No model is set, so the agents use the same model as your main session. To change it for one agent, add `model = "..."` to its TOML file. To change it for all subagents, set it in `config.toml`:

```toml
[agents]
default_subagent_model = "<model name>"
default_subagent_reasoning_effort = "medium"
```

---

## Usage

### Agents

**Codex uses subagents only when you ask for them.** Name the agent you want; that is how you stay the orchestrator.

```text
Use the implementer agent to implement the plan I approved.
Use the reviewer agent to review these changes.
```

Independent work can run in parallel:

```text
Investigate the auth, database and API modules in parallel, one subagent each.
```

In the CLI, `/subagents` switches between running subagent threads. The full cycle is described under "1サイクルの回し方" (one development cycle) in [SETUP.md](./SETUP.md).

### Skills

Call a skill directly with `$skill-name`, or pick one from `/skills` in the CLI. If you're not sure which to use, ask `$dev-skills`: it picks the right skill or runs several in sequence.

```text
$code-review src/cart.js
$dev-skills run the full pre-PR check
```

| Category | Skills |
| --- | --- |
| Review | `code-review` `security-check` `perf-review` `naming-review` |
| Testing | `test-gen` `edge-case-finder` `e2e-scenario` |
| Documentation | `doc-gen` `readme-update` `changelog-writer` `api-doc` |
| Refactoring | `refactor` `type-strengthen` `sql-optimize` |
| Deployment and operations | `deploy-checklist` `rollback-guide` `env-check` |
| Project management | `commit-msg` `pr-description` `task-breakdown` |
| Hub | `dev-skills` |

The helper scripts also work on their own. Run any of them with `--help` for usage.

```bash
node .agents/skills/code-review/scripts/review.mjs src
```

The scripts use a lightweight, dependency-free scanner, not a full parser. Expect false positives and misses; Codex makes the final call after reading the code.

---

## Using it alongside Claude Code

Keep `AGENTS.md` as the single source of truth and have Claude Code's `CLAUDE.md` import it, so one edit applies to both:

```markdown
<!-- CLAUDE.md -->
@AGENTS.md
```

Don't let both tools edit the same working tree at the same time, or their changes will collide. Give each its own git worktree, or split them by role (for example, one implements and the other reviews).

---

## Troubleshooting

**Skills don't appear when typing `$`**
Check that each skill is at `.agents/skills/<skill-name>/SKILL.md` and that its front matter has `name` and `description`. Then restart Codex.

**An agent is never used**
Codex uses subagents only when asked by name. Include the agent's name (for example `reviewer`) in your request. The name comes from the `name` field in the TOML file, not from the file name.

**Settings or rules in `.codex/` have no effect**
The project isn't trusted. Codex skips the project's `.codex/` layer for untrusted projects.

**A skill fails with `Cannot find module`**
If the message is `Cannot find module '.../_shared/cli.mjs'`, `skills/_shared/` wasn't copied. If the script itself is missing, Codex was started outside the project root, or you installed into `~/.agents` without rewriting the paths.

**The test run never finishes**
`scripts.test` runs in watch mode. Use `vitest run` for Vitest, or drop `--watch` for Jest.

**A subagent edited files it was told not to touch**
Instructions such as "don't touch the tests" or "don't change files" are promises made in the prompt, not guarantees. Codex custom agents can't override the parent session's sandbox settings. To enforce limits, see "制約を機械的に強制したい場合" (enforcing constraints) in [SETUP.md](./SETUP.md).

**The end of AGENTS.md is ignored**
By default, Codex reads at most 32 KiB of it. Shorten the file or raise `project_doc_max_bytes` in `config.toml`.

**A subagent doesn't know the context**
Subagents start with a clean context. Spell out what they need in your request, or put lasting context in `AGENTS.md`.

---

## Building up project knowledge

`reviewer` and `librarian` append what they learn to `docs/agent-notes/<agent-name>.md` and read it back at the start of their next task. Commit the folder to carry the notes across machines.

```bash
git add docs/agent-notes
```

Asking them explicitly at the end of a piece of work helps the notes build up faster:

```text
Use the reviewer agent to record the project-specific patterns it found in its notes.
```

---

## Uninstalling

For a project install. Agents and skills you added yourself are left in place.

```bash
rm .codex/agents/{librarian,implementer,test-author,test-runner,debugger,reviewer,documenter}.toml
rm -r .agents/skills/{_shared,dev-skills,code-review,security-check,perf-review,naming-review,test-gen,edge-case-finder,e2e-scenario,doc-gen,readme-update,changelog-writer,api-doc,refactor,type-strengthen,sql-optimize,deploy-checklist,rollback-guide,env-check,commit-msg,pr-description,task-breakdown}
```

This also deletes anything you added to `checklist.md` or `incidents.md`. Remove `.codex/rules/default.rules`, `AGENTS.md` and `docs/agent-notes/` separately if you no longer need them.

---

## Repository layout

```text
codex-agents-javascript/
├── README.md              This file (installation)
├── SETUP.md               Design rationale and workflow (Japanese)
├── AGENTS.md.template     Template for project conventions
├── package.json           Tests for this repository only (don't copy)
├── test/                  Tests for the helper scripts (don't copy)
├── .codex/
│   ├── rules/
│   │   └── default.rules  Template for command rules
│   └── agents/
│       ├── librarian.toml     Library selection and API research (writes no code)
│       ├── implementer.toml   Implementation (doesn't touch tests)
│       ├── test-author.toml   Writes tests (doesn't touch implementation)
│       ├── test-runner.toml   Runs tests and summarizes results (doesn't change files)
│       ├── debugger.toml      Root-cause analysis and minimal fixes
│       ├── reviewer.toml      Code review (doesn't change files)
│       └── documenter.toml    JSDoc / README / CHANGELOG
└── .agents/
    └── skills/
        ├── _shared/           Shared code for the helper scripts
        └── <skill-name>/      SKILL.md and scripts/ (21 skills)
```

## Changing these definitions

```bash
npm test               # tests for the helper scripts
npm run audit:skills   # checks versions, references and descriptions
```
