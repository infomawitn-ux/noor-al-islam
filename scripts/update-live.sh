#!/usr/bin/env bash
# Finds the video id of the Makkah live stream and writes docs/live.json when it changed.
set -u
CHANNEL="UCos52azQNBgW63_9uDJoPDA"
FILE="docs/live.json"

html=$(curl -sL --max-time 30 -A "Mozilla/5.0" -H "Accept-Language: en" -b "CONSENT=YES+1" "https://www.youtube.com/channel/${CHANNEL}/live") || exit 0
# The live video is the id the channel's /live page mentions most often.
id=$(printf '%s' "$html" | grep -o '"videoId":"[A-Za-z0-9_-]\{11\}"' | sort | uniq -c | sort -rn | head -1 | grep -o '[A-Za-z0-9_-]\{11\}"$' | tr -d '"')
[ -n "$id" ] || { echo "no live video found, leaving $FILE as it is"; exit 0; }
printf '%s' "$html" | grep -q '"isLive":true\|"isLiveNow":true\|"style":"LIVE"' || { echo "page is not live, leaving $FILE as it is"; exit 0; }
code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${id}&format=json")
[ "$code" = "200" ] || { echo "video $id is not embeddable (oembed $code)"; exit 0; }

current=$(grep -o '"videoId":"[^"]*"' "$FILE" 2>/dev/null | head -1 | cut -d'"' -f4)
if [ "$id" = "$current" ]; then echo "unchanged: $id"; exit 0; fi
printf '{"videoId":"%s","updated":"%s"}\n' "$id" "$(date -u +%F)" > "$FILE"
echo "updated: $current -> $id"
