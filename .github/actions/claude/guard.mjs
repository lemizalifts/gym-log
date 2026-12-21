// A check before every tool call (audit L3, 21 Dec). The allow-list in run.mjs matches only the start of a command,
// so these are refused here: writing inside a .git folder (hooks or config would run code in a later git step), and
// git options that write files or run other programs.
import { resolve, sep } from 'node:path';

const GIT_RISK = /(^|\s)(--output|--ext-diff|--textconv|--exec-path|--git-dir|--work-tree|--upload-pack)(=|\s|$)/;

export function refuse(tool, input = {}, cwd = process.cwd()) {
  const file = input.file_path || input.notebook_path;
  if (file && /^(Write|Edit|MultiEdit|NotebookEdit)$/.test(tool) && resolve(cwd, file).split(sep).includes('.git'))
    return 'Files inside .git may not be changed.';
  const cmd = String(input.command || '').replace(/["'\\]/g, '');   // the shell drops quotes: "--output=x" is --output=x
  if (tool === 'Bash' && /^\s*git\s/.test(cmd) && GIT_RISK.test(cmd))
    return 'This git option is not allowed in this job.';
  return '';
}

export const guardHooks = cwd => ({
  PreToolUse: [{
    onFailure: 'block',
    hooks: [async h => {
      const why = refuse(h.tool_name, h.tool_input || {}, cwd);
      return why ? { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: why } } : { continue: true };
    }],
  }],
});
