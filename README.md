# Deutsch Karten: data

Word sets, audio and automation for the **Deutsch Karten** TV app (Samsung Tizen).
The TV reads these files straight from GitHub (raw), so this repo must be **public**.

## Layout
```
data/words.json          every word (id, lvl, art, de, extra, en, exDe, exEn, irr)
data/batches/0001.json   ready-made sets (shuffled, BATCH_SIZE words each)
data/index.json          how many sets exist
data/today.json          which set is today's  ← moved on daily at 06:00 Berlin
audio/<id>.mp3           pronunciation of the word (real recording or Piper)
audio/<id>-ex.mp3        example sentence (Piper)
scripts/                 build-batches.js · advance.js · tts.sh
.github/workflows/       daily.yml (06:00) · build.yml (audio + sets)
```

## How it runs
| What | When | Cost |
|---|---|---|
| `daily.yml` moves `today.json` on to the next set (reshuffles after the last one) | every day 06:00 Berlin | free (GitHub Action) |
| `build.yml` makes missing MP3s with **Piper** (German Thorsten voice) and rebuilds the sets | when `words.json` changes, Sundays, or by hand | free |
| Claude agent adds new words to `words.json` | later: weekly scheduled task | plan usage, once a week |

On the TV: on start it loads today's set. The **red key** loads the next set at once, using
`today + 1, +2 …`, which starts again from today's set each new day. If there's no internet, it
shows the last set it saved, or the built-in words.

## Run locally
```
node scripts/build-batches.js start     # rebuild sets
node scripts/advance.js --force         # next set now
```
