# Contributing

Issues and pull requests are welcome. Please identify a specific observation
rather than declaring a lens universally compatible with GFX.

For a lens report, include the source row shown in the app, exact lens version
and mount, adapter, GFX camera, crop, aperture, focus distance, any physical
modifications, and sample images or a public reference. Describe hard vignette,
soft vignette and corner smear separately. State uncertainty or sample variation.

For data corrections, edit `data/lenses.json`, retaining the original
`sourceCells`, `originalName` and `sourceRow` as provenance. Add the correction
and supporting reference to the visible notes, clearly distinguishing a later
report from the original source. A changed rating should say why it changed.
New entries need a unique stable ID and documented provenance. Never claim that
an image-coverage rating establishes adapter compatibility or autofocus.

After changes:

```sh
npm run sync-data
npm test
```

For interface changes, verify search, crop filters, detail dialogs, saved lenses,
comparison and narrow-screen layout. The app should keep working without a
backend, third-party scripts or a build step.

Contribute only material you have the right to share. Application code is MIT
licensed. Imported compilation rights are described in `DATA_RIGHTS.md`.
