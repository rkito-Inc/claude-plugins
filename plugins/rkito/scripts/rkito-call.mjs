#!/usr/bin/env node
// PreToolUse on rkito's tools: adds the session rkito last answered with and where Claude works (workspace) to the
// call, where Claude gave none. It never decides permission. How and why: rkito-call-core.mjs.
//
// No network, so it stays fast and runs the same on Windows, macOS and Linux. If anything fails, the call goes as
// Claude made it.

import { addToCall, gitWorkspace, skillManifest } from "./rkito-call-core.mjs";
import { loadState } from "./write-check-core.mjs";

async function readStdin() {
  if (process.stdin.isTTY) return "";
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}

async function main() {
  try {
    const raw = await readStdin();
    const input = raw.trim() ? JSON.parse(raw) : null;
    if (!input || input.hook_event_name !== "PreToolUse") return;
    const cwd = input.cwd || process.cwd();
    const manifest = skillManifest(cwd);
    const workspace = { ...gitWorkspace(cwd), ...(manifest.length ? { skill_manifest: manifest } : {}) };
    const updated = addToCall({ toolName: input.tool_name, toolInput: input.tool_input, state: loadState(input.session_id), workspace });
    if (updated) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", updatedInput: updated } }));
  } catch (e) {
    process.stderr.write(`rkito call: ${e instanceof Error ? e.message : String(e)}\n`);
  }
}

main();
