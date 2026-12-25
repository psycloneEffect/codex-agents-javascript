# Subagent setup for solo JavaScript / TypeScript development (Codex)

A set of definitions that lets you stay the orchestrator and delegate the actual work to seven subagents. Installation is covered in [README.md](./README.md); this document explains the design and how to work with it.

## The seven roles

| Agent | Role | May write to | Skills | Reasoning effort |
| --- | --- | --- | --- | --- |
| `librarian` | Library selection, API research, version compatibility | Its notes only | — | medium |
| `implementer` | Implementation | Everything except tests | `refactor` | medium |
| `test-author` | Writing tests | Test files only | `test-gen` `edge-case-finder` `e2e-scenario` | medium |
| `test-runner` | Running tests and summarizing failures | Nothing | — | default |
| `debugger` | Root-cause analysis and minimal fixes | Anything | — | high |
| `reviewer` | Review | Its notes only | `code-review` `security-check` `perf-review` `naming-review` | high |
| `documenter` | JSDoc / README / CHANGELOG | Documentation | `doc-gen` `readme-update` `changelog-writer` `api-doc` | low |

The settings are deliberate. **Roles where judgment decides the outcome (debugger, reviewer) get high effort, roles with well-defined steps (implementer, test-author) get medium, and the role that transcribes facts (documenter) gets low.** The main session is where you direct the work. To change models, see "Models and cost" in the README.

## Separating write access is the core of the design

What matters most here is not the division of roles itself but **who may write where**.

- `implementer` can't touch tests → no rewriting a test to make it pass
- `test-author` can't touch the implementation → no bending a test to fit the implementation
- `reviewer` and `test-runner` don't change files → findings and fixes don't get mixed up

Give everything to a single agent and these quietly blur. Splitting them means every decision that needs judgment comes back to you. That is what being the orchestrator means.

**All three are promises made in the agents' instructions (`developer_instructions`).** Codex custom agents can't override `sandbox_mode` and run in the same sandbox as the parent session. Unlike the Claude Code version, they can't be made read-only through tool restrictions.

### What counts as a test file

JavaScript projects often keep tests next to the implementation, so directories alone don't tell them apart. These definitions treat the following as test files:

- Anything under `tests/`, `test/`, `__tests__/` or `e2e/`
- `*.test.*` and `*.spec.*`

## One development cycle

```text
1. You: decide what to build (don't delegate this)
   ↓ if needed
2. Use the librarian agent to compare HTTP clients for this use case. Check whether the built-in fetch is enough.
   ↓ you choose what to adopt
3. Settle the approach in the main session
   ↓ you approve the plan
4. Use the implementer agent to implement the plan I approved.
   ↓
5. Use the test-author agent to write tests for the new feature.
   ↓
6. Use the test-runner agent to run the tests.
   ↓ if something fails
7. Use the debugger agent to fix this failure. → back to 6
   ↓ once everything passes
8. Use the reviewer agent to review these changes.
   ↓ you decide which findings to act on
9. Use the documenter agent to update the JSDoc and README.
   ↓
10. $commit-msg → you commit
```

New dependencies are decided in step 2, and you approve the `npm install`. `implementer` is told not to add dependencies on its own, and `.codex/rules/default.rules` asks for approval as well.

## Agents or skills

| | Agent | Skill |
| --- | --- | --- |
| What it is | A worker with its own context | Instructions plus helper scripts |
| Location | `.codex/agents/*.toml` | `.agents/skills/<name>/SKILL.md` |
| How to call it | "Use the reviewer agent to …" | `$code-review` |
| Good for | Long output, a narrower role, parallel work | Getting a fixed procedure done in the current conversation |

Codex agent definitions have no field for skills to load at startup. Instead, each agent's instructions end with a "Skills to use" section listing the SKILL.md files to read first.

Scripts catch what can be decided mechanically (empty `catch` blocks, `var`, database calls inside loops, and so on), and Codex makes the calls that need context. Script results are leads, not conclusions.

## Building up knowledge

There are three places that grow over time.

| Location | What goes there | Who writes it |
| --- | --- | --- |
| `docs/agent-notes/` | Review trends; libraries adopted or rejected, and why | `reviewer` and `librarian` |
| `.agents/skills/code-review/checklist.md` | Findings raised repeatedly, turned into conventions | You (Codex proposes) |
| `.agents/skills/deploy-checklist/incidents.md` | Past incidents and what to check | You (Codex proposes) |

The Claude Code version uses agent memory (`memory: project`). Codex has no equivalent, so plain files take its place.

## Enforcing constraints mechanically

Promises in instructions are not guarantees. To enforce a rule, use Codex hooks (`.codex/hooks.json`). A `PreToolUse` hook runs before shell commands and `apply_patch`, and returning `"deny"` as the `permissionDecision` stops the call.

Hooks apply to the whole project, though, not to individual agents. You can't build per-role limits such as "only implementer may not touch tests", so hooks are best for things every agent must avoid (such as writing to `.env`). See the [official hooks documentation](https://developers.openai.com/codex/hooks) for the format.

Start without hooks, and add them only once an agent has actually overstepped.

## Deliberately left out

- **planner**: deciding the approach is the part you should keep. A dedicated agent would delegate too much. Discuss the plan in the main session
- **explorer**: Codex ships a built-in `explorer` that searches the codebase. `librarian` focuses on external libraries to avoid overlapping with it
- **Framework-specific agents**: there are no separate agents for React, Next.js and so on. Write the differences in `AGENTS.md` and every agent picks them up
