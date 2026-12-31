---
name: chi
description: rkito change intentions, like git branches of the design. /chi ls, new, go, show, commit, stash, stash pop, log, refine, explore, check, submit, drop.
argument-hint: "<verb> [arguments]  (ls, new, go, show, commit, stash, stash pop, log, refine, explore, check, submit, drop)"
disable-model-invocation: true
allowed-tools: mcp__plugin_rkito_rkito__chi_ls, mcp__plugin_rkito_rkito__chi_get, mcp__plugin_rkito_rkito__chi_log, mcp__plugin_rkito_rkito__explore_get, mcp__plugin_rkito_rkito__session_get, Bash(git branch --show-current), Bash(git diff:*)
---

The person typed `/chi $ARGUMENTS`. Run that rkito command: read the first word (two for `stash pop`) as the verb and the rest as its arguments, then make the rkito tool call the table gives. A change intention behaves like a git branch of the design; its name is the git branch to work on.

Never ask for a session handle, a repository or a commit, and never pass `session`, `repo`, `commit` or `workspace` yourself: rkito opens the session on the first call, and the rkito plugin adds the session and where you work (repository, commit, branch, installed skills) to every rkito call.

| Verb | Tool | Arguments |
| --- | --- | --- |
| `ls [--all] [--status <status>]` | `chi_ls` | `all: true` with `--all` (the whole organisation's; by default yours), `status` with `--status` (`exploring`, `in_review`, `approved`, `in_build`, `needs_decision`, `realised`, `withdrawn`) |
| `new <name>` | `chi_new` | `name`; with `--new`, `new: true` (a name that exists takes the next free suffix) |
| `go [<name>]` | `chi_go` | `chi`: the name or uid given, else the current git branch (`git branch --show-current`) |
| `show` | `chi_get` | none |
| `commit -m <text>` | `chi_commit` | `message`: the text after `-m`, without its quotes |
| `stash` | `chi_stash` | none |
| `stash pop` | `chi_stash_pop` | none |
| `log` | `chi_log` | none |
| `refine [<text>]` | `intent_refine` | `text` when given; else answer rkito's open questions as `answers` (`question`, `answer`), asking the person the ones only they can answer |
| `explore [<question> \| choose <option> [<why>]]` | `explore_get`, `explore_submit`, `explore_choose` | none: `explore_get` (the latest exploration and rkito's facts). A question: work out two or three options as the design-with-rkito skill says and send them with `explore_submit` (`title`, `question`, `options`, `pick`), then stop for the person's choice. `choose`: `explore_choose` with `exploration` (the latest one's uid), `option` and `why` |
| `check [<path> ...]` | `chi_check`, `work_check` | none: `chi_check` (would the design as a whole pass). Paths: `work_check` with `paths` and `diff` from `git diff -- <paths>` |
| `submit [<summary>]` | `chi_submit` | `summary`: the text given, else a short summary for the reviewers from `chi_get` |
| `drop [<reason>]` | `chi_discard` | `reason` when given |

How to answer:

- **No verb, `help` or a verb not in the table:** list the verbs above with one line each, and call nothing.
- **`ls`:** a short table: name (its branch), code, title, status, and whether you have an open session on it. Say if the answer leaves some out.
- **`go`:** on `main` or `master` with no name, call `chi_ls` and ask which one to move to instead. `chi_go` refuses while the change intention has unsaved drafts: say so, and offer `/chi commit -m <text>` or `/chi stash`. If no change intention has that name (`chi_not_found`), offer `/chi new <name>`; do not create it unasked. Report the session, the change intention and its branch; if the branch differs from the current git branch, say so, and switch the code with git only when the person asks.
- **`commit`, `stash`, `stash pop`:** these cover rkito's own work on the change intention (intent, actions and check versions). Code stays in git: commit or stash it with git only when the person asks.
- **`drop`:** name the change intention (from `chi_get`) in your answer. rkito allows it only while it is being explored, has never been sent to review, and only for the person who created it.
- **A refusal:** give rkito's reason and its way out, in a line each. Do not work around it.

If the rkito tools are missing or need sign-in, tell the person to run `/mcp`, choose `plugin:rkito:rkito` and select **Authenticate**.
