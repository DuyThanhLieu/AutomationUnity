#!/bin/bash
sample_lines=$(awk 'NR % 6 == 0' /tmp/singles_list.txt)
> /tmp/tournament_stats_results2.txt

while IFS='|' read -r event_id comp status home_id home_name away_id away_name; do
  resp=$(curl -s "https://api.uni-score.com/api/v2/tennis/event/${event_id}/home/${home_id}/away/${away_id}/tournament-stats?language=en-GB")
  data_val=$(echo "$resp" | python3 -c "import json,sys
try:
    d=json.load(sys.stdin)
    print('NULL' if d.get('data') is None else ('EMPTY' if not d.get('data') else 'HAS_DATA'))
except Exception as e:
    print('ERR')")
  echo "${event_id}|${comp}|${home_name} vs ${away_name}|${data_val}" >> /tmp/tournament_stats_results2.txt
done <<< "$sample_lines"

cat /tmp/tournament_stats_results2.txt
echo "---"
awk -F'|' '{c[$4]++} END {for (k in c) print k, c[k]}' /tmp/tournament_stats_results2.txt
