#!/usr/bin/env node
// Write checks: before an agent write lands, rkito checks it.
//
//   PreToolUse   Write|Edit|MultiEdit|NotebookEdit  → is there rkito's verdict on exactly this change? pass: go on;
//                                                     held or blocked: denied with rkito's reasons; none: denied,
//                                                     and Claude is told to call work_check with the diff first.
//   PostToolUse  Write|Edit|MultiEdit|NotebookEdit  → the check it went through is marked landed, and Claude is told
//                                                     to record that in rkito (work_check_outcome: landed, and fixed
//                                                     for a held check the pass replaced).
//   PostToolUse and PostToolUseFailure on rkito's tools → rkito's answers are noted: the session, its change
//                                                     intention, and each work_check's verdict.
//
// The guard mode comes from env RKITO_GUARD_MODE, else the repository's .rkito/guard-mode, else guarded.
// Advisory never blocks. If the hook itself breaks or is too slow on a write, strict denies the write (fails
// closed); advisory and guarded let it through (fail open). How and why: write-check-core.mjs.
//
// No dependencies and no network, so it stays fast and runs the same on Windows, macOS and Linux.

import { WRITE_TOOLS, decideWrite, failClosed, loadState, markLanded, recordRkitoAnswer, rkitoTool, saveState } from "./write-check-core.mjs";

/** Claude Code stops the hook at 10 s (hooks.json); strict denies before that, so a slow hook never lets a write through. */
const WATCHDOG_MS = Number(process.env.RKITO_A2D_WATCHDOG_MS) || 7000;

/** For the tests only: RKITO_A2D_FAULT=throw|hang makes the write decision fail, to prove strict fails closed. */
function fault() {
  const kind = process.env.RKITO_A2D_FAULT;
  if (kind === "throw") throw new Error("injected fault");
  if (kind === "hang") return new Promise(() => setInterval(() => {}, 1000));
  return undefined;
}

async function readStdin() {
  if (process.stdin.isTTY) return "";
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}

async function main() {
  let input;
  try {
    const raw = await readStdin();
    input = raw.trim() ? JSON.parse(raw) : null;
  } catch {
    input = null;
  }
  // Unreadable input: no decision, so the normal permission flow applies.
  if (!input || typeof input !== "object") return;

  const event = input.hook_event_name;
  const tool = input.tool_name;
  const sessionId = input.session_id;
  const deciding = WRITE_TOOLS.includes(tool) && event === "PreToolUse";

  let watchdog;
  if (deciding) {
    watchdog = setTimeout(() => {
      const out = failClosed(input, "it took too long");
      if (out) process.stdout.write(JSON.stringify(out));
      process.exit(0);
    }, WATCHDOG_MS);
  }

  try {
    if (WRITE_TOOLS.includes(tool)) {
      const state = loadState(sessionId);
      if (deciding) {
        await fault();
        const before = JSON.stringify(state.pending);
        const out = decideWrite({ toolName: tool, toolInput: input.tool_input, toolUseId: input.tool_use_id, state });
        if (JSON.stringify(state.pending) !== before) saveState(sessionId, state);
        if (out) process.stdout.write(JSON.stringify(out));
      } else if (event === "PostToolUse") {
        const out = markLanded(state, input.tool_use_id);
        if (out) {
          saveState(sessionId, state);
          if (out.hookSpecificOutput) process.stdout.write(JSON.stringify(out));
        }
      }
      return;
    }
    if (rkitoTool(tool) && (event === "PostToolUse" || event === "PostToolUseFailure")) {
      saveState(sessionId, recordRkitoAnswer(loadState(sessionId), input));
    }
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    // Strict fails closed: the write is denied, with the reason. Advisory and guarded fail open: nothing is decided,
    // and the error goes where the person can see it (--debug).
    const out = deciding ? failClosed(input, why) : null;
    if (out) process.stdout.write(JSON.stringify(out));
    else process.stderr.write(`rkito write check: ${why}\n`);
  } finally {
    if (watchdog) clearTimeout(watchdog);
  }
}

main();
