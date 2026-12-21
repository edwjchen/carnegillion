(() => {
  'use strict';

  const ROUNDS = 7;
  const TRIES = 2;
  // An answer's tier comes from its rarity: the percentage of players expected to give it.
  const TIERS = [
    { key: 'legendary', name: 'Legendary', below: 3 },
    { key: 'rare', name: 'Rare', below: 10 },
    { key: 'uncommon', name: 'Uncommon', below: 25 },
    { key: 'common', name: 'Common', below: Infinity },
  ];
  const SHARE_MARK = { legendary: '🟨', rare: '🟦', uncommon: '🟩', common: '⬜', miss: '⬛' };

  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);

  const tierFor = (pct) => TIERS.find((t) => pct < t.below);
  const pointsFor = (pct) => Math.max(1, Math.round(100 - pct));

  function normalize(s) {
    return s
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/&/g, ' and ')
      .replace(/[^a-z0-9 ]/g, ' ')
      .replace(/\b(the|a|an)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function editDistance(a, b) {
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const row = [i];
      for (let j = 1; j <= b.length; j++) {
        row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = row;
    }
    return prev[b.length];
  }

  // Returns the index of the matched answer, or -1. Exact matches win; otherwise
  // a small typo is forgiven when it points at exactly one answer.
  function matchAnswer(question, guess) {
    const g = normalize(guess);
    if (!g) return -1;
    let best = -1;
    let bestDist = Infinity;
    let tied = false;
    for (let i = 0; i < question.answers.length; i++) {
      const a = question.answers[i];
      for (const name of [a.text, ...(a.aliases || [])]) {
        const n = normalize(name);
        if (n === g) return i;
        // Numbers must be exact: 15-112 and 15-122 are different courses.
        const allowed = /\d/.test(n) ? 0 : n.length >= 9 ? 2 : n.length >= 5 ? 1 : 0;
        const d = editDistance(g, n);
        if (d > allowed) continue;
        if (d < bestDist) { best = i; bestDist = d; tied = false; }
        else if (d === bestDist && best !== i) tied = true;
      }
    }
    return tied ? -1 : best;
  }

  // Everyone gets the same questions on the same day: the date seeds the shuffle.
  function todayKey() {
    const override = params.get('date');
    if (override && /^\d{4}-\d{2}-\d{2}$/.test(override)) return override;
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function seededRandom(seedText) {
    let h = 2166136261;
    for (const ch of seedText) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return () => {
      h = (h + 0x6d2b79f5) | 0;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pickQuestions(pool, dateKey) {
    const rand = seededRandom(dateKey);
    const order = pool.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order.slice(0, ROUNDS).map((i) => pool[i]);
  }

  const dateKey = todayKey();
  const storageKey = `carnegillion:v1:${dateKey}`;
  const questions = pickQuestions(window.QUESTIONS || [], dateKey);

  // results[i] is { answer: index into answers, or -1 for a miss }
  let results = [];
  let triesLeft = TRIES;

  if (params.has('reset')) localStorage.removeItem(storageKey);
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved) && saved.length <= questions.length) results = saved;
  } catch { /* start fresh */ }

  const save = () => localStorage.setItem(storageKey, JSON.stringify(results));

  function scored(i) {
    const idx = results[i].answer;
    if (idx < 0) return { text: 'No answer', points: 0, tier: { key: 'miss', name: 'Miss' } };
    const a = questions[i].answers[idx];
    return { text: a.text, pct: a.pct, points: pointsFor(a.pct), tier: tierFor(a.pct) };
  }

  const total = () => results.reduce((sum, _, i) => sum + scored(i).points, 0);

  function renderMeter() {
    const max = questions.length * 100;
    $('score').textContent = total();
    $('score-max').textContent = max;
    $('meter').style.setProperty('--progress', `${max ? (total() / max) * 100 : 0}%`);
  }

  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function renderReveal(i) {
    const q = questions[i];
    const r = scored(i);
    const result = $('result');
    result.dataset.tier = r.tier.key;
    result.replaceChildren(
      el('strong', r.points ? `${r.text}: +${r.points} points` : 'No points this round'),
      el('span', r.points ? `${r.tier.name}. About ${r.pct}% of players say this.` : 'Neither try matched an accepted answer.'),
    );

    const list = $('answers');
    list.replaceChildren();
    q.answers
      .map((a, idx) => ({ a, idx }))
      .sort((x, y) => y.a.pct - x.a.pct)
      .forEach(({ a, idx }) => {
        const li = el('li');
        li.dataset.tier = tierFor(a.pct).key;
        li.style.setProperty('--share', `${Math.max(a.pct, 1)}%`);
        if (idx === results[i].answer) li.classList.add('yours');
        li.append(el('span', a.text), el('span', `${a.pct}% · ${pointsFor(a.pct)} pts`));
        list.append(li);
      });

    $('answer').disabled = true;
    $('answer-form').querySelector('button').disabled = true;
    $('next').textContent = i + 1 < questions.length ? 'Next question' : 'See result';
    $('reveal').hidden = false;
    $('next').focus();
  }

  function renderRound() {
    const i = results.length;
    if (i >= questions.length) return renderSummary();
    triesLeft = TRIES;
    $('summary').hidden = true;
    $('round').hidden = false;
    $('reveal').hidden = true;
    const category = questions[i].category ? ` · ${questions[i].category}` : '';
    $('round-label').textContent = `Question ${i + 1} of ${questions.length}${category}`;
    $('prompt').textContent = questions[i].prompt;
    $('feedback').textContent = '';
    const input = $('answer');
    input.value = '';
    input.disabled = false;
    $('answer-form').querySelector('button').disabled = false;
    input.focus();
  }

  function renderSummary() {
    $('round').hidden = true;
    $('summary').hidden = false;
    $('final-score').textContent = total();
    const recap = $('recap');
    recap.replaceChildren();
    questions.forEach((q, i) => {
      const r = scored(i);
      const li = el('li');
      li.dataset.tier = r.tier.key;
      const left = el('span');
      left.append(el('span', q.prompt), document.createElement('br'), el('span', `${r.text} · ${r.tier.name}`, 'tier'));
      li.append(left, el('strong', `+${r.points}`));
      recap.append(li);
    });
  }

  function finishRound(answerIndex) {
    const i = results.length;
    results.push({ answer: answerIndex });
    save();
    renderMeter();
    renderReveal(i);
  }

  $('answer-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const i = results.length;
    const guess = $('answer').value;
    if (!guess.trim() || i >= questions.length) return;
    const idx = matchAnswer(questions[i], guess);
    if (idx >= 0) return finishRound(idx);
    triesLeft -= 1;
    if (triesLeft <= 0) return finishRound(-1);
    $('feedback').textContent = `Not on the list. ${triesLeft} try left.`;
    $('answer').select();
  });

  $('next').addEventListener('click', renderRound);

  $('share').addEventListener('click', async () => {
    const marks = questions.map((_, i) => SHARE_MARK[scored(i).tier.key]).join('');
    const text = `Carnegillion ${dateKey}\n${total()} points\n${marks}`;
    try {
      await navigator.clipboard.writeText(text);
      $('share-feedback').textContent = 'Copied.';
    } catch {
      $('share-feedback').textContent = text;
    }
  });

  $('dateline').textContent = new Date(`${dateKey}T12:00:00`).toLocaleDateString(undefined, {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  });

  renderMeter();
  if (!questions.length) {
    $('round').hidden = false;
    $('prompt').textContent = 'No questions yet. Add some to questions.js.';
    $('answer-form').hidden = true;
  } else {
    renderRound();
  }
})();
