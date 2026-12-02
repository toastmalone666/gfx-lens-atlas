# GFX Lens Atlas

A searchable guide to lens coverage on Fujifilm GFX, adapted from Christian
Schnalzger's community lens-coverage compilation.

**[Use the app](https://toastmalone666.github.io/gfx-lens-atlas/)**

- Search 1,001 main lens entries and 56 focal-reducer reference combinations.
- Select full 4:3, panorama (source groups 1:3 / 24:65), or square coverage.
- Filter by maker, source lens type, prime/zoom/group, mentioned mount and focal length.
- Read original crop notes, general notes, source row and evidence links.
- Save lenses in your browser, compare up to three, and share a lens or filtered view.
- Download the complete JSON. No sign-in, backend, analytics or paid services.

## Run locally

Download or clone the repository and open `index.html` in a current browser.
The app is buildless, uses local assets, and works from a downloaded folder.
Alternatively:

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Open `http://127.0.0.1:8080`. Saved lenses stay in that browser and origin;
private browsing or disabled storage can prevent persistence. Filters and lens
links are encoded in the URL. Search `/` focuses the search field.

## What the ratings mean

| Source color | App rating | Source meaning |
| --- | --- | --- |
| Green | Good | No hard vignette; no or little smear; correctable soft vignette |
| Yellow | Soft vignette / smear | Strong soft vignette or edge smear |
| Orange | Limited zoom range | Full coverage only in part of the range |
| Red | Hard vignette | Prominent hard vignette |
| White / no color | Unrated | No rating provided |

Ratings come from **cell fills, including merged cells**, rather than an
automated interpretation of notes. Notes may qualify or contradict a color.
Some green-rated circular fisheyes leave black corners. Read the report.
Coverage does not establish adapter availability, physical compatibility,
infinity focus or autofocus. Mounts are shown only when explicitly recognized
in a lens label. Different versions can share one source entry.

The 56 rows in the supplemental 0.71× focal-reducer section do **not** have
coverage ratings. Their aperture/result columns are never treated as ratings.
Some aperture cells in that section were converted to dates in the supplied
file; the raw cells are preserved, and ambiguous aperture values are not used.

Maker extraction and zero normalization are navigation aids. Original names and
wording remain available. Focal ranges overlap the chosen range; discrete
multi-focal and grouped entries match only their listed focal points.

## Data provenance

Imported on **2 December 2026**, from the supplied workbook's
`Yes, FF lenses on GFX` worksheet. This is the import date, not a claimed source
update date. Main rows: 31–1033, excluding blank/text-only separators.
Supplemental rows: 1051–1106. The workbook's hash, credit, introductory notes,
original nonempty lens cells and source coordinates are in `data/lenses.json`.
The source file itself is not included.

Coverage research © **Christian Schnalzger, 2026**, with community reports.
[Compiler's website](https://christianschnalzger.de) ·
[Reference tables](https://drive.google.com/drive/folders/1aJ5F8XM6t5AK4bydthcDoiwhsh5CUx3N)

**Code: MIT. Imported compilation: existing rights retained, no open-data
license supplied.** See [DATA_RIGHTS.md](DATA_RIGHTS.md).

## Contribute

[Report a lens observation](https://github.com/toastmalone666/gfx-lens-atlas/issues/new/choose)
with the exact lens version, adapter, GFX body, crop, aperture, focus distance,
and sample images or a public reference. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Development

The application has no runtime or build dependencies. Node.js 20+ runs the tests:

```sh
npm test
```

`core.js` owns filtering and normalization. `app.js` owns the interface.
`data/lenses.json` is the readable data source; `data/lenses.js` is a generated
copy for offline file access. After editing JSON, regenerate it with:

```sh
npm run sync-data
```

To recreate the original import (requires Python and `openpyxl`):

```sh
python3 -m pip install -r scripts/requirements.txt
python3 scripts/import_workbook.py /path/to/source.xlsx
npm test
```

Reimporting replaces the dataset, including subsequent manual corrections.
The importer checks the expected worksheet and counts so a changed workbook
layout fails visibly. Review the diff before publishing a new import.

## Hosting

GitHub Pages serves the repository root on `main`. The `.nojekyll` file keeps it
as plain static content. Pushes to `main` update the public app. There is no
server, database, account or subscription to maintain. GitHub's normal Pages
service limits apply. A CI workflow validates tests for pushes and pull requests.
