#!/bin/bash
v=outputs/final.mp4
for w in "0 3.2" "3.2 3.2" "6.4 4.8" "11.2 4.82"; do set -- $w; printf '%s+%ss: ' "$1" "$2"; ffmpeg -v info -ss "$1" -t "$2" -i "$v" -af volumedetect -vn -f null - 2>&1 | grep -E "mean_volume" | sed 's/.*mean_volume/mean/'
done
