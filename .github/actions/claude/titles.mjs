// Prints one line per issue with a label: "#<number> <open|closed> <title>". Never bodies or comments: anyone can
// write those in this public repository (audit L3, 21 Dec). The Claude jobs read this instead of running `gh issue list`.
// Usage: node .github/actions/claude/titles.mjs <label> [<label> ...]   (needs GH_TOKEN and GITHUB_REPOSITORY)
const { GH_TOKEN, GITHUB_REPOSITORY: R } = process.env;
for (const label of process.argv.slice(2)) {
  const lines = [];
  for (let page = 1; page <= 5; page++) {
    const r = await fetch(`https://api.github.com/repos/${R}/issues?labels=${encodeURIComponent(label)}&state=all&per_page=100&page=${page}`,
      { headers: { accept: 'application/vnd.github+json', ...(GH_TOKEN && { authorization: `Bearer ${GH_TOKEN}` }) } });
    if (!r.ok) { console.error(`GitHub answered ${r.status} for label ${label}`); process.exit(1); }
    const list = await r.json();
    for (const i of list) if (!i.pull_request) lines.push(`#${i.number} ${i.state} ${String(i.title).replace(/\s+/g, ' ').slice(0, 200)}`);
    if (list.length < 100) break;
  }
  console.log(`## Label ${label}: ${lines.length} issues\n${lines.join('\n')}`);
}
