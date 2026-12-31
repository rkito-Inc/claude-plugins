---
name: status
description: Show who and where this rkito session is (the organisation, the server, the agent it is signed in as, the session and its change intention, each by name, id and link), where its design stands, and what is waiting from people.
disable-model-invocation: true
allowed-tools: mcp__plugin_rkito_rkito__session_get, mcp__plugin_rkito_rkito__chi_get, mcp__plugin_rkito_rkito__explore_get
---

Show where this rkito session stands.

1. Call the rkito tool `session_get`. Leave `session` out: the rkito plugin passes the session rkito last answered with, and rkito opens one if there is none.
2. If the session has no change intention, say so and suggest `/rkito:start` to move to one.
3. If the session has a change intention, call `chi_get`. If it has an exploration, call `explore_get` for the latest.
4. Report briefly, first who and where (ids in full, never shortened, each labelled with what it is), one line each, every one with its human-readable name, its id and its link when the answer has them (write a link as a Markdown link; leave out a part the answer does not give, never guess one):
   - **Organisation:** `org.name` (`org.code`), organisation id `org.uid`, link `org.url`. When `org.name` is null, give the id and say its name shows once rkito has it.
   - **Server:** `server.url`.
   - **Signed in as:** the agent it is signed in as (`agent.name`, its agent id `agent.agentUid`, the id in its rkito page, and its sign-in id `agent.uid`, the user it signs in as; link `links.agent`; when `agent` is null, the person's own sign-in; never guess a name).
   - **Session:** its name, session id `session.uid` and mode, link `links.session`.
   - **Change intention:** its code and title, branch and status (being explored, in design review, returned or approved), link `links.chi`; or none.

   Then the latest exploration and whether it waits for the person's choice, and anything waiting from people. Code for a structural change waits until its change intention is approved.

If the rkito tools are missing or need sign-in, tell the person to run `/mcp`, choose `plugin:rkito:rkito` and select **Authenticate**.
