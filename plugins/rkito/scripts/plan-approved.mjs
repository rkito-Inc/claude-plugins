#!/usr/bin/env node
// PostToolUse hook for ExitPlanMode: runs once the person has approved a plan. Claude is told to keep the approved
// plan in rkito, as a checkpoint of its session, so the people who review the change intention see the plan the
// agent worked from. Hooks make no network calls, so Claude saves it through rkito's tools.
//
// No dependencies and no network, so it stays fast and runs the same on Windows, macOS and Linux.

const CONTEXT =
  "The person approved this plan. Keep it in rkito now: call session_checkpoint with the current " +
  "commit (git rev-parse HEAD), and a summary that starts \"Approved plan:\" followed by the plan as approved. If no rkito " +
  "session is known yet, leave session out: rkito opens one. If rkito can't be reached, tell the person the plan was not saved " +
  "to rkito, then go on with the plan. Approving the plan is not design approval: code for a structural change waits " +
  "until its change intention is approved in rkito (chi_get shows its status).";

process.stdout.write(
  JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "PostToolUse",
      additionalContext: CONTEXT,
    },
  }),
);
