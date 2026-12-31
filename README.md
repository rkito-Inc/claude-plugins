# rkito for Claude Code

rkito connects your coding agent to your organisation's design authority, so it works inside your approved design: it reads the rules and architecture that apply, proposes design changes for people to review, and reports the work it does.

This repository is rkito's plugin catalog. It holds one plugin, `rkito`.

Using Cursor? See [cursor/](cursor/README.md).

## Before you start

- A rkito account, in your organisation's workspace.
- A role that may connect a coding agent. Every role may unless an admin has changed it (rkito **Settings › Roles**).
- Claude Code, in the terminal or the VS Code extension, and [Node.js](https://nodejs.org) on your `PATH`.

## Install

Inside Claude Code:

```
/plugin marketplace add rkito-Inc/claude-plugins
/plugin install rkito@rkito
```

Then open a new Claude Code session. From a shell, the same is:

```
claude plugin marketplace add rkito-Inc/claude-plugins
claude plugin install rkito@rkito
```

If your company manages Claude Code for you, rkito may already be installed: go to sign-in.

## Sign in

1. Type `/mcp`, choose **plugin:rkito:rkito** and select **Authenticate**.
2. Your browser opens rkito. Sign in if asked.
3. On **Connect a coding agent**, choose the organisation and check what the agent will be able to do.
4. Choose which of your agents this is, or name a new one. Where your organisation approves new agents, a new one waits
   until an approver allows it.
5. Press the button that connects it. There are no keys or tokens to copy.

`/rkito status` shows which agent Claude Code is signed in as.

## Commands

Type the group and a verb. The group alone lists its verbs.

| Command | Verbs |
| --- | --- |
| `/rkito` your session | `status`, `ls`, `resume <session>`, `end`, `skills` |
| `/ca` context authorities | `ls`, `show [<authority>]`, `use <authority>`, `types` |
| `/clr` reading context | `find <text>`, `get <ref>`, `lenses <target>`, `where <file>`, `controls <target>`, `findings [<path>]`, `concepts <file>`, `reload` |
| `/chi` change intentions | `ls`, `new <name>`, `go [<name>]`, `show`, `commit -m <text>`, `stash`, `stash pop`, `log`, `refine`, `explore`, `check`, `submit`, `drop` |
| `/rkito:start [<name>]` | Move to the change intention for the current branch, or to the one named |
| `/rkito:status` | The session, where its change intention stands and what is waiting on people |

If another plugin has a command of the same name, use the full one, such as `/rkito:chi ls`. Saying it in words works too.

## How it works

A **change intention** is a reviewable set of design changes. Its name is the git branch you work on.

- **A small change**, inside one part of the design with no new interface, data or event, needs nothing more: the agent
  reads what rkito holds for that part and gets on with the code.
- **A structural change** goes through rkito first: the agent looks, works out two or three options, and you choose. It
  then drafts the change intention and sends it to review, and writes code for it only once people have approved it.
- **In plan mode**, each plan ends with a short rkito section: the change intention, the option you chose and the design
  changes it carries.
- **Write checks.** While you code inside a change intention, rkito checks each write before it lands. One that fails a
  lens is held until it is fixed; one outside the change intention is blocked.

Nothing the agent proposes is published until people in your organisation review it.

### How strict write checks are

Put one word in `.rkito/guard-mode` at the root of the repository, or set `RKITO_GUARD_MODE`, which wins over the file:

| Mode | A lens fails | Outside the change intention | rkito can't be reached |
| --- | --- | --- | --- |
| `advisory` | Written, with a warning | Written, with a warning | Written |
| `guarded` (the default) | Held until fixed | Blocked | You are asked whether to write it unchecked |
| `strict` | Held until fixed | Blocked | Not written; also no write without a rkito session |

Write checks cover Claude Code's file tools. Files written through the shell are not checked; the plugin tells the agent
never to write files that way.

## What the agent may do

| Scope | What it allows |
| --- | --- |
| `ledgers.read` | Read your organisation's design: steering, architecture and decision records |
| `design.propose` | Draft design changes inside a change intention, for people to review |
| `work.report` | Record what it worked on and changed |

An agent never gets more than you have, and never more than your organisation allows.

## For organisation admins

**Who may connect an agent** is set per role in rkito, in **Settings › Roles**. **Settings › MCP access** turns access on
or off for the whole organisation and says whether new agents need approval.

**For everyone who opens a repository**, add this to its `.claude/settings.json`:

```json
{
  "extraKnownMarketplaces": {
    "rkito": { "source": { "source": "github", "repo": "rkito-Inc/claude-plugins" } }
  },
  "enabledPlugins": { "rkito@rkito": true }
}
```

**For every developer machine**, use Claude Code's
[managed settings](https://code.claude.com/docs/en/managed-settings), which developers cannot override:

```json
{
  "extraKnownMarketplaces": {
    "rkito": {
      "source": { "source": "github", "repo": "rkito-Inc/claude-plugins" },
      "autoUpdate": true
    }
  },
  "enabledPlugins": { "rkito@rkito": true },
  "permissions": {
    "allow": ["mcp__plugin_rkito_rkito__work_check", "mcp__plugin_rkito_rkito__work_check_outcome"]
  }
}
```

The two allowed tools are the write checks, which would otherwise ask before each write.

**To refuse web search and web fetch**, set `RKITO_STRICT=1` in the environment. Without it, the plugin only reminds the
agent that design advice comes from rkito.

## If you have `a2d@rkito`

The plugin was named `a2d` before 0.9.0, and came from another catalog that was also named `rkito`.

1. Remove the plugin and its catalog: `/plugin uninstall a2d@rkito`, then `/plugin marketplace remove rkito`.
2. Install as above, open a new session and sign in again with `/mcp`.
3. In managed or repository settings, change `a2d@rkito` to `rkito@rkito`, the catalog's repository to
   `rkito-Inc/claude-plugins`, and `mcp__plugin_a2d_rkito__` to `mcp__plugin_rkito_rkito__`.

`/a2d:start` and `/a2d:status` are now `/rkito:start` and `/rkito:status`. The other commands are the same.

## Update

```
/plugin marketplace update rkito
/plugin update rkito@rkito
```

Then open a new session. The [releases](https://github.com/rkito-Inc/claude-plugins/releases) say what changed.

## Security

- Sign-in is OAuth 2.1 with PKCE. The plugin stores no secrets.
- Its hooks run on your machine, have no dependencies and make no network calls.
- Write checks send rkito the diff of each write made inside a change intention, through the agent's own rkito
  connection. On your machine the plugin keeps only hashes and rkito's verdicts and reasons, never the code.
- With each call to rkito the plugin sends the repository's name, commit and branch, and the names, versions and hashes
  of the skills installed for Claude Code.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| `plugin:rkito:rkito` is not in `/mcp` | Open a new session after installing. If you added a rkito server by hand, remove it (`claude mcp remove <name>`): Claude Code uses one entry per address. |
| "Needs authentication" | Expected before the first sign-in: `/mcp`, then `plugin:rkito:rkito`, then **Authenticate**. |
| "This sign-in request has expired" | Start the sign-in again from Claude Code. |
| The agent says a write was "not written yet" | Expected inside a change intention: it asks rkito about the write, then writes it. |
| Hooks print an error about `node` | Install Node.js, or make sure `node` is on your `PATH`. |

## Configuration

One setting, `mcp_url`: the address of rkito's MCP server. Leave the default, rkito's preview environment
(`https://mcp-eng.rkito.com`), unless rkito tells you otherwise. Change it with `/plugin configure rkito@rkito`.

## Help

Questions and problems: [rkito.com/contact](https://rkito.com/contact), or admin@rkito.com.

## Licence

PolyForm Shield 1.0.0: see [LICENSE](LICENSE). You may use, change and share it for any purpose, your company's work included, except to provide a product that competes with rkito.
