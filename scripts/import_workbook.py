"""Read the supplied workbook without modifying it; preserve source meaning and cells."""
import argparse
import hashlib
import json
import re
from collections import Counter
from datetime import date, datetime
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parents[1]
STATUS = {"92D050": "good", "FFFF00": "soft", "FFC000": "limited", "FF3300": "hard"}
TYPES = {"99CCFF": "Full-frame SLR", "FFCCFF": "Full-frame rangefinder", "00FFFF": "Medium format / reference", "FF3FE8": "Projection"}
BRANDS = ["Voigtländer", "Schneider", "Zeiss", "Canon", "Nikon", "Sigma", "Laowa", "Samyang", "Tamron", "Leica", "TTartisans", "TTartisan", "7artisans", "7artisan", "Pentax", "Mamiya", "Minolta", "Olympus", "Olmypus", "Meyer", "Tokina", "Irix", "Nisi", "Hasselblad", "Fuji", "Dallmeyer", "Wollensak", "Kollmorgen", "Kodak", "Meopta", "Lomo", "Isco", "Bausch", "Astro", "Angenieux", "Konica", "Jupiter", "Helios", "Nikkor", "Rollei", "Noritar", "Rittron", "Zenza", "Kilfitt", "Buhl", "Perkin", "Hermagis", "Cooke", "Enna", "Vivitar", "Soligor", "Yashica", "Ricoh", "Chinon", "Cosina", "Mitakon", "Zhongyi", "Zenitar", "Petri", "Topcon", "Accua", "Old", "Oude", "IOR", "KP-35", "MC Rubinar"]


def text(value):
    if value is None:
        return ""
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value).strip()


def numeric_o(value):
    return re.sub(r"[0-9o]+(?:\.[0-9o]+)?", lambda m: m[0].replace("o", "0") if re.search(r"\d", m[0]) else m[0], value)


def color(cell):
    fill = cell.fill
    return fill.fgColor.rgb[-6:] if fill.patternType == "solid" and fill.fgColor.type == "rgb" else None


def parse_name(name):
    m = re.match(r"^([0-9o.]+(?:(?:-|,\s*)[0-9o.]+)*)\s+", name)
    if not m:
        raise ValueError(f"Unrecognized lens name: {name}")
    focal_text = numeric_o(m[1])
    focals = [float(x) for x in re.findall(r"\d+(?:\.\d+)?", focal_text)]
    rest = name[m.end():]
    ap = re.match(r"(T?[0-9o.]+(?:-[0-9o.]+)?)(?=\s)", rest)
    aperture = numeric_o(ap[1]) if ap else ""
    maker_part = rest[ap.end():].strip() if ap else rest
    hits = [(maker_part.lower().find(b.lower()), b) for b in BRANDS if b.lower() in maker_part.lower()]
    brand = min(hits)[1] if hits else re.split(r"\s|/", maker_part)[0]
    brand = {"TTartisans": "TTartisan", "7artisan": "7artisans", "Olmypus": "Olympus", "Olypmus": "Olympus", "Fuji": "Fujifilm", "Nikkor": "Nikon", "Old": "Old / Oude Delft", "Oude": "Old / Oude Delft", "MC Rubinar": "Rubinar", "Bausch": "Bausch & Lomb", "Astro": "Astro Berlin", "Zenza": "Bronica", "several": "Various / grouped", "Angenieux": "Angénieux"}.get(brand, brand)
    # A few labels contain approximate or multiple apertures before the maker.
    for token, label in [("Ikon Kinostar", "Ikon"), ("Benoist Berthiot", "Benoist Berthiot"), ("Busch Neokino", "Busch"), ("General Scientific", "General Scientific"), ("Rodenstock", "Rodenstock")]:
        if token in maker_part:
            brand = label
    kind = "Grouped / multi-focal" if len(focals) > 2 or "," in focal_text else "Zoom" if len(focals) == 2 else "Prime"
    display = numeric_o(name[:m.end()]) + (numeric_o(ap[1]) + rest[ap.end():] if ap else rest)
    return {"name": display, "brand": brand, "focalLabel": focal_text, "focalMin": min(focals), "focalMax": max(focals), "focalPoints": focals if kind == "Grouped / multi-focal" else [], "kind": kind, "aperture": aperture}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("workbook", type=Path)
    args = parser.parse_args()
    wb = openpyxl.load_workbook(args.workbook, data_only=False)
    sheet = wb["Yes, FF lenses on GFX"]
    assert sheet["D2"].value == "Hard Vignette"
    assert sheet["E4"].value == "4:3" and sheet["G4"].value == "1:1"
    merged = {}
    for region in sheet.merged_cells.ranges:
        for row in range(region.min_row, region.max_row + 1):
            for col in range(region.min_col, region.max_col + 1):
                merged[row, col] = sheet.cell(region.min_row, region.min_col)

    def cell(row, col):
        return merged.get((row, col), sheet.cell(row, col))

    records = []
    for start, end, setup in [(31, 1033, "direct"), (1051, 1106, "reducer")]:
        for row in range(start, end + 1):
            name = text(sheet.cell(row, 2).value)
            if not name:
                continue
            parsed = parse_name(name)
            notes = text(sheet.cell(row, 16).value)
            coverage = {}
            for crop, col in [("full", 5), ("pano", 6), ("square", 7)]:
                c = cell(row, col)
                coverage[crop] = {"status": STATUS.get(color(c), "unknown") if setup == "direct" else "unknown", "note": text(c.value) if setup == "direct" else "Coverage is not rated in the focal-reducer reference section.", "sourceCell": c.coordinate if setup == "direct" else None, "sourceColor": color(c) if setup == "direct" else None}
            source_cells = {c.coordinate: text(c.value) for c in sheet[row] if c.value is not None}
            links = list(dict.fromkeys(re.findall(r"(?:https?://)?(?:www\.)?[a-zA-Z0-9][a-zA-Z0-9.-]*\.(?:com|org|net|de|hk|co|uk|ru)(?:/[^\s<>\"]*)?", " ".join([notes] + [v["note"] for v in coverage.values()]))))
            links = [url.rstrip(".,;)") for url in links]
            mounts = [label for pattern, label in [(r"Canon (?:n?FD)", "Canon FD"), (r"Canon EF", "Canon EF"), (r"Nikon F\b", "Nikon F"), (r"Leica M\b", "Leica M"), (r"Leica .*\bR\b", "Leica R"), (r"\bM39\b", "M39"), (r"\bM42\b", "M42"), (r"\bPentax K\b", "Pentax K"), (r"\b(?:Olympus|Olmypus) OM\b", "Olympus OM"), (r"\b(?:CY|C/Y)\b", "Contax / Yashica"), (r"\bSony (?:FE|E)\b", "Sony E"), (r"\bMinolta AF\b", "Minolta A"), (r"\bMinolta (?:MD|MC)\b", "Minolta SR"), (r"\bPentax.*(?:6x7|67)\b", "Pentax 67")] if re.search(pattern, name, re.I)]
            records.append({"id": f"lens-{row}", **parsed, "originalName": name, "setup": setup, "type": TYPES.get(color(sheet.cell(row, 2)), "Exotic / other"), "mounts": mounts, "coverage": coverage, "notes": notes, "links": links, "sourceRow": row, "sourceCells": source_cells, "reducedFocal": text(sheet.cell(row, 4).value) if setup == "reducer" else None, "sourceEquivalent": text(sheet.cell(row, 9).value) if setup == "reducer" else text(sheet.cell(row, 4).value)})
    assert len([x for x in records if x["setup"] == "direct"]) == 1001
    assert len([x for x in records if x["setup"] == "reducer"]) == 56
    meta = {"title": text(sheet["A1"].value), "credit": text(sheet["K1"].value), "author": "Christian Schnalzger", "authorUrl": "https://christianschnalzger.de", "referenceUrl": "https://drive.google.com/drive/folders/1aJ5F8XM6t5AK4bydthcDoiwhsh5CUx3N", "filename": args.workbook.name, "sha256": hashlib.sha256(args.workbook.read_bytes()).hexdigest(), "sheet": sheet.title, "importedOn": "2026-12-02", "sourceUpdatedOn": None, "sourceNotes": [{"cell": f"B{r}", "text": text(sheet.cell(r, 2).value)} for r in range(11,28) if sheet.cell(r,2).value], "counts": dict(Counter(r["setup"] for r in records)), "coverageLegend": {"good": "No hard vignette; no or little smear; correctable soft vignette", "soft": "Strong soft vignette / edge smear", "limited": "Full coverage only in part of the zoom range", "hard": "Prominent hard vignette", "unknown": "Untested / no rating in source"}}
    out = ROOT / "data"
    out.mkdir(exist_ok=True)
    (out / "lenses.json").write_text(json.dumps({"meta": meta, "lenses": records}, ensure_ascii=False, indent=2) + "\n")
    # A classic script lets a downloaded copy work even from file:// without fetch.
    (out / "lenses.js").write_text("// Generated by scripts/import_workbook.py. See DATA_RIGHTS.md.\nwindow.GFX_DATA = " + json.dumps({"meta": meta, "lenses": records}, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print(json.dumps({"counts": meta["counts"], "brands": len(set(r["brand"] for r in records)), "coverage": dict(Counter(r["coverage"]["full"]["status"] for r in records if r["setup"] == "direct"))}))


if __name__ == "__main__":
    main()
