#!/usr/bin/env node
// PreToolUse hook for ExitPlanMode: runs when Claude presents a plan, before the person sees it. A plan without
// an rkito section (a heading or bold line starting "rkito") is sent back to Claude with the reason, so nobody is
// asked to approve a plan that skipped rkito. A plan with one goes ahead through the normal approval: the hook
// sets no decision, because "allow" would also skip the person's approval.
//
// No dependencies and no network, so it stays fast and runs the same on Windows, macOS and Linux.

const RKITO_SECTION = /^[ \t]*(?:#{1,6}[ \t]*|\*\*)rkito\b/im;

function decide(input) {
  const plan = typeof input?.tool_input?.plan === "string" ? input.tool_input.plan : "";
  if (RKITO_SECTION.test(plan)) return null;
  return {
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason:
        "This repository is governed by rkito, and the plan has no rkito section. Before presenting it: move to the " +
        "change intention (chi_go, or chi_new to create one), name it and its branch, read what rkito holds for the parts the " +
        "plan touches, and mark the steps that change the design. Then end the plan with a short section headed rkito: the " +
        "session, the change intention and its branch, the design records that apply, the option the person chose (for a " +
        "structural change, explored with rkito first), and the design changes it will carry. " +
        "If rkito can't be reached, say so in that section.",
    },
  };
}

async function readStdin() {
  if (process.stdin.isTTY) return "";
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}

async function main() {
  let input = {};
  try {
    const raw = await readStdin();
    if (raw.trim()) input = JSON.parse(raw);
  } catch {
    // Unreadable input: no decision, so the normal approval applies.
    return;
  }
  const out = decide(input);
  if (out) process.stdout.write(JSON.stringify(out));
}

main();
