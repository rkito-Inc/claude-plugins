---
name: rkito
description: Your rkito session. /rkito status, ls, resume, end, skills, login, logout.
argument-hint: "<verb> [arguments]  (status, ls, resume, end, skills, login, logout)"
disable-model-invocation: true
allowed-tools: mcp__plugin_rkito_rkito__session_get, mcp__plugin_rkito_rkito__session_list, mcp__plugin_rkito_rkito__skill_get
---

The person typed `/rkito $ARGUMENTS`. Run that rkito command: read the first word as the verb and the rest as its arguments, then make the rkito tool call the table gives.

Never ask for a session handle, a repository or a commit, and never pass `session`, `repo`, `commit` or `workspace` yourself: rkito opens the session on the first call, and the rkito plugin adds the session and where you work (repository, commit, branch, installed skills) to every rkito call. The one handle the person gives is the session to resume.

| Verb | Tool | Arguments |
| --- | --- | --- |
| `status` | `session_get` | none |
| `ls` | `session_list` | none |
| `resume <session>` | `session_resume` | `resume`: the session's handle |
| `end [done \| handed_over \| abandoned] [<summary>]` | `session_end` | `outcome`: the word given, else `done`; `summary`: the text given, else a short summary of the work in this session |
| `login` | none | none: Claude Code keeps the sign-in |
| `logout` | none | none: Claude Code keeps the sign-in |
| `skills [<SKL-n> \| request <source> [<why>]]` | `skill_get`, `skill_request` | A code: `skill_get` with `skill`. `request`: `skill_request` with `source` and `why`. None: the skills rkito offered this session (the skill offers notice on its first answer); no tool lists them |

How to answer:

- **No verb, `help` or a verb not in the table:** list the verbs above with one line each, and call nothing.
- **`status`:** first who and where, one line each, each with its human-readable name, its id and its link (a Markdown link) where the answer has them, never guessing one: the organisation (`org.name`, `org.code`, `org.uid`, `org.url`; with no name yet, the id and that its name shows once rkito has it), the server (`server.url`), the agent it is signed in as (`agent.name`, its agent id `agent.agentUid` and its sign-in id `agent.uid`, `links.agent`; the person's own sign-in when `agent` is null; never guess a name), the session, its session id `session.uid` and mode (`links.session`); ids in full, each labelled, its change intention and branch (`links.chi`). Then unsaved drafts, the default authority, and what people left waiting. With no change intention, suggest `/chi ls` and `/chi go <name>`.
- **`login`, `logout`:** Claude Code holds the sign-in to rkito; no command or tool can start or clear it for you. Call nothing and give the steps. `login`: run `/mcp`, choose `plugin:rkito:rkito` and select **Authenticate**; the browser opens rkito's sign-in; then `/rkito status` shows who you are. `logout`: run `/mcp`, choose `plugin:rkito:rkito` and select **Clear authentication**; the next rkito call asks you to sign in again. Ending the session is `/rkito end`, which does not sign you out.
- **`ls`:** a short table: handle, client, state, last seen, change intention.
- **`resume`:** the session it moved to and its change intention. Later calls work in it.
- **`end`:** the change intention stays; say so.
- **`skills request`:** the answer is not immediate: the change intention for the import arrives as a notice.
- **A refusal:** give rkito's reason and its way out, in a line each.

If the rkito tools are missing or need sign-in, tell the person to run `/mcp`, choose `plugin:rkito:rkito` and select **Authenticate**.
