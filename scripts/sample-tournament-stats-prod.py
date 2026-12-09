import json
import urllib.request
import concurrent.futures

lines = [l.strip() for l in open('/tmp/singles_list.txt') if l.strip()]
# sample every 6th
sample = lines[::6]

def check(line):
    event_id, comp, status, home_id, home_name, away_id, away_name = line.split('|')
    url = f"https://api.uni-score.com/api/v2/tennis/event/{event_id}/home/{home_id}/away/{away_id}/tournament-stats?language=en-GB"
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'curl/8.0'})
        with urllib.request.urlopen(req, timeout=10) as r:
            d = json.loads(r.read())
            if d.get('data') is None:
                status_result = 'NULL'
            elif not d.get('data'):
                status_result = 'EMPTY'
            else:
                status_result = 'HAS_DATA'
    except Exception as e:
        status_result = f'ERROR:{e}'
    return (event_id, comp, f"{home_name} vs {away_name}", status_result)

results = []
with concurrent.futures.ThreadPoolExecutor(max_workers=10) as ex:
    for r in ex.map(check, sample):
        results.append(r)
        print('|'.join(r))

has = sum(1 for r in results if r[3] == 'HAS_DATA')
null = sum(1 for r in results if r[3] == 'NULL')
other = len(results) - has - null
print(f"\nTOTAL={len(results)} HAS_DATA={has} NULL={null} OTHER={other}")
