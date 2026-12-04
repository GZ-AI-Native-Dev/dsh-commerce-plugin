#!/bin/bash
# 每镜窗口的平均/峰值响度，用于区分真实口播与静音窗的 whisper 幻觉
V=outputs/final.mp4
while read -r name start len; do
  printf '%-28s ' "$name (${start}s +${len}s)"
  ffmpeg -v info -ss "$start" -t "$len" -i "$V" -vn -af volumedetect -f null - 2>&1 | grep -E "mean_volume|max_volume" | sed 's/.*\] //' | tr '\n' ' '
  echo
done
