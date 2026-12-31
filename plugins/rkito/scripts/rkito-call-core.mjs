// rkito calls: what the plugin adds to each one, kept apart from the hook so the tests can use it directly.
//
// rkito opens a session on the first call; nobody starts one by hand (rkito commands). The plugin carries it:
//   - session: the handle rkito last answered with in this Claude Code session (write-check-core keeps it from each
//     answer). Claude's own handle, when it gives one, is left alone. With none known, rkito works in this client's
//     open session or opens one, and the answer names it.
//   - workspace: where Claude works, from git in the working folder (repo as owner/name, commit, branch) and the
//     skills installed for Claude Code (name, version, sha256 of SKILL.md). rkito keeps it on the session, and its
//     first answer after the session opens or learns a repository carries the steering and skills that apply there.
// The hook changes only the call's input. It decides nothing about permission: the person's settings apply as before.
//
// No network. git is asked with a short timeout; a folder that is not a repository simply gives no repo.

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { rkitoTool } from "./write-check-core.mjs";

/** Tools that take neither: session_start has fields of its own and goes once every client has moved. */
const UNTOUCHED = new Set(["session_start"]);
const GIT_TIMEOUT_MS = 2000;
const MAX_SKILLS = 200;

/** owner/name from a git remote URL (https, ssh or scp form), or null. */
export function repoOf(remote) {
  const m = /[/:]([^/:\s]+)\/([^/\s]+?)(?:\.git)?\/?$/.exec(String(remote ?? "").trim());
  return m ? `${m[1]}/${m[2]}` : null;
}

function git(cwd, args, run) {
  try {
    const out = run("git", ["-C", cwd, ...args], { encoding: "utf8", timeout: GIT_TIMEOUT_MS, stdio: ["ignore", "pipe", "ignore"], windowsHide: true });
    return String(out).trim() || null;
  } catch {
    return null;
  }
}

/** The repository, commit and branch of a working folder, as far as git knows them. */
export function gitWorkspace(cwd, run = execFileSync) {
  if (!cwd) return {};
  const repo = repoOf(git(cwd, ["remote", "get-url", "origin"], run));
  const commit = git(cwd, ["rev-parse", "HEAD"], run);
  const branch = git(cwd, ["branch", "--show-current"], run);
  return {
    ...(repo ? { repo: repo.slice(0, 300) } : {}),
    ...(commit && /^[0-9a-f]{7,64}$/.test(commit) ? { commit } : {}),
    ...(branch ? { branch: branch.slice(0, 255) } : {}),
  };
}

/** A SKILL.md's frontmatter value, or null. */
function front(text, key) {
  const head = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  const m = head && new RegExp(`^${key}:\\s*["']?(.+?)["']?\\s*$`, "m").exec(head[1]);
  return m ? m[1] : null;
}

/** The skills installed for Claude Code, in the project and for the person: name, version, sha256 of SKILL.md. */
export function skillManifest(cwd, home = homedir()) {
  const out = [];
  for (const root of [cwd && join(cwd, ".claude", "skills"), home && join(home, ".claude", "skills")]) {
    if (!root || !existsSync(root)) continue;
    let dirs = [];
    try {
      dirs = readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory());
    } catch {
      continue;
    }
    for (const d of dirs) {
      const file = join(root, d.name, "SKILL.md");
      if (!existsSync(file)) continue;
      try {
        const text = readFileSync(file);
        const words = text.toString("utf8");
        const name = (front(words, "name") ?? d.name).slice(0, 200);
        const version = front(words, "version");
        out.push({ name, ...(version ? { version: version.slice(0, 100) } : {}), hash: `sha256:${createHash("sha256").update(text).digest("hex")}` });
      } catch {
        // An unreadable skill is left out; it is not rkito's to judge.
      }
      if (out.length >= MAX_SKILLS) return out;
    }
  }
  return out;
}

/**
 * The input an rkito call goes with: the session and workspace added where Claude gave none. Null when the call is not
 * rkito's, takes neither, or nothing is added.
 */
export function addToCall({ toolName, toolInput, state, workspace }) {
  const tool = rkitoTool(toolName);
  if (!tool || UNTOUCHED.has(tool)) return null;
  const input = toolInput && typeof toolInput === "object" ? toolInput : {};
  const add = {};
  if (typeof input.session !== "string" && state?.session?.uid) add.session = state.session.uid;
  if (input.workspace === undefined && workspace && Object.keys(workspace).length) add.workspace = workspace;
  return Object.keys(add).length ? { ...input, ...add } : null;
}
