"""Run before publishing: gives every game file a new address when anything changed, so an Xbox never mixes old and new files.
Usage: python tools/stamp.py   (prints the version, which also sits in index.html)"""
import hashlib, json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); J = os.path.join(ROOT, 'js'); names = sorted(f for f in os.listdir(J) if f.endswith('.js'))
v = hashlib.sha256(b''.join(open(os.path.join(J, f), 'rb').read().replace(b'\r\n', b'\n') for f in names)).hexdigest()[:8]
I = os.path.join(ROOT, 'index.html'); s = open(I, encoding='utf8').read(); s = re.sub(r'<script type="importmap">.*?</script>\n', '', s, flags=re.S)
s = re.sub(r'<script type="module" src="js/main\.js[^"]*"></script>', '<script type="importmap">' + json.dumps({'imports': {f'./js/{f}': f'./js/{f}?v={v}' for f in names}}) + f'</script>\n<script type="module" src="js/main.js?v={v}"></script>', s)
open(I, 'w', encoding='utf8', newline='\n').write(s); print(v)
