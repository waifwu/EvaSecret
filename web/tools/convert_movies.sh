#!/bin/zsh
# Converts the movies the script plays, and those of Cut Content (MOVIES in web/js/cut-words.js), from .SFD (MPEG-2 + ADX) to MP4, which
# browsers can play.
# Usage: convert_movies.sh <folder with .SFD files> <script text> <output folder>
set -e; src=$1; txt=$2; out=$3; mkdir -p "$out"
cut=$(node --input-type=module -e 'const { MOVIES } = await import(process.argv[1]); console.log(MOVIES.map(m => m[0]).join("\n"))' "file://${${0:A:h}// /%20}/../js/cut-words.js")
for n in $( (grep -o 'movie/[0-9A-Za-z_]*\.sfd' "$txt" | sed 's:movie/::; s:\.sfd::'; echo "$cut") | tr a-z A-Z | sort -u); do
  [[ -f "$out/$n.mp4" ]] && continue
  ffmpeg -v error -nostdin -i "$src/$n.SFD" -vf setsar=1 -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -c:a aac -b:a 160k -movflags +faststart -f mp4 "$out/$n.part"
  mv "$out/$n.part" "$out/$n.mp4"; echo "$n"
done
# The title screen's moving sea, played by the program itself: a silent loop, tinted dark blue the way the program draws it.
[[ -f "$out/RTT2.mp4" ]] || ffmpeg -v error -nostdin -i "$src/RTT2.SFD" -an -vf "lutrgb=r=0:g=0:b=val*0.4,setsar=1" -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -movflags +faststart -y "$out/RTT2.mp4"
echo finished
