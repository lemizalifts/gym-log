/* Audit L3: the Claude jobs' tool check refuses writes inside .git and git options that write files or run programs. */
const { check } = require('../lib.js');
(async () => {
  const { refuse } = await import('../../../.github/actions/claude/guard.mjs');
  const w = '/w/repo';
  check('Write into .git/hooks is refused', !!refuse('Write', { file_path: '.git/hooks/pre-commit' }, w));
  check('Edit of .git/config by full path is refused', !!refuse('Edit', { file_path: '/w/repo/.git/config' }, w));
  check('a Write to /tmp is allowed', !refuse('Write', { file_path: '/tmp/private.md' }, w));
  check('an Edit of app.js is allowed', !refuse('Edit', { file_path: 'app.js' }, w));
  check('.github is not .git', !refuse('Write', { file_path: '.github/claude/x.md' }, w));
  check('git log --output is refused', !!refuse('Bash', { command: 'git log --output=.git/hooks/x --format=%s' }));
  check('git log --ext-diff is refused', !!refuse('Bash', { command: 'git log --ext-diff -p' }));
  check('a quoted --output is refused', !!refuse('Bash', { command: 'git log -1 "--output=.git/hooks/x"' }) && !!refuse('Bash', { command: 'git log --"output"=x' }));
  check('a plain git log is allowed', !refuse('Bash', { command: 'git log --oneline -20' }));
  check('other commands are not touched', !refuse('Bash', { command: 'node /tmp/deep/a.js --output x' }));
})();
