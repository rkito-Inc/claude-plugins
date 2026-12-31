---
name: clr
description: Read rkito's context (steering, architecture, controls, findings, concepts). /clr find, get, lenses, where, controls, findings, concepts, reload.
argument-hint: "<verb> [arguments]  (find, get, lenses, where, controls, findings, concepts, reload)"
disable-model-invocation: true
allowed-tools: mcp__plugin_rkito_rkito__context_retrieve, mcp__plugin_rkito_rkito__context_get, mcp__plugin_rkito_rkito__context_lenses, mcp__plugin_rkito_rkito__ledger_locate, mcp__plugin_rkito_rkito__ledger_list_controls, mcp__plugin_rkito_rkito__ledger_list_findings, mcp__plugin_rkito_rkito__concepts_for_file
---

The person typed `/clr $ARGUMENTS`. Run that rkito command: read the first word as the verb and the rest as its arguments, then make the rkito tool call the table gives. `find`, `get` and `lenses` are CRP reads. rkito sends each to the authority it is about: the one the named records belong to, the one whose registry description declares the resource types named, or the one holding a record code in the text (`CMP-1` is architecture's, `POL-31` steering's); else the session's default (`/ca use`). Name no authority unless the person does.

Never ask for a session handle, a repository or a commit, and never pass `session`, `repo`, `commit` or `workspace` yourself: rkito opens the session on the first call, and the rkito plugin adds the session and where you work to every rkito call. File paths are relative to the repository root.

| Verb | Tool | Arguments |
| --- | --- | --- |
| `find <text>` | `context_retrieve` | `query`: the text |
| `get <ref>` | `context_get` | `resources`: the reference as an earlier answer gave it (`id`, `uri`, `kind`, `authority`); for a bare code (`CMP-1`), `context_retrieve` with the code as `query` first: rkito finds the authority that holds it |
| `lenses <target>` | `context_lenses` | `targets`: the resource as `context_retrieve` gave it; for a bare code, find it first with `context_retrieve` |
| `where <file>` | `ledger_locate` | `paths`: the file |
| `controls <target>` | `ledger_list_controls` | `ref` for a ledger ref (`arch:…`), else `paths` |
| `findings [<path> ...]` | `ledger_list_findings` | `paths` when given; else all the files with findings |
| `concepts <file>` | `concepts_for_file` | `path`: the file |
| `reload` | `session_reload_steering` | none |

How to answer:

- **No verb, `help` or a verb not in the table:** list the verbs above with one line each, and call nothing.
- **`find`:** say which authority answered (the answer's `authority.name`), then each resource with its code, title and type and one line on why it bears on the text, then the relationships between them. One answer can hold records of both of the organisation's authorities: rkito follows links one hop into the other ledger, and `_meta["io.contextretrievalprotocol/crp"].authorities` then lists them, the one asked first. Then group the resources under a heading per authority (its name, from each resource's `authority.name`), the one asked first, and show a relationship that joins two authorities under the first. When the answer is `partial`, give its gaps in a line each. Keep the references, so `/clr get` and `/clr lenses` can use them.
- **`lenses`, `controls`:** each lens or control with its checklist, enforcement and criticality.
- **`where`, `findings`, `concepts`** need a repository, which the plugin sends from git. Outside one, say so.
- **A refusal:** give rkito's reason and its way out, in a line each.

If the rkito tools are missing or need sign-in, tell the person to run `/mcp`, choose `plugin:rkito:rkito` and select **Authenticate**.
