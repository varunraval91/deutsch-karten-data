// Builds ready-made word sets ("batches") from data/words.json.
// Usage: node scripts/build-batches.js [seed]
// - Shuffles all words with a seed (same seed = same order), splits into batches of BATCH_SIZE.
// - Marks words that have audio/<id>.mp3 with audio: true.
// - Writes data/batches/0001.json ... and data/index.json.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const BATCH_SIZE = Number(process.env.BATCH_SIZE || 10);
const seed = process.argv[2] || 'start';

function rng(seedStr) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) { h ^= seedStr.charCodeAt(i); h = Math.imul(h, 16777619); }
  return function () {
    h += 0x6D2B79F5; let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const words = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/words.json'), 'utf8'));
const planPath = path.join(ROOT, 'data/plan.json');
const withAudio = w => {
  const o = Object.assign({}, w);
  if (fs.existsSync(path.join(ROOT, 'audio', w.id + '.mp3'))) o.audio = true;
  if (fs.existsSync(path.join(ROOT, 'audio', w.id + '-ex.mp3'))) o.audioEx = true;
  // ex[i].audio: sentence i has an MP3 (<id>-ex.mp3, -ex2.mp3, -ex3.mp3)
  if (w.ex) o.ex = w.ex.map((e, i) => Object.assign({}, e, fs.existsSync(path.join(ROOT, 'audio', w.id + '-ex' + (i ? i + 1 : '') + '.mp3')) ? { audio: true } : {}));
  return o;
};

// Tutor mode: data/plan.json lists the sets in order (written by the tutor agent).
if (fs.existsSync(planPath)) {
  const plan = JSON.parse(fs.readFileSync(planPath, 'utf8'));
  const byId = {}; for (const w of words) byId[w.id] = w;
  const dir = path.join(ROOT, 'data/batches');
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.json')) fs.unlinkSync(path.join(dir, f));
  plan.sets.forEach((s, i) => {
    const missing = s.ids.filter(id => !byId[id]);
    if (missing.length) console.warn('Set ' + (i + 1) + ': unknown ids ' + missing.join(', '));
    const list = s.ids.filter(id => byId[id]).map(id => withAudio(byId[id]));
    fs.writeFileSync(path.join(dir, String(i + 1).padStart(4, '0') + '.json'),
      JSON.stringify({ batch: i + 1, theme: s.theme || '', exam: !!s.exam, words: list }));
  });
  fs.writeFileSync(path.join(ROOT, 'data/index.json'), JSON.stringify({ count: plan.sets.length, mode: 'plan',
    words: words.length, built: new Date().toISOString() }, null, 1));
  console.log('Built ' + plan.sets.length + ' planned sets from ' + words.length + ' words.');
  process.exit(0);
}

const rand = rng(seed);
const list = words.slice();
for (let i = list.length - 1; i > 0; i--) {
  const j = Math.floor(rand() * (i + 1));
  [list[i], list[j]] = [list[j], list[i]];
}

const batchDir = path.join(ROOT, 'data/batches');
fs.mkdirSync(batchDir, { recursive: true });
for (const f of fs.readdirSync(batchDir)) if (f.endsWith('.json')) fs.unlinkSync(path.join(batchDir, f));

let count = 0;
for (let i = 0; i < list.length; i += BATCH_SIZE) {
  count++;
  const batch = list.slice(i, i + BATCH_SIZE).map(w => {
    const o = Object.assign({}, w);
    if (fs.existsSync(path.join(ROOT, 'audio', w.id + '.mp3'))) o.audio = true;
    if (fs.existsSync(path.join(ROOT, 'audio', w.id + '-ex.mp3'))) o.audioEx = true;
    return o;
  });
  const name = String(count).padStart(4, '0') + '.json';
  fs.writeFileSync(path.join(batchDir, name), JSON.stringify({ batch: count, words: batch }));
}

fs.writeFileSync(path.join(ROOT, 'data/index.json'),
  JSON.stringify({ count, batchSize: BATCH_SIZE, words: words.length, seed, built: new Date().toISOString() }, null, 1));
console.log(`Built ${count} batches of up to ${BATCH_SIZE} from ${words.length} words (seed ${seed}).`);
