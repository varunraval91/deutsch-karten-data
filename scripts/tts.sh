#!/usr/bin/env bash
# Makes pronunciation MP3s with Piper (German "Thorsten" voice) for every word in data/words.json
# that does not have one yet. Nouns are always spoken with their article ("das Fahrrad").
#   audio/<id>.mp3     the word (nouns with their article, e.g. "der Bahnhof")
#   audio/<id>-ex.mp3  example sentence 1   (Thorsten)
#   audio/<id>-ex2.mp3 example sentence 2   (Thorsten)
#   audio/<id>-ex3.mp3 example sentence 3   (voice "eva" in words.json = female Eva)
# Needs: python3 + pip install piper-tts, ffmpeg, node. Runs inside the GitHub Action.
set -euo pipefail
cd "$(dirname "$0")/.."

VOICE=de_DE-thorsten-medium      # default voice (male)
EVA=de_DE-eva_k-x_low             # female voice for examples marked "voice": "eva"
MODEL_DIR=.piper
mkdir -p "$MODEL_DIR" audio
get_voice() {   # name, Hugging Face folder
  if [ ! -f "$MODEL_DIR/$1.onnx" ]; then
    base="https://huggingface.co/rhasspy/piper-voices/resolve/main/de/de_DE/$2"
    curl -sSfL -o "$MODEL_DIR/$1.onnx" "$base/$1.onnx"
    curl -sSfL -o "$MODEL_DIR/$1.onnx.json" "$base/$1.onnx.json"
  fi
}
get_voice "$VOICE" thorsten/medium
get_voice "$EVA" eva_k/x_low

# Print "file<TAB>voice<TAB>text" lines for everything that still needs audio.
node -e '
const fs=require("fs");
const words=JSON.parse(fs.readFileSync("data/words.json","utf8"));
for (const w of words) {
  const say = (file, voice, text) => { if (text && !fs.existsSync("audio/"+file)) console.log(file+"\t"+voice+"\t"+text); };
  say(w.id+".mp3", "main", w.art ? w.art+" "+w.de : w.de);
  const ex = w.ex || (w.exDe ? [{ de: w.exDe }] : []);
  ex.forEach((e, i) => say(w.id+"-ex"+(i ? i+1 : "")+".mp3", e.voice === "eva" ? "eva" : "main", e.de));
}' > /tmp/todo.tsv

made=0
while IFS=$'\t' read -r file voice text; do
  out="audio/$file"; model="$VOICE"; [ "$voice" = "eva" ] && model="$EVA"
  echo "$text" | piper --model "$MODEL_DIR/$model.onnx" --output_file /tmp/tts.wav >/dev/null 2>&1
  # 44.1 kHz stereo MPEG-1: the 2015 TV cannot play 22 kHz MPEG-2 MP3s.
  ffmpeg -loglevel error -y -i /tmp/tts.wav -ac 2 -ar 44100 -b:a 64k "$out"
  made=$((made+1))
done < /tmp/todo.tsv
echo "Piper made $made new audio files."
