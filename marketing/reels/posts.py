# python3 posts.py clips/<file>-posts.json <full commit sha with the videos> <video folder>
# REELS_BANNED: a regular expression with the names that must never appear. slot "evening" goes out at 19:07, the rest at 13:07.
# Checks the captions and prints the rows for the n8n data table pride_reels_posts.
import os, sys, json, re, pathlib
src, sha, folder = sys.argv[1:]
BAN = {'Cyrillic': r'[\u0400-\u04FF]', 'name or company': os.environ['REELS_BANNED'], 'coin talk': r'crypto|token|airdrop|invest|price|ethereum', 'promise': r'guarante', 'ownership claim': r'queer[- ](run|owned)|lgbtq?\+?[- ]owned'}
assert re.fullmatch(r'[0-9a-f]{40}', sha), 'full commit sha needed'
here = pathlib.Path(__file__).parent; rows = []
for i, p in enumerate(json.load(open(src, encoding='utf8'))):
    bad = [k for k, rx in BAN.items() if re.search(rx, p['text'], re.I)]
    assert not bad, (p['clip'], bad); assert len(p['text']) <= 500 and re.fullmatch(r'[^.&]{1,50}', p['tag']), p['clip']
    assert (here/folder/f"{p['clip']}.mp4").exists(), p['clip']
    rows.append(dict(sort=int(p['due'].replace('-', '')) + (.5 if p.get('slot') == 'evening' else 0), topic=f"{p['due']}-{p['clip']}", due=p['due'], status='queued', text=p['text'], topic_tag=p['tag'],
        video_url=f"https://cdn.jsdelivr.net/gh/AI-Byte-Consult-Ltd/pride-australia@{sha}/marketing/reels/{folder}/{p['clip']}.mp4"))
print(json.dumps(rows, ensure_ascii=False, indent=1))
