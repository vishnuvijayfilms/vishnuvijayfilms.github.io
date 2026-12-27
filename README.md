# Vishnu Vijay, portfolio site

Open `index.html` in a browser, or run a proper local preview:

```bash
python3 tools/serve.py
```

then go to http://localhost:4327

## Change things

| What | Where |
|---|---|
| Email, WhatsApp, Instagram | `js/contact.js` |
| Film titles, brands, dates | `js/films.js` |
| The selected films and their text | `index.html` |
| Opening reel | `media/reel.mp4` (wide) and `media/reel-tall.mp4` (phones), plus the shot list `REEL` at the end of `js/films.js` |

## Add a film

```bash
python3 tools/add_film.py "/path/to/film.mov" --title "Film title" --client "Brand" --date 2027-01-15 --poster 12
```

This makes the web video, stills, colour strip and skim sheet, and adds the film to the page. Add `--qatar` for work made in Qatar: those films come first, then everything else, each from newest to oldest. The counts on the front page update themselves. It needs ffmpeg.

## Link to one film

Every film has its own address, for example https://vishnuvijayfilms.github.io/#film=late-night-guest.

## Put changes online

The site is published from this folder with GitHub Pages at https://vishnuvijayfilms.github.io/. After changing something:

```bash
python3 tools/stamp.py && git add -A && git commit -m "Update site" && git push
```

The live site updates within about 10 minutes. Limits: 1 GB for the whole site (it is about 650 MB now), 100 MB for one file, and about 100 GB of viewing a month.
