"""Run this after changing anything in js/, css/, media/reel* or media/share.jpg, before uploading.

  python3 tools/stamp.py

It puts a version tag on those files in index.html, so visitors never get a new page with an old saved file."""
import glob, hashlib, os, re

site = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')


def stamp(site=site):
    h = hashlib.sha1()
    for f in sorted(x for p in ('js/*.js', 'css/*.css', 'media/reel*', 'media/share.jpg') for x in glob.glob(os.path.join(site, p))):
        h.update(open(f, 'rb').read())
    v, page = h.hexdigest()[:8], os.path.join(site, 'index.html')
    src = open(page, encoding='utf-8').read()
    new, n = re.subn(r'((?:css/site\.css|js/\w+\.js|media/share\.jpg))(?:\?v=\w+)?(?=")', rf'\1?v={v}', src)
    if n < 5: raise SystemExit('index.html does not look right, so nothing was changed.')
    if new != src: open(page, 'w', encoding='utf-8').write(new)
    return v


if __name__ == '__main__': print('Version', stamp())
