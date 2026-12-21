// Regenerates SAMPLE_QUESTIONS.md from questions.js, and checks the pool for
// answers that could be confused with each other.
//   node scripts/list-questions.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'questions.js'), 'utf8'), sandbox);
const questions = sandbox.window.QUESTIONS;

const key = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
let problems = 0;
for (const q of questions) {
  const seen = new Map();
  for (const a of q.answers) {
    for (const name of [a.text, ...(a.aliases || [])]) {
      const k = key(name);
      if (seen.has(k) && seen.get(k) !== a.text) {
        console.error(`Ambiguous "${name}" in: ${q.prompt}`);
        problems++;
      }
      seen.set(k, a.text);
    }
  }
}

const tier = (pct) => (pct < 3 ? 'Legendary' : pct < 10 ? 'Rare' : pct < 25 ? 'Uncommon' : 'Common');
const lines = [
  '# Sample questions',
  '',
  `${questions.length} questions. Generated from \`questions.js\`; edit that file, not this one.`,
  '',
  'Rarity is an editorial estimate of the share of players who give each answer. Points are 100 minus rarity.',
  '',
];
let category = null;
let n = 0;
for (const q of questions) {
  if (q.category !== category) {
    category = q.category;
    lines.push(`## ${category}`, '');
  }
  lines.push(`### ${++n}. ${q.prompt}`, '', '| Answer | Rarity | Tier | Points |', '| --- | ---: | --- | ---: |');
  for (const a of [...q.answers].sort((x, y) => y.pct - x.pct)) {
    lines.push(`| ${a.text} | ${a.pct}% | ${tier(a.pct)} | ${Math.max(1, Math.round(100 - a.pct))} |`);
  }
  lines.push('');
}
fs.writeFileSync(path.join(root, 'SAMPLE_QUESTIONS.md'), lines.join('\n'));
console.log(`Wrote SAMPLE_QUESTIONS.md (${questions.length} questions, ${problems} ambiguous names)`);
process.exitCode = problems ? 1 : 0;
