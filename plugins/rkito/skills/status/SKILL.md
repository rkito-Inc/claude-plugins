---
name: status
description: Show the current rkito session, the agent it is signed in as, its change intention, where its design stands, and what is waiting from people.
disable-model-invocation: true
allowed-tools: mcp__plugin_rkito_rkito__session_get, mcp__plugin_rkito_rkito__chi_get, mcp__plugin_rkito_rkito__explore_get
---

Show where this rkito session stands.

1. Call the rkito tool `session_get`. Leave `session` out: the rkito plugin passes the session rkito last answered with, and rkito opens one if there is none.
2. If the session has no change intention, say so and suggest `/rkito:start` to move to one.
3. If the session has a change intention, call `chi_get`. If it has an exploration, call `explore_get` for the latest.
4. Report briefly: the session and its mode; the agent it is signed in as (`agent.name` in the `session_get` answer; say nothing of it when it is missing or null, and never guess a name); its change intention, branch and status (being explored, in design review, returned or approved); the latest exploration and whether it waits for the person's choice; and anything waiting from people. Code for a structural change waits until its change intention is approved.

If the rkito tools are missing or need sign-in, tell the person to run `/mcp`, choose `plugin:rkito:rkito` and select **Authenticate**.
