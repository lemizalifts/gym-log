// Runs one Claude job through the Claude Agent SDK. The $200 promotional credit covers the Agent SDK and the API,
// not Claude Code, so the jobs do not use claude-code-action. Sign-in is workload identity: the four
// ANTHROPIC_* ids and ANTHROPIC_IDENTITY_TOKEN_FILE come from action.yml; there is no key.
// Writes every message to OUT_FILE as one JSON array (the cost step reads the last "result").
// Prints only counts and the cost, never Claude's text, because the run logs of this public repository are public.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const e = process.env;
const { query } = await import(pathToFileURL(`${e.SDK_DIR}/node_modules/@anthropic-ai/claude-agent-sdk/sdk.mjs`).href);
const tools = e.TOOLS.split(',').map(s => s.trim()).filter(Boolean);
const messages = [];
let turns = 0;
try {
  for await (const m of query({
    prompt: e.PROMPT,
    options: {
      model: e.MODEL,
      maxTurns: Number(e.MAX_TURNS),
      maxBudgetUsd: Number(e.BUDGET_USD),
      allowedTools: tools,
      permissionMode: 'dontAsk',          // anything not in allowedTools is refused
      settingSources: [],                 // ignore any .claude/ settings in the checkout
      additionalDirectories: ['/tmp'],    // jobs hand files to later steps through /tmp
      cwd: e.GITHUB_WORKSPACE,
      env: { ...e },
    },
  })) {
    messages.push(m);
    if (m.type === 'assistant') turns++;
  }
} catch (err) {
  // Keep the spend of a run that ended in an error, so the ledger does not under-count.
  const spent = messages.filter(m => m.type === 'result').at(-1)?.total_cost_usd ?? 0;
  messages.push({ type: 'result', is_error: true, total_cost_usd: spent, result: String(err?.message || err).slice(0, 500) });
}
writeFileSync(e.OUT_FILE, JSON.stringify(messages));
const r = messages.filter(m => m.type === 'result').at(-1) || {};
console.log(`turns=${turns} error=${!!r.is_error} subtype=${r.subtype ?? '-'} cost=${r.total_cost_usd ?? 0}`);
// Tool names only (and the first word of a shell command), so a run that stops early shows why without its text.
const used = {};
for (const m of messages) for (const c of (m.type === 'assistant' && m.message?.content) || [])
  if (c.type === 'tool_use') { const k = c.name + (c.name === 'Bash' ? ':' + String(c.input?.command || '').trim().split(/\s+/)[0] : ''); used[k] = (used[k] || 0) + 1; }
const denied = (r.permission_denials || []).map(d => d.tool_name + (d.tool_name === 'Bash' ? ':' + String(d.tool_input?.command || '').trim().split(/\s+/)[0] : ''));
console.log('tools used: ' + JSON.stringify(used));
console.log('refused: ' + JSON.stringify(denied));
if (r.is_error) process.exitCode = 1;
