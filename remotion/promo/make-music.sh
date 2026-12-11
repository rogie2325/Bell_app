#!/usr/bin/env bash
# Builds audio/bed-promo.m4a (22s) and audio/bed-saas.m4a (39s): a warm pad,
# a soft pulse and a riser. Pure ffmpeg synthesis, no licensed music.
set -euo pipefail
cd "$(dirname "$0")"
make() { # name seconds bpm
  local out=$1 D=$2 BPM=$3 T; T=$(mktemp -d)
  ffmpeg -v error -y \
   -f lavfi -i "sine=f=65.41:d=$D" -f lavfi -i "sine=f=130.81:d=$D" -f lavfi -i "sine=f=196:d=$D" -f lavfi -i "sine=f=246.94:d=$D" -f lavfi -i "sine=f=329.63:d=$D" -f lavfi -i "sine=f=392:d=$D" \
   -filter_complex "[0]volume=0.45[a];[1]volume=0.3,tremolo=f=0.2:d=0.4[b];[2]volume=0.2,tremolo=f=0.13:d=0.6[c];[3]volume=0.14,tremolo=f=0.17:d=0.7[d];[4]volume=0.08,tremolo=f=0.23:d=0.8[e];[5]volume=0.05,tremolo=f=0.31:d=0.8[g];[a][b][c][d][e][g]amix=inputs=6:normalize=0,lowpass=f=1400,aecho=0.8:0.6:280|560:0.3|0.2,volume=0.85,afade=t=in:d=2,afade=t=out:st=$(echo "$D-2.5" | bc):d=2.5[pad]" -map "[pad]" -ar 48000 $T/pad.wav
  ffmpeg -v error -y -f lavfi -i "aevalsrc='sin(2*PI*(48+70*exp(-t*28))*t)*exp(-t*8)':d=0.5:s=48000" $T/kick.wav
  ffmpeg -v error -y -f lavfi -i "anoisesrc=d=0.08:c=white:a=0.5,highpass=f=6000,afade=t=out:d=0.08" -ar 48000 $T/hat.wav
  local BEATS; BEATS=$(python3 -c "
b=[];t=3.0;s=60/$BPM
while t<$D-3: b.append(t); t+=s
print(' '.join(str(int(x*1000)) for x in b))")
  local ins="" filt="" mix="" i=1
  for ms in $BEATS; do
    ins="$ins -i $T/kick.wav -i $T/hat.wav"
    local h=$((ms + 30000 / BPM))
    filt="$filt[$i]adelay=$ms|$ms,volume=0.5[k$i];[$((i+1))]adelay=$h|$h,volume=0.18[h$i];"; mix="$mix[k$i][h$i]"; i=$((i+2))
  done
  local n=$(( (i-1) ))
  ffmpeg -v error -y -i $T/pad.wav $ins -filter_complex "$filt[0]${mix}amix=inputs=$((n+1)):normalize=0,alimiter=limit=0.8,atrim=0:$D" -c:a aac -b:a 160k "audio/$out"
  rm -rf "$T"
}
make bed-promo.m4a 22 112
make bed-saas.m4a 39 96
