#!/usr/bin/env bash
# Makes pronunciation MP3s with Piper (German "Thorsten" voice) for every word in data/words.json
# that does not have one yet. Nouns are always spoken with their article ("das Fahrrad").
#   audio/<id>.mp3     the word (nouns with their article, e.g. "der Bahnhof")
#   audio/<id>-ex.mp3  the German example sentence
# Needs: python3 + pip install piper-tts, ffmpeg, node. Runs inside the GitHub Action.
set -euo pipefail
cd "$(dirname "$0")/.."

VOICE=de_DE-thorsten-medium
MODEL_DIR=.piper
mkdir -p "$MODEL_DIR" audio
if [ ! -f "$MODEL_DIR/$VOICE.onnx" ]; then
  base="https://huggingface.co/rhasspy/piper-voices/resolve/main/de/de_DE/thorsten/medium"
  curl -sSfL -o "$MODEL_DIR/$VOICE.onnx" "$base/$VOICE.onnx"
  curl -sSfL -o "$MODEL_DIR/$VOICE.onnx.json" "$base/$VOICE.onnx.json"
fi

# Print "id<TAB>kind<TAB>text" lines for everything that still needs audio.
node -e '
const fs=require("fs");
const words=JSON.parse(fs.readFileSync("data/words.json","utf8"));
for (const w of words) {
  if (!fs.existsSync("audio/"+w.id+".mp3")) console.log(w.id+"\tword\t"+(w.art? w.art+" "+w.de : w.de));
  if (w.exDe && !fs.existsSync("audio/"+w.id+"-ex.mp3")) console.log(w.id+"\tex\t"+w.exDe);
}' > /tmp/todo.tsv

made=0
while IFS=$'\t' read -r id kind text; do
  out="audio/$id.mp3"; [ "$kind" = "ex" ] && out="audio/$id-ex.mp3"
  echo "$text" | piper --model "$MODEL_DIR/$VOICE.onnx" --output_file /tmp/tts.wav >/dev/null 2>&1
  # 44.1 kHz stereo MPEG-1 (same as the Wikimedia files): the 2015 TV cannot play 22 kHz MPEG-2 MP3s.
  ffmpeg -loglevel error -y -i /tmp/tts.wav -ac 2 -ar 44100 -b:a 64k "$out"
  made=$((made+1))
done < /tmp/todo.tsv
echo "Piper made $made new audio files."
