// Moves data/today.json to the next ready-made batch, once per day after 06:00 Berlin time.
// GitHub cron runs in UTC, so the workflow fires at 04:00 and 05:00 UTC; this script only
// acts the first time it runs on a new Berlin day at/after 06:00 (works in summer and winter).
// When every batch has been used, it reshuffles all words into new batches.
// Usage: node scripts/advance.js [--force]
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const force = process.argv.includes('--force');

const parts = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false
}).formatToParts(new Date()).reduce((o, p) => (o[p.type] = p.value, o), {});
const berlinDate = `${parts.year}-${parts.month}-${parts.day}`;
const berlinHour = Number(parts.hour);

const todayPath = path.join(ROOT, 'data/today.json');
const today = fs.existsSync(todayPath) ? JSON.parse(fs.readFileSync(todayPath, 'utf8')) : { batch: 0, date: '' };

if (!force && (today.date === berlinDate || berlinHour < 6)) {
  console.log(`Nothing to do (Berlin ${berlinDate} ${berlinHour}h, current batch ${today.batch} from ${today.date}).`);
  process.exit(0);
}

let index = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/index.json'), 'utf8'));
let next = today.batch + 1;
if (next > index.count && index.mode === 'plan') {
  // Tutor mode: never reshuffle; stay on the last set until the tutor plans more.
  console.warn('Tutor plan has no set left; keeping set ' + index.count + '.');
  next = index.count;
} else if (next > index.count) {
  execFileSync('node', [path.join(__dirname, 'build-batches.js'), berlinDate], { stdio: 'inherit' });
  index = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/index.json'), 'utf8'));
  next = 1;
}

fs.writeFileSync(todayPath, JSON.stringify({ batch: next, count: index.count, date: berlinDate }, null, 1));
console.log(`Today (${berlinDate}) = batch ${next} of ${index.count}.`);
