"""Add a film to the site.

  python3 tools/add_film.py "/path/to/film.mov" --title "Film title" --client "Brand" --date 2027-01-15

Add --qatar for work made in Qatar: those films come first on the site.
Optional: --id short-name   --ml "Malayalam title"   --poster 12.5 (second to use as the still)
Needs ffmpeg. Makes the web video, stills, colour strip and skim sheet, then adds the film to js/films.js."""
import argparse, json, math, os, re, subprocess
from stamp import stamp

a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
a.add_argument('file')
a.add_argument('--title', required=True)
a.add_argument('--client', required=True)
a.add_argument('--date', required=True)
a.add_argument('--id')
a.add_argument('--ml', default='')
a.add_argument('--poster', type=float)
a.add_argument('--qatar', action='store_true')
a.add_argument('--site', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
a = a.parse_args()

if not re.fullmatch(r'\d{4}-\d\d-\d\d', a.date): raise SystemExit('--date must look like 2027-01-15')
s = a.id or re.sub(r'[^a-z0-9]+', '-', a.title.lower()).strip('-')
if not re.fullmatch(r'[a-z0-9-]+', s): raise SystemExit('Give a short --id using a-z, 0-9 and dashes')

js = os.path.join(a.site, 'js/films.js')
src = open(js, encoding='utf-8').read()
head, body, tail = re.fullmatch(r'(.*?window\.FILMS = \[\n)(.*?)(\n\];.*)', src, re.S).groups()
rows = [json.loads(line.strip().rstrip(',')) for line in body.split('\n')]
if any(r['id'] == s for r in rows): raise SystemExit(f'"{s}" is already on the site. Choose another --id.')

M = os.path.join(a.site, 'media')
p = f'{M}/films/{s}.mp4'
for d in ('films', 'strips', 'skim', 'posters'): os.makedirs(f'{M}/{d}', exist_ok=True)


def ff(*x, **k):
    return subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', *map(str, x)], check=True, **k)


print('Making the web video (this is the slow part)...')
ff('-i', a.file, '-map', '0:v:0', '-map', '0:a:0?',
   '-vf', "scale='if(gte(iw,ih),1920,1080)':-2:flags=lanczos:out_range=tv,format=yuv420p",
   '-c:v', 'libx264', '-preset', 'medium', '-crf', 23, '-maxrate', '4500k', '-bufsize', '9000k', '-g', 100,
   '-c:a', 'aac', '-b:a', '160k', '-ac', 2, '-movflags', '+faststart', '-y', p)

j = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
                               'stream=width,height:format=duration', '-of', 'json', p],
                              capture_output=True, text=True, check=True).stdout)
w, h, d = j['streams'][0]['width'], j['streams'][0]['height'], float(j['format']['duration'])
n, tall = math.ceil(d), h > w
tw, th = (270, 480) if tall else (480, 2 * round(480 * h / w / 2))

print('Making the colour strip, skim sheet and stills...')
raw = ff('-i', p, '-an', '-filter_complex',
         f"[0:v]split=3[a][b][c];"
         f"[a]fps=600/{d},scale=64:48:flags=area,scale=1:48:flags=area,format=yuv444p,eq=saturation=1.6:contrast=1.06,tile=600x1[s];"
         f"[b]fps=1:start_time=0:round=near,scale={tw}:{th}:flags=area,tile=10x{math.ceil(n / 10)}:nb_frames={n}[k];"
         f"[c]fps=1:start_time=0:round=near,scale=32:18:flags=area,scale=1:1:flags=area,format=rgb24[v]",
         '-map', '[s]', '-frames:v', 1, '-c:v', 'libwebp', '-quality', 92, '-y', f'{M}/strips/{s}.webp',
         '-map', '[k]', '-frames:v', 1, '-c:v', 'libwebp', '-quality', 62, '-y', f'{M}/skim/{s}.webp',
         '-map', '[v]', '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1', stdout=subprocess.PIPE).stdout

t = min(a.poster if a.poster is not None else d / 3, d - .1)
for name, width in ((s, 1080 if tall else 1600), (s + '-s', 480 if tall else 720)):
    ff('-ss', t, '-i', p, '-frames:v', 1, '-vf', f'scale={width}:-2:flags=lanczos',
       '-c:v', 'libwebp', '-quality', 80, '-y', f'{M}/posters/{name}.webp')

c = [raw[i:i + 3].hex() for i in range(0, len(raw), 3)][:n]
c += c[-1:] * (n - len(c))
rows.append(dict(id=s, **({'qatar': 1} if a.qatar else {}), title=a.title, ml=a.ml, client=a.client, date=a.date,
                 w=w, h=h, d=round(d, 2), n=n, tw=tw, th=th, c=''.join(c)))
rows.sort(key=lambda r: r['date'])
with open(js, 'w', encoding='utf-8') as f:
    f.write(head + ',\n'.join('  ' + json.dumps(r, ensure_ascii=False) for r in rows) + tail)
stamp(a.site)
print(f'Added "{a.title}". {len(rows)} films on the site.')
