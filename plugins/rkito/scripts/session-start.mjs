#!/usr/bin/env node
// SessionStart hook for the rkito plugin. Prints one JSON object whose
// additionalContext reminds Claude that rkito governs design in this repo.
// No dependencies and no network: it must stay fast on every session start.

const context = [
  "This repository is governed by rkito, the design authority for the codebase.",
  "rkito holds the approved design and the rules that apply to it; it never writes code.",
  "rkito opens a session on the first rkito call, and the rkito plugin passes it, with the repository, commit and branch, on every later call. Before design work (designing, changing architecture, or changing how parts fit together), move to the change intention with chi_go (chi_new creates one; its name is the git branch).",
  "Design suggestions and design changes come only from rkito; the design-with-rkito skill describes the working method.",
  "A structural change goes: look, explore options, the person chooses, intent, actions, check, submit, and code only once the change intention is approved.",
].join(" ");

process.stdout.write(
  JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "SessionStart",
      additionalContext: context,
    },
  }),
);
