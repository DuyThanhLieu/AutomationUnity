import json, sys

d = json.load(open(sys.argv[1]))
raw = d['data']['events']
matches = raw.split('!!')
results = []
for m in matches:
    parts = m.split('^')
    if len(parts) < 21:
        continue
    event_id = parts[0]
    comp_name = parts[4]
    status = parts[12]
    home_id = parts[14]
    home_name = parts[15]
    away_id = parts[19]
    away_name = parts[20]
    results.append((event_id, comp_name, status, home_id, home_name, away_id, away_name))

singles = [r for r in results if 'Singles' in r[1] and r[2] == 'ENDED']
for r in singles:
    print('|'.join(r))
