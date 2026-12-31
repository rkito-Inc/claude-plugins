#!/usr/bin/env node
// PreToolUse hook for WebSearch and WebFetch.
//
// Default (warn): the call goes ahead through the normal permission flow, and
// Claude is told that design recommendations must come from rkito. The hook
// sets no permissionDecision, because "allow" would also skip the user's
// permission prompt.
//
// Strict (RKITO_STRICT=1, true, yes or on): the call is denied, and Claude is
// told why.
//
// No dependencies and no network, so it stays fast and runs the same on
// Windows, macOS and Linux.

const STRICT_VALUES = new Set(["1", "true", "yes", "on"]);

function isStrict(env = process.env) {
  return STRICT_VALUES.has(String(env.RKITO_STRICT ?? "").trim().toLowerCase());
}

function decide(input, env = process.env) {
  const tool = typeof input?.tool_name === "string" ? input.tool_name : "This web tool";
  if (isStrict(env)) {
    return {
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason:
          `${tool} is turned off in this organisation (RKITO_STRICT). Design suggestions and design changes come only from rkito: ` +
          "use the rkito MCP tools, and if rkito has no answer, say so and ask the person.",
      },
    };
  }
  return {
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      additionalContext:
        `rkito reminder: results from ${tool} are not a source for design recommendations. ` +
        "Design suggestions and design changes come only from rkito; if rkito has no answer, say so and ask the person.",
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
    // Unreadable input still gets a decision: the matcher only sends web tools here.
  }
  process.stdout.write(JSON.stringify(decide(input)));
}

main();
