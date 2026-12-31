// Write checks: the pieces the write-check hook is made of, kept apart so the tests can use them directly.
//
// How a write gets checked. Hooks can't call rkito themselves without a token, and the plugin keeps no secrets,
// so Claude asks rkito and the hooks keep score:
//   1. PreToolUse on Write/Edit/MultiEdit/NotebookEdit works out the unified diff of the proposed write and
//      looks for rkito's verdict on exactly that change (same path, same changed lines).
//      None yet: the write is denied, and Claude is told to call work_check with that diff, then write again.
//   2. PostToolUse on rkito's tools reads rkito's answers as Claude receives them: the session and its change
//      intention, and each work_check's verdict, which is kept against a hash of the changed lines per path.
//   3. The write comes again. A pass lets it through (the normal permission flow still applies); held or blocked
//      denies it with rkito's reasons. PostToolUse on the write marks the check landed.
// Only hashes and verdicts are kept on disk, never the diff, in the plugin's data folder.
//
// No dependencies and no network, so it stays fast and runs the same on Windows, macOS and Linux.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";

export const GUARD_MODES = ["advisory", "guarded", "strict"];
export const DEFAULT_GUARD_MODE = "guarded";
export const WRITE_TOOLS = ["Write", "Edit", "MultiEdit", "NotebookEdit"];
/** The largest diff work_check takes (200 KB). */
export const MAX_DIFF_BYTES = 200 * 1024;
/** How many lines of context the hook's diffs carry. */
const CONTEXT = 3;
/** Above this many line pairs, the changed middle of a file is shown as replaced rather than diffed line by line. */
const MAX_LCS_CELLS = 4_000_000;
const MAX_KEPT_CHECKS = 200;

// ---------------------------------------------------------------------------------------------------------------
// Repository and guard mode

/** The repository a file belongs to: the nearest folder above it with a .git entry, or null. */
export function findRepoRoot(fromPath) {
  let dir = resolve(fromPath);
  for (;;) {
    if (existsSync(join(dir, ".git"))) return dir;
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

/** A path as rkito names it: relative to the repository, with forward slashes. */
export function repoRelative(root, file) {
  return relative(root, resolve(file)).split(sep).join("/");
}

function parseMode(value) {
  const word = String(value ?? "").trim().split(/\s+/)[0]?.toLowerCase() ?? "";
  return GUARD_MODES.includes(word) ? word : null;
}

/**
 * The guard mode: env RKITO_GUARD_MODE (so an organisation can set it in managed settings), else the repository's
 * .rkito/guard-mode file, else guarded. Anything unreadable or unknown counts as not set.
 */
export function guardMode(repoRoot, env = process.env) {
  const fromEnv = parseMode(env.RKITO_GUARD_MODE);
  if (fromEnv) return fromEnv;
  if (repoRoot) {
    try {
      const fromFile = parseMode(readFileSync(join(repoRoot, ".rkito", "guard-mode"), "utf8"));
      if (fromFile) return fromFile;
    } catch {
      // No file: the default.
    }
  }
  return DEFAULT_GUARD_MODE;
}

export const modeRank = (mode) => GUARD_MODES.indexOf(mode);

// ---------------------------------------------------------------------------------------------------------------
// The proposed write, as before and after text

const splitLines = (text) => {
  if (text === "") return [];
  const lines = text.split(/\r?\n/);
  if (lines[lines.length - 1] === "") lines.pop();
  return lines;
};

function readText(file) {
  try {
    return readFileSync(file, "utf8");
  } catch {
    return null;
  }
}

function replaceOnce(text, oldString, newString, all) {
  if (oldString === "") return null;
  if (!text.includes(oldString)) return null;
  return all ? text.split(oldString).join(newString) : text.replace(oldString, () => newString);
}

const cellSource = (cell) => (Array.isArray(cell?.source) ? cell.source.join("") : String(cell?.source ?? ""));

/**
 * What a write tool would change: { file, before, after, label? } or null when it can't be worked out (the tool
 * would fail anyway, for example an Edit whose old_string isn't in the file).
 */
export function proposedChange(toolName, toolInput) {
  const input = toolInput ?? {};
  if (toolName === "Write") {
    if (typeof input.file_path !== "string" || typeof input.content !== "string") return null;
    return { file: input.file_path, before: readText(input.file_path) ?? "", after: input.content };
  }
  if (toolName === "Edit") {
    if (typeof input.file_path !== "string") return null;
    const before = readText(input.file_path);
    if (before === null) return null;
    const after = replaceOnce(before, String(input.old_string ?? ""), String(input.new_string ?? ""), input.replace_all === true);
    return after === null ? null : { file: input.file_path, before, after };
  }
  if (toolName === "MultiEdit") {
    if (typeof input.file_path !== "string" || !Array.isArray(input.edits)) return null;
    const before = readText(input.file_path) ?? "";
    let after = before;
    for (const edit of input.edits) {
      // An edit with an empty old_string on a new file writes the file.
      if (String(edit?.old_string ?? "") === "" && after === "") {
        after = String(edit?.new_string ?? "");
        continue;
      }
      const next = replaceOnce(after, String(edit?.old_string ?? ""), String(edit?.new_string ?? ""), edit?.replace_all === true);
      if (next === null) return null;
      after = next;
    }
    return { file: input.file_path, before, after };
  }
  if (toolName === "NotebookEdit") {
    // The cell's source before and after; lenses read the added lines, so the cell is enough.
    if (typeof input.notebook_path !== "string") return null;
    let cells = [];
    try {
      cells = JSON.parse(readText(input.notebook_path) ?? "{}").cells ?? [];
    } catch {
      return null;
    }
    const mode = input.edit_mode ?? "replace";
    const cell = input.cell_id ? cells.find((c) => c?.id === input.cell_id) : undefined;
    const before = mode === "insert" ? "" : cellSource(cell);
    const after = mode === "delete" ? "" : String(input.new_source ?? "");
    return { file: input.notebook_path, before, after, label: `cell ${input.cell_id ?? "new"}` };
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------------------
// Unified diff

function lineOps(a, b) {
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const ops = [];
  for (let i = 0; i < start; i++) ops.push([" ", a[i]]);
  const midA = a.slice(start, endA);
  const midB = b.slice(start, endB);
  const n = midA.length;
  const m = midB.length;
  if (n * m > MAX_LCS_CELLS) {
    for (const line of midA) ops.push(["-", line]);
    for (const line of midB) ops.push(["+", line]);
  } else if (n > 0 || m > 0) {
    // Longest common subsequence, from the end, so the walk below goes forward.
    const w = m + 1;
    const lcs = new Uint32Array((n + 1) * w);
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        lcs[i * w + j] = midA[i] === midB[j] ? lcs[(i + 1) * w + j + 1] + 1 : Math.max(lcs[(i + 1) * w + j], lcs[i * w + j + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && midA[i] === midB[j]) {
        ops.push([" ", midA[i++]]);
        j++;
      } else if (i < n && (j === m || lcs[(i + 1) * w + j] >= lcs[i * w + j + 1])) {
        ops.push(["-", midA[i++]]);
      } else {
        ops.push(["+", midB[j++]]);
      }
    }
  }
  for (let i = endA; i < a.length; i++) ops.push([" ", a[i]]);
  return ops;
}

/** A unified diff of one file, headed a/<path> b/<path> (or /dev/null for a new file). Empty when nothing changes. */
export function unifiedDiff(path, before, after, label) {
  const a = splitLines(before);
  const b = splitLines(after);
  const ops = lineOps(a, b);
  const changed = ops.map((op, k) => (op[0] === " " ? -1 : k)).filter((k) => k >= 0);
  if (changed.length === 0) return "";

  // Line numbers before each op.
  const oldNo = [];
  const newNo = [];
  let o = 0;
  let nn = 0;
  for (const [t] of ops) {
    oldNo.push(o);
    newNo.push(nn);
    if (t !== "+") o++;
    if (t !== "-") nn++;
  }

  const hunks = [];
  let from = Math.max(0, changed[0] - CONTEXT);
  let to = Math.min(ops.length, changed[0] + CONTEXT + 1);
  for (const k of changed.slice(1)) {
    if (k - CONTEXT <= to) to = Math.min(ops.length, k + CONTEXT + 1);
    else {
      hunks.push([from, to]);
      from = k - CONTEXT;
      to = Math.min(ops.length, k + CONTEXT + 1);
    }
  }
  hunks.push([from, to]);

  const out = [before === "" ? "--- /dev/null" : `--- a/${path}`, after === "" ? "+++ /dev/null" : `+++ b/${path}`];
  for (const [s, e] of hunks) {
    const slice = ops.slice(s, e);
    const oldLen = slice.filter(([t]) => t !== "+").length;
    const newLen = slice.filter(([t]) => t !== "-").length;
    const oldStart = oldLen === 0 ? oldNo[s] : oldNo[s] + 1;
    const newStart = newLen === 0 ? newNo[s] : newNo[s] + 1;
    out.push(`@@ -${oldStart},${oldLen} +${newStart},${newLen} @@${label ? ` ${label}` : ""}`);
    for (const [t, line] of slice) out.push(`${t}${line}`);
  }
  return `${out.join("\n")}\n`;
}

const cleanDiffPath = (raw) => {
  let p = raw.replace(/\t.*$/, "").trim().replace(/\\/g, "/");
  if (p.startsWith('"') && p.endsWith('"')) p = p.slice(1, -1);
  if (p === "/dev/null") return null;
  p = p.replace(/^[ab]\//, "").replace(/^\.\//, "");
  return p;
};

/**
 * Splits a unified diff into files and hashes each file's changed lines (+ and -, trailing spaces ignored), so a
 * check matches a write when the same lines change, however the headers, context or line endings were copied.
 * Returns { [path]: hash }.
 */
export function diffHashes(diff) {
  const lines = String(diff ?? "").split(/\r?\n/);
  const files = new Map();
  let current = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith("--- ") && lines[i + 1]?.startsWith("+++ ")) {
      const path = cleanDiffPath(lines[i + 1].slice(4)) ?? cleanDiffPath(line.slice(4));
      current = path;
      if (path && !files.has(path)) files.set(path, []);
      i++;
      continue;
    }
    if (!current) continue;
    if ((line.startsWith("+") || line.startsWith("-")) && !line.startsWith("+++ ") && !line.startsWith("--- ")) {
      files.get(current).push(`${line[0]}${line.slice(1).replace(/\s+$/, "")}`);
    }
  }
  const out = {};
  for (const [path, changed] of files) {
    if (changed.length > 0) out[path] = createHash("sha256").update(changed.join("\n")).digest("hex");
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// rkito's answers, as Claude Code hands them to PostToolUse

const RKITO_TOOL = /^mcp__(.*rkito.*)__([a-z_]+)$/i;

/** The rkito tool a tool name is, or null: mcp__plugin_rkito_rkito__work_check → "work_check". */
export function rkitoTool(toolName) {
  const m = RKITO_TOOL.exec(String(toolName ?? ""));
  return m ? m[2] : null;
}

const isEnvelope = (v) => v && typeof v === "object" && !Array.isArray(v) && "data" in v && "notices" in v && "session" in v;

/** Finds rkito's envelope ({data, session, chi, notices}) in a tool response, wherever Claude Code put it. */
export function findEnvelope(value, depth = 0) {
  if (depth > 6 || value == null) return null;
  if (typeof value === "string") {
    const t = value.trim();
    if (!t.startsWith("{") && !t.startsWith("[")) return null;
    try {
      return findEnvelope(JSON.parse(t), depth + 1);
    } catch {
      return null;
    }
  }
  if (isEnvelope(value)) return value;
  if (typeof value === "object") {
    if (isEnvelope(value.structuredContent)) return value.structuredContent;
    for (const v of Array.isArray(value) ? value : Object.values(value)) {
      const found = findEnvelope(v, depth + 1);
      if (found) return found;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------------------
// State: per Claude Code session, hashes and verdicts only

export function stateDir(env = process.env) {
  if (env.RKITO_A2D_STATE_DIR) return env.RKITO_A2D_STATE_DIR;
  if (env.CLAUDE_PLUGIN_DATA) return join(env.CLAUDE_PLUGIN_DATA, "write-checks");
  return join(tmpdir(), "rkito-a2d", "write-checks");
}

const stateFile = (sessionId, env) => join(stateDir(env), `${String(sessionId || "default").replace(/[^A-Za-z0-9_.-]/g, "_")}.json`);

export function emptyState() {
  return { session: null, checks: [], errors: [], pending: {} };
}

export function loadState(sessionId, env = process.env) {
  try {
    const s = JSON.parse(readFileSync(stateFile(sessionId, env), "utf8"));
    return { ...emptyState(), ...s };
  } catch {
    return emptyState();
  }
}

export function saveState(sessionId, state, env = process.env) {
  const file = stateFile(sessionId, env);
  mkdirSync(dirname(file), { recursive: true });
  state.checks = state.checks.slice(-MAX_KEPT_CHECKS);
  state.errors = state.errors.slice(-MAX_KEPT_CHECKS);
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(state), { mode: 0o600 });
  renameSync(tmp, file);
}

const short = (text, max = 300) => {
  const s = String(text ?? "").replace(/\s+/g, " ").trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
};

/** Takes what an rkito tool answered into the state. Returns the state (changed in place). */
export function recordRkitoAnswer(state, input, now = new Date()) {
  const tool = rkitoTool(input?.tool_name);
  if (!tool) return state;
  const failed = input?.hook_event_name === "PostToolUseFailure";
  const envelope = failed ? null : findEnvelope(input?.tool_response);

  if (envelope?.session && typeof envelope.session === "object" && envelope.session.uid) {
    const s = envelope.session;
    state.session =
      s.state === "ended"
        ? null
        : { uid: s.uid, mode: s.mode ?? null, state: s.state ?? null, chi: envelope.chi ?? null, chiKnown: "chi" in envelope };
  } else if (tool === "session_end" && !failed) {
    state.session = null;
  } else if (!state.session && typeof input?.tool_input?.session === "string" && !failed) {
    // A handle Claude used, though the answer didn't say more: assume a change intention until rkito says otherwise.
    state.session = { uid: input.tool_input.session, mode: null, state: null, chi: null, chiKnown: false };
  }

  if (tool !== "work_check") return state;
  const files = diffHashes(input?.tool_input?.diff);
  const check = envelope?.data?.check;
  if (check && typeof check === "object" && typeof check.verdict === "string") {
    const record = {
      uid: String(check.uid ?? ""),
      session: String(input?.tool_input?.session ?? envelope?.session?.uid ?? ""),
      at: String(check.at ?? now.toISOString()),
      verdict: check.verdict,
      scope: check.scope ?? null,
      guardMode: check.guardMode ?? input?.tool_input?.guardMode ?? null,
      outOfScope: Array.isArray(check.outOfScope) ? check.outOfScope.map((p) => short(p, 300)) : [],
      reasons: Array.isArray(check.reasons) ? check.reasons.slice(0, 20).map((r) => short(r, 600)) : [],
      files,
      outcome: null,
    };
    // A pass on a path that was held earlier: those held checks were fixed (told to rkito when the pass lands).
    if (record.verdict === "pass") {
      for (const earlier of state.checks) {
        if (earlier.verdict === "held" && !earlier.outcome && Object.keys(earlier.files).some((p) => p in files)) {
          earlier.outcome = "fixed";
          earlier.fixedBy = record.uid;
        }
      }
    }
    state.checks.push(record);
    return state;
  }
  // Refused, failed, or a server that doesn't give a verdict yet: remember it for these changes, so the write
  // isn't sent round in circles.
  const error = failed
    ? input?.error
    : envelope
      ? "rkito's work_check gave no verdict (the server may be older than this plugin)"
      : typeof input?.tool_response === "string"
        ? input.tool_response
        : JSON.stringify(input?.tool_response ?? "no answer");
  state.errors.push({ at: now.toISOString(), files, error: short(error) });
  return state;
}

// ---------------------------------------------------------------------------------------------------------------
// The decision on a write

const pre = (fields) => ({ hookSpecificOutput: { hookEventName: "PreToolUse", ...fields } });
const deny = (reason) => pre({ permissionDecision: "deny", permissionDecisionReason: reason });

const chiName = (chi) => chi?.code ?? chi?.name ?? "the change intention";
const NEVER_AROUND = "Never write it another way (another tool, the shell, or another file) to get around rkito.";

function checkCall(session, path, mode, diff) {
  return (
    `Call work_check with session "${session}", paths ["${path}"], guardMode "${mode}" and diff set to exactly this ` +
    `unified diff (copy it as it is):\n\n${diff}`
  );
}

/**
 * Decides on a write tool call. Returns the hook output, or null for no output (the normal permission flow).
 * `ctx`: { toolName, toolInput, toolUseId, state, env }.
 */
export function decideWrite({ toolName, toolInput, toolUseId, state, env = process.env }) {
  const change = proposedChange(toolName, toolInput);
  if (!change) return null;
  const root = findRepoRoot(dirname(resolve(change.file)));
  if (!root) return null;
  const path = repoRelative(root, change.file);
  if (path.startsWith("..")) return null;
  const mode = guardMode(root, env);

  if (path === ".rkito/guard-mode" && mode !== "advisory") {
    return deny(
      "The rkito guard mode (.rkito/guard-mode) is the person's to set, not the agent's. Leave it as it is; if you " +
        "think it should change, ask the person.",
    );
  }

  const session = state.session;
  if (!session) {
    if (mode === "strict") {
      return deny(
        "This repository is governed by rkito in strict mode: every write is checked by rkito, in the change intention " +
          "you are working on. Move to it first (chi_go, or chi_new to create one), then make the write again. " +
          NEVER_AROUND,
      );
    }
    return null;
  }
  // A session without a change intention: rkito passes every write (nothing to keep it inside), so no check.
  if (session.chiKnown && !session.chi) return null;

  const diff = unifiedDiff(path, change.before, change.after, change.label);
  if (!diff) return null;
  const hash = diffHashes(diff)[path];
  const chi = chiName(session.chi);

  const check = [...state.checks]
    .reverse()
    .find((c) => c.files?.[path] === hash && (c.guardMode == null || modeRank(c.guardMode) >= modeRank(mode)));

  if (check) {
    const reasons = check.reasons?.length ? check.reasons.map((r) => `- ${r}`).join("\n") : "";
    if (check.verdict === "pass") {
      if (toolUseId) state.pending[toolUseId] = check.uid;
      return pre({ additionalContext: `rkito checked this write (${check.uid}): pass.${reasons ? `\n${reasons}` : ""}` });
    }
    if (check.verdict === "blocked") {
      const outside = check.outOfScope?.length ? check.outOfScope.join(", ") : path;
      return deny(
        `rkito blocked this write (${check.uid}): ${outside} is outside ${chi}.` +
          `${reasons ? `\n${reasons}` : ""}\n` +
          "Don't write it. Stop and tell the person what you wanted to change and why, and offer to propose a scope change " +
          `for ${chi} (it goes to review in rkito) or to leave it. ${NEVER_AROUND}`,
      );
    }
    // held
    return deny(
      `rkito held this write (${check.uid}): a lens on ${chi} fails.${reasons ? `\n${reasons}` : ""}\n` +
        "Rewrite the change the way these reasons say, then write the new version (it is checked again). " +
        NEVER_AROUND,
    );
  }

  const error = [...state.errors].reverse().find((e) => e.files?.[path] === hash);
  if (error) {
    const why = `rkito could not check this write to ${path}: ${error.error}`;
    if (mode === "advisory") return pre({ additionalContext: `${why}. Advisory mode: the write goes ahead.` });
    if (mode === "strict") {
      return deny(`${why}. Strict mode: nothing is written unchecked. Tell the person, and ask them how to go on. ${NEVER_AROUND}`);
    }
    return pre({ permissionDecision: "ask", permissionDecisionReason: `${why}. Write it unchecked?` });
  }

  if (Buffer.byteLength(diff, "utf8") > MAX_DIFF_BYTES) {
    if (mode === "advisory") return null;
    return deny(
      `This write to ${path} is too large for rkito to check in one go (over 200 KB of diff). Make it as several ` +
        `smaller writes; each is checked. ${NEVER_AROUND}`,
    );
  }

  if (mode === "advisory") {
    return pre({
      additionalContext:
        `rkito advisory mode: this write to ${path} goes ahead unchecked. Right after it, so it shows in the write-check ` +
        `log, ${checkCall(session.uid, path, mode, diff)}\nTell the person if rkito warns about it.`,
    });
  }
  return deny(
    `Not written yet: rkito checks every write inside ${chi} before it lands (guard mode ${mode}). ` +
      `${checkCall(session.uid, path, mode, diff)}\n` +
      "Then make this same write again. If the check comes back held, rewrite the change as its reasons say and write " +
      `that instead. If it comes back blocked, the path is outside ${chi}: don't write it; stop and offer the person to ` +
      `propose a scope change. ${NEVER_AROUND}`,
  );
}

/**
 * After a write landed: the check it went through is marked landed. Returns null when no check was waiting, else
 * the hook output: a one-line note for Claude to record the outcomes in rkito (work_check_outcome): this check
 * landed, and any held check it replaced was fixed.
 */
export function markLanded(state, toolUseId) {
  const uid = toolUseId ? state.pending[toolUseId] : undefined;
  if (!uid) return null;
  delete state.pending[toolUseId];
  const check = state.checks.find((c) => c.uid === uid);
  if (!check) return {};
  check.outcome = "landed";
  const session = check.session || state.session?.uid || "";
  if (!check.uid || !session) return {};
  const calls = [`{session "${session}", check "${check.uid}", outcome "landed"}`];
  for (const held of state.checks) {
    if (held.fixedBy === check.uid && held.uid && !held.fixedReported) {
      calls.push(`{session "${session}", check "${held.uid}", outcome "fixed"}`);
      held.fixedReported = true;
    }
  }
  return {
    hookSpecificOutput: {
      hookEventName: "PostToolUse",
      additionalContext: `rkito: record the outcome with work_check_outcome ${calls.join(", then ")}.`,
    },
  };
}

/**
 * When the hook itself breaks (throws, or runs out of time) on a write: strict fails closed, denying the write with
 * the reason; advisory and guarded fail open (null: the write goes through the normal permission flow).
 * Never throws: if even the guard mode can't be read from the repository, the environment decides.
 */
export function failClosed(input, why, env = process.env) {
  let mode = parseMode(env.RKITO_GUARD_MODE);
  if (!mode) {
    try {
      const target = input?.tool_input?.file_path ?? input?.tool_input?.notebook_path;
      const root = typeof target === "string" ? findRepoRoot(dirname(resolve(target))) : null;
      if (!root) return null;
      mode = guardMode(root, env);
    } catch {
      return null;
    }
  }
  if (mode !== "strict") return null;
  return deny(
    `rkito's write check failed on this machine (${short(why, 200)}), and this repository is in strict mode: nothing is ` +
      "written unchecked. Tell the person the write check isn't working, and don't write the change another way.",
  );
}
