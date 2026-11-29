const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = 'C:/Users/Hp/DailyMart';
const REPO = 'riagul42-dotcom/dailymart';
const BRANCH = 'main';
const EXCLUDE_DIRS = ['node_modules', '.git'];
const EXCLUDE_FILES = ['cloudflared.exe', 'push.js', 'push-all.js'];

const token = execSync('gh auth token', { encoding: 'utf8' }).trim();
const H = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', 'User-Agent': 'dailymart-push' };
const api = async (method, p, body) => {
  const r = await fetch('https://api.github.com' + p, { method, headers: H, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) throw new Error(method + ' ' + p + ' -> ' + r.status + ' ' + (await r.text()).slice(0, 300));
  return r.json();
};

function walk(dir, base, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    const rel = base ? base + '/' + e.name : e.name;
    if (e.isDirectory()) { if (!EXCLUDE_DIRS.includes(e.name)) walk(full, rel, out); }
    else if (!EXCLUDE_FILES.includes(e.name)) out.push(rel);
  }
}

(async () => {
  const files = [];
  walk(ROOT, '', files);
  console.log('files:', files.length);

  const ref = await api('GET', `/repos/${REPO}/git/ref/heads/${BRANCH}`);
  const headSha = ref.object.sha;
  const headCommit = await api('GET', `/repos/${REPO}/git/commits/${headSha}`);
  const baseTree = headCommit.tree.sha;

  const tree = [];
  for (const rel of files) {
    const content = fs.readFileSync(path.join(ROOT, rel));
    const blob = await api('POST', `/repos/${REPO}/git/blobs`, { content: content.toString('base64'), encoding: 'base64' });
    tree.push({ path: rel.replace(/\\/g, '/'), mode: '100644', type: 'blob', sha: blob.sha });
  }
  const newTree = await api('POST', `/repos/${REPO}/git/trees`, { base_tree: baseTree, tree });
  const commit = await api('POST', `/repos/${REPO}/git/commits`, {
    message: 'Include database and uploads for initial Render deploy',
    tree: newTree.sha, parents: [headSha]
  });
  await api('PATCH', `/repos/${REPO}/git/refs/heads/${BRANCH}`, { sha: commit.sha });
  console.log('pushed:', commit.sha.slice(0, 8));
})().catch(e => { console.error('FAIL:', e.message); process.exit(1); });
