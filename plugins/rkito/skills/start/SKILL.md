---
name: start
description: Move to the rkito change intention for the current git branch, or look around with none.
argument-hint: "[change-intention-name]"
disable-model-invocation: true
allowed-tools: mcp__plugin_rkito_rkito__chi_go, mcp__plugin_rkito_rkito__session_get, Bash(git branch --show-current)
---

Move to the rkito change intention for this work. rkito opens the session itself on the first call, and the rkito plugin passes the session, the repository, the commit and the branch on every call: there is nothing to start by hand.

1. Choose the change intention: `$ARGUMENTS` if given, otherwise the current branch (`git branch --show-current`). On `main` or `master` with no argument, name none: call `session_get` to look around, and report the session.
2. Call the rkito tool `chi_go` with `chi` set to that name. It moves this session to it: a session with no change intention joins it; one on another change intention hands over to your open session on this one, or to a new one. Report the session, the change intention and its branch. If the change intention's branch differs from the current branch, say so; do not switch branches without the person asking.
3. If no change intention has that name (`chi_not_found`), ask the person whether to create one; only then call `chi_new` with `name` set to it. For a structural change the person may rather explore options first with no change intention: the option they choose drafts it (see the design-with-rkito skill).

If the rkito tools are missing or need sign-in, tell the person to run `/mcp`, choose `plugin:rkito:rkito` and select **Authenticate**.
