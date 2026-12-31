# rkito in Cursor

rkito connects your coding agent to your organisation's design authority, so it works inside your approved design: it reads the rules and architecture that apply, proposes design changes for people to review, and reports the work it does.

In Cursor that takes two things: rkito's MCP server, and three rules that tell the agent how to work with it. Cursor's own documentation now also calls the product Grok Build.

## 1. Add the MCP server

Paste this into your browser's address bar. Cursor opens and asks whether to install `rkito`:

```
cursor://anysphere.cursor-deeplink/mcp/install?name=rkito&config=eyJ1cmwiOiJodHRwczovL21jcC1lbmcucmtpdG8uY29tL21jcCJ9
```

Or write it yourself, in `.cursor/mcp.json` for one project or `~/.cursor/mcp.json` for all of them:

```json
{
  "mcpServers": {
    "rkito": {
      "url": "https://mcp-eng.rkito.com/mcp"
    }
  }
}
```

## 2. Sign in

Connect the `rkito` server in Cursor's MCP settings. Your browser opens rkito's **Connect a coding agent** page. Choose the organisation, check what the agent may do, and choose which of your agents this is or name a new one. There are no keys to copy.

**Where your organisation approves new agents**, a new one waits. It is signed in, but rkito gives it nothing to read and refuses its changes until an approver allows it. After that it works without signing in again.

## 3. Add the rules

Copy the three files of [`rules/`](rules/) into `.cursor/rules/` in your repository, and commit them so everyone who opens it has them:

```
git clone --depth 1 https://github.com/rkito-Inc/claude-plugins rkito-rules
mkdir -p .cursor/rules
cp rkito-rules/cursor/rules/*.mdc .cursor/rules/
```

Then delete the `rkito-rules` folder.

| Rule | When it applies | What it says |
| --- | --- | --- |
| `rkito.mdc` | Always | When to ask rkito, and how to call its tools |
| `rkito-design.mdc` | When the work changes the design | The change intention: look, explore options, you choose, submit, wait for approval, code |
| `rkito-writes.mdc` | Always | Check each write made inside a change intention |

To update them, copy them again. The [releases](https://github.com/rkito-Inc/claude-plugins/releases) say what changed.

## What the rules can't do

Rules ask the agent; they don't stop it. A write rkito has not checked can still land. rkito's git hook is the second look: it audits each commit against the same lenses and shows the result:

```
npm install --global @rkito/cli
rkito login
rkito hook install
```

It stops the commit only when the word in `.rkito/guard-mode` is `strict`. In `guarded` (the default) and `advisory` the
commit goes ahead with the result shown.

## Help

Questions and problems: [rkito.com/contact](https://rkito.com/contact), or admin@rkito.com.

## Licence

PolyForm Shield 1.0.0: see [LICENSE](../LICENSE). You may use, change and share it for any purpose, your company's work included, except to provide a product that competes with rkito.
