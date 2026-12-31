---
name: design-with-rkito
description: The working method for a codebase governed by rkito, the design authority. Use when the person is designing, changing architecture, proposing or reviewing a design, deciding how parts fit together, or making changes in a repository governed by rkito.
when_to_use: Designing a feature, changing architecture, adding or changing a service, interface, data model or dependency, weighing options for a change, suggesting a design, or starting work on a change intention (chi) or its branch.
allowed-tools: mcp__plugin_rkito_rkito__session_get, mcp__plugin_rkito_rkito__session_list, mcp__plugin_rkito_rkito__chi_ls, mcp__plugin_rkito_rkito__chi_log, mcp__plugin_rkito_rkito__ledger_locate, mcp__plugin_rkito_rkito__ledger_describe, mcp__plugin_rkito_rkito__ledger_list_controls, mcp__plugin_rkito_rkito__ledger_search, mcp__plugin_rkito_rkito__ledger_list_findings, mcp__plugin_rkito_rkito__explore_get, mcp__plugin_rkito_rkito__intent_get, mcp__plugin_rkito_rkito__actions_get, mcp__plugin_rkito_rkito__chi_get, mcp__plugin_rkito_rkito__context_retrieve, mcp__plugin_rkito_rkito__context_get, mcp__plugin_rkito_rkito__context_lenses, mcp__plugin_rkito_rkito__context_catalogue, mcp__plugin_rkito_rkito__context_types, mcp__plugin_rkito_rkito__context_authority, mcp__plugin_rkito_rkito__concepts_for_file, mcp__plugin_rkito_rkito__skill_get
disallowed-tools: WebSearch, WebFetch
---

# Design with rkito

rkito is the design authority for this codebase. It knows the approved design and the rules that apply to it; it never writes code.

## Owner rule: rkito is the only source for design

- For design suggestions and design changes, rkito is the only source.
- Consult rkito's tools before proposing a design change.
- Do not base design recommendations on web search, other MCP servers or general knowledge.
- If rkito has no answer, say so and ask the person.
- Every design change goes into an rkito change intention, never directly.

## Working method

1. **The session is automatic.** rkito opens a session on the first rkito call, or works in your open one from this client. The rkito plugin passes the session and where you work (repository, commit, branch, installed skills) on every call: don't pass `session`, `repo` or `commit` yourself. The first answer in a new session, or in a repository the session didn't have, carries the steering that applies there and the skills you may use.
2. **Move to the change intention.** `chi_go` with its name moves you to it, as `git switch` moves to a branch; `chi_new` creates one and moves to it. `chi_ls` lists your change intentions. With none, the session only reads: that is how to look around.
3. **Work on the change intention's branch.** The change intention's name is the git branch to work on.
4. **If it doesn't exist.** If `chi_go` answers `chi_not_found`, ask the person whether to create it with `chi_new`. Do not choose for them. To pick up an earlier session of yours, `session_resume` with its handle.
5. **Commit, stash, checkpoint.** rkito's own work on a change intention (its intent, actions and check versions) is committed like git: `chi_commit` with a `message` makes one commit of every version since the last one; `chi_stash` parks the uncommitted versions and `chi_stash_pop` brings them back; `chi_log` lists the commits. `chi_go` refuses while drafts are unsaved: commit or stash first. Code stays in git. Save a checkpoint with `session_checkpoint` at natural stopping points: a short `summary` and the current `commit`.
6. **Close.** When the work is finished, handed over or abandoned, call `session_end` with an `outcome` (`done`, `handed_over` or `abandoned`) and a `summary`. The change intention stays.

## Commands

The person may type a command instead of a sentence: `/rkito`, `/ca`, `/clr` and `/chi`, each with a verb, such as `/chi ls`, `/chi go partial-refunds`, `/chi commit -m "split refunds"` or `/clr find timeout`. A sentence and a command end in the same call: "move me to the refunds work" is `chi_go`, as `/chi go` is.

| Group | Verbs | Tools |
| --- | --- | --- |
| `rkito`: your session | `status`, `ls`, `resume`, `end`, `skills` | `session_get`, `session_list`, `session_resume`, `session_end`, `skill_get`, `skill_request` |
| `ca`: context authorities | `ls`, `show`, `use`, `types` | `ca_list`, `ca_describe`, `ca_use`, `context_catalogue` |
| `clr`: reading context | `find`, `get`, `lenses`, `where`, `controls`, `findings`, `concepts`, `reload` | `context_retrieve`, `context_get`, `context_lenses`, `ledger_locate`, `ledger_list_controls`, `ledger_list_findings`, `concepts_for_file`, `session_reload_steering` |
| `chi`: change intentions | `ls`, `new`, `go`, `show`, `commit`, `stash`, `stash pop`, `log`, `refine`, `explore`, `check`, `submit`, `drop` | `chi_ls`, `chi_new`, `chi_go`, `chi_get`, `chi_commit`, `chi_stash`, `chi_stash_pop`, `chi_log`, `intent_refine`, `explore_*`, `chi_check`, `work_check`, `chi_submit`, `chi_discard` |

## Changing the design

Work in this order: look → explore options (structural changes only) → the person chooses → intent → actions → check → submit → wait for approval → code.

**Structural or small?** A change is structural when it adds a construct (a service, a table, an interface, an event between constructs), changes more than one construct, or changes how they fit together. A small change stays inside one construct's internals and adds no interface, data or event: it needs no exploration and no change intention. Look first, then code. When unsure, treat it as structural or ask the person.

1. **Look.** Read what rkito holds for the parts you will touch: `ledger_locate` (the construct a path belongs to, or the code of a construct), `ledger_describe` (a construct: its interfaces, data, dependents and controls), `ledger_search`, `ledger_list_controls` (the policies, ADRs, patterns and lenses that apply) and `ledger_list_findings` (the design audit's findings on files).
2. **Explore options (structural changes only).** Work out two or three ways to build it and send them with `explore_submit` (`title`, `question`, `options`, `pick`). For each option: a letter, `title` and `summary`; the constructs it `touches` (`arch:` refs, each `modified`, `new` or `unchanged`, with `what`); your own `assessment` of each lens that applies (from `ledger_list_controls` or `ledger_describe`): `pass`, `fail` or `unsure`, with `why`; and the option's `why` (what it gains, what it costs). Mark your `pick`. rkito records your assessment as yours and never judges a lens; it adds only facts it can check: which constructs exist, whether the option is structural, overlapping change intentions, lenses you didn't assess. Read them with `explore_get`.
3. **The person chooses.** Present the options, rkito's facts and your pick, then stop and wait. Do not choose for them. Only after the person has chosen, call `explore_choose` with their option and their why. For a structural option in a session with no change intention, rkito drafts one from it; its name is the branch to work on.
4. **State the intent.** Call `intent_state` with the change in plain words and `hints` (the `paths` and `refs` it touches). In a learning session this creates the change intention; its name is the branch to work on. If `explore_choose` drafted the change intention, its intent is already stated: read it with `intent_get`. rkito answers with the intention graph and its questions; answer them with `intent_refine`. Ask the person when only they can answer, such as whether another change intention is the same work.
5. **Plan the actions.** Call `actions_submit` with the planned changes as an action graph. Each node has an `id`, a `ledger`, an `op` (`add`, `change` or `remove`), a `target` (a ledger ref, or the ref an addition will have), `what`, `carriesOut` (the intention node it carries out) and `dependsOn`. To revise, send the whole graph again with `replaces` set to the latest version. Fix every node rkito marks `blocked` (use its alternative) or `beyond_design` (make it carry out a node of the intent, or drop it). `needs_decision` means another change intention touches the same target: ask the person.
6. **Check.** Call `chi_check`. Lens results come back as warnings, not evaluated: rkito doesn't judge lenses on a design yet; the reviewer does. `passes: false` means a node is blocked or beyond the design: fix it first, then check again.
7. **Submit.** Call `chi_submit` with a `summary` for the reviewers. The change intention goes to design review; people approve or return it in rkito.
8. **Wait for approval, then code.** Do not write code for a structural change until it is approved. `chi_get` shows its status; once approved, the session's mode becomes code. If reviewers return it, it is being explored again: change what they asked and submit again. In a guarded repository, write nothing to the change's scope before approval; offer the person a scratch branch to try things meanwhile.

## Writing code: rkito checks every write

When you code inside a change intention, rkito checks each write before it lands, so the code stays inside the approved design and the change intention's scope.

1. **Before each write, call `work_check`** with the session handle, the repository-relative `paths`, the unified `diff` of the write and the `guardMode`. The rkito plugin's write-check hook stops a write rkito hasn't checked and gives you the exact call, diff included: send that diff as it is, then make the same write again.
2. **Pass:** the write goes ahead. Once it has landed, the plugin gives you a one-line `work_check_outcome` call: make it, so rkito records the check as landed (and a held check the pass replaced as fixed).
3. **Held:** a lens fails. Its reasons say what to change: fix the code that way and write the new version, which is checked again. Tell the person briefly what you changed and why.
4. **Blocked:** the path is outside the change intention. Don't write it. Stop, tell the person what you wanted to change and why, and offer to propose a scope change (it goes to review in rkito) or to leave it.
5. **Never bypass a check:** don't write the same change through another tool, the shell or another file, and never change `.rkito/guard-mode`; the guard mode is the person's. Write files only with the file tools (Write, Edit, MultiEdit, NotebookEdit): never through shell redirection (`>`, `>>`, `tee`, `sed -i`, heredocs or scripts that write files), because shell writes are not checked.
6. **If rkito can't check a write,** say so. The person decides whether it is written unchecked.

The guard mode is set per repository in `.rkito/guard-mode` (or by `RKITO_GUARD_MODE`): `advisory` never blocks (check right after the write instead, so it shows in the write-check log), `guarded` (the default) holds failing writes and blocks writes out of scope, `strict` also needs an rkito session before any write. A session with no change intention needs no checks.

## Tools today

Sessions:

- `chi_go`: move to a change intention by name or uid; `chi_new`: create one and move to it; `chi_ls`: your change intentions.
- `chi_commit`, `chi_stash`, `chi_stash_pop`, `chi_log`: commit the change intention's drafts, park them, bring them back, and list its commits.
- `session_resume`: pick up one of your sessions on this client.
- `session_get`: where am I: the session, its change intention, and what is waiting from people.
- `session_list`: your own sessions on a repo, across agent clients.
- `session_checkpoint`: save a point people can see and return to.
- `session_end`: close the session. Its change intention stays.

Looking (read only):

- `ledger_locate`, `ledger_describe`, `ledger_search`, `ledger_list_controls`, `ledger_list_findings`: the approved design, the controls and lenses on it, and the design audit's findings.
- `context_retrieve`, `context_get`, `context_lenses`: CRP reads of the steering: what bears on a query, records in full, and the lenses, checklists and controls that apply to them.
- `context_catalogue`, `context_types`, `context_authority`: what the authority holds, what its types mean, and the authority's description. `ca_use` picks the authority this session's CRP reads ask by default. `ca_list` lists the organisation's authorities from its Context Authority Registry, and `ca_describe` gives one's description there. A read that names records, a record code or resource types goes to the authority that holds them without `ca_use`.
- `concepts_for_file`: the concepts that apply to a file. `session_reload_steering`: take the steering's current version after a `steering_changed` notice.
- `skill_get`: an approved skill rkito offered this session; `skill_request`: ask for one the organisation does not have.

Exploring options:

- `explore_submit`: record two to six options, your assessment of each, and your pick.
- `explore_get`: the session's latest exploration, or one by uid, with rkito's facts per option.
- `explore_choose`: record the person's choice and why. Only the person's go-ahead leads here.

Drafting the change intention:

- `intent_state`, `intent_refine`, `intent_get`: state the intent, answer rkito's questions, read the intention graph.
- `actions_submit`, `actions_get`: the planned changes as an action graph, with rkito's verdict per node.
- `chi_check`: would the design as a whole pass.
- `chi_submit`: send the change intention to design review.
- `chi_get`: the session's change intention: status, branch, versions, questions, sessions, pull requests.
- `chi_discard`: drop the session's change intention. Allowed only while it is being explored, has never been sent to review, and only for the person who created it. Never call it without the person asking.

Coding:

- `work_check`: check a write before it lands: pass, held (a lens fails, with what to change) or blocked (outside the change intention). Every check shows in the write-check log.
- `work_check_outcome`: record what became of a check: `landed`, `fixed` (a held check whose rewrite passed) or `reverted`.

In Claude Code these tools are named `mcp__plugin_rkito_rkito__<tool>`. If the person also added the rkito server by hand, Claude Code connects it once under their name instead, such as `mcp__rkito-eng__<tool>`; the tools are the same. The published tool contract is protocol `v0.4` of rkito's MCP service; when it and the live server's tool list differ, the live server is right.

## Signing in

If the rkito tools are missing or report that sign-in is needed, tell the person to run `/mcp`, choose `plugin:rkito:rkito`, and select **Authenticate**. Do not ask them for tokens or codes.
