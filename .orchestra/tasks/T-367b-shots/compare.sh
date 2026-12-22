#!/bin/sh
# compare.sh <mp4> <outpng> [times...]
FF=/c/repo/ifc-latest/node_modules/ffmpeg-static/ffmpeg.exe
MP4=$1; OUT=$2; shift 2
REF=/c/repo/ifc/.orchestra/tasks/T-360-photo3d-refs/v1
D=$(mktemp -d)
i=0
for t in "$@"; do i=$((i+1)); $FF -loglevel error -y -ss $t -i "$MP4" -frames:v 1 -vf scale=270:480 $D/o$i.png; done
j=0; for f in f01 f02 f03 f05 f07 f11; do j=$((j+1)); $FF -loglevel error -y -i $REF/$f.jpg -vf "scale=270:480:force_original_aspect_ratio=decrease,pad=270:480:(ow-iw)/2:(oh-ih)/2" $D/r$j.png; done
$FF -loglevel error -y -i $D/r1.png -i $D/r2.png -i $D/r3.png -i $D/r4.png -i $D/r5.png -i $D/r6.png -i $D/o1.png -i $D/o2.png -i $D/o3.png -i $D/o4.png -i $D/o5.png -i $D/o6.png -filter_complex "[0][1][2][3][4][5]hstack=6[t];[6][7][8][9][10][11]hstack=6[b];[t][b]vstack" "$OUT"
rm -rf $D
