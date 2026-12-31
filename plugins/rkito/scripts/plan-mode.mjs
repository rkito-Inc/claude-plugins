#!/usr/bin/env node
// UserPromptSubmit hook. In plan mode (permission_mode "plan", the plan button
// or Shift+Tab), Claude is told how to plan with rkito: open the rkito session,
// name the change intention, read what rkito holds for the parts the plan
// touches, mark the steps that change the design, and end with an rkito
// section. In any other mode it prints nothing, so prompts are unchanged.
//
// No dependencies and no network, so it stays fast and runs the same on
// Windows, macOS and Linux.

const PLAN_CONTEXT = [
  "rkito plan mode: this repository is governed by rkito, the design authority. Plan with rkito:",
  "1. Move to the change intention with chi_go (or create one with chi_new); its name is the git branch. rkito opens the session itself, and the rkito plugin passes it on every call.",
  "2. Before proposing a design change, read what rkito holds for the parts the plan touches, and say in the plan which design records apply.",
  "3. Mark every step that changes the design (architecture, interfaces, data model, dependencies, how parts fit together): those changes go into the change intention for people to review, never directly.",
  "4. For a structural change (a new service, table, interface or event between constructs, or more than one construct changed), explore two or three options with rkito first (explore_submit, with your own assessment of each lens) and ask the person to choose before planning the code; call explore_choose only with their choice. Then plan the drafting steps: intent_state, actions_submit, chi_check, chi_submit, and no code for it until the change intention is approved. A small change inside one construct needs none of this.",
  "5. If rkito has no answer, say so in the plan and ask the person; don't fill the gap from web search or other tools.",
  "End the plan with a short rkito section: the session, the change intention and its branch, the option the person chose (if you explored), and the design changes it will carry.",
].join("\n");

function decide(input) {
  if (input?.permission_mode !== "plan") return null;
  return { hookSpecificOutput: { hookEventName: "UserPromptSubmit", additionalContext: PLAN_CONTEXT } };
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
    // Unreadable input: say nothing, so the prompt goes through unchanged.
  }
  const out = decide(input);
  if (out) process.stdout.write(JSON.stringify(out));
}

main();
