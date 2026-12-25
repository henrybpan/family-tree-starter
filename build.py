#!/usr/bin/env python3
"""Build the site from the data folder.

python3 build.py             your family, from data/ and photos/
python3 build.py --example   the made-up example family, from example/
"""
import html
import json
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "engine"))
import load  # noqa: E402
import mapdata  # noqa: E402

MODULES = ["core", "kin", "tree", "person", "artifacts", "timeline", "places", "summary", "comments", "reader", "main"]


def page(data: dict) -> str:
    ui = HERE / "engine" / "ui"
    script = "(()=>{'use strict';\n" + "\n".join((ui / f"{m}.js").read_text(encoding="utf-8") for m in MODULES) + "\n})();"
    colours = "".join(f".{b['c']}{{--c:{b['color']}}}" for b in data["site"]["branches"])
    style = "\n".join([(HERE / "engine" / "fonts.css").read_text(encoding="utf-8"), (ui / "ui.css").read_text(encoding="utf-8"), colours])
    parts = {"/*STYLE*/": style, "/*SCRIPT*/": script, "__TITLE__": html.escape(data["site"]["title"]),
             "__DATA__": json.dumps(data, ensure_ascii=False).replace("</", "<\\/").replace("<!--", "<\\u0021--")}
    out = (ui / "shell.html").read_text(encoding="utf-8")
    for mark, text in parts.items():
        out = out.replace(mark, text, 1)
    return out


def build(root: Path, out: Path) -> dict:
    data = load.load(root / "data", root / "photos")
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    hidden = shutil.ignore_patterns(".*")
    shutil.copytree(HERE / "fonts", out / "fonts", ignore=hidden)
    shutil.copytree(root / "photos", out / "photos", ignore=hidden) if (root / "photos").is_dir() else None
    (out / "map.js").write_text(mapdata.map_js(), encoding="utf-8")
    (out / "index.html").write_text(page(data), encoding="utf-8")
    return data


def main() -> int:
    example = "--example" in sys.argv[1:]
    root, out = (HERE / "example", HERE / "example" / "public") if example else (HERE, HERE / "site" / "public")
    try:
        data = build(root, out)
    except load.Problems as problems:
        print("Not built yet. Please fix:\n" + "\n".join(f"  - {p}" for p in problems.args[0]))
        return 1
    print(", ".join(f"{len(data[k])} {name}" for k, name in [("people", "people"), ("docs", "documents"), ("events", "events"), ("places", "places"), ("sources", "sources")]))
    print(f"Open {out / 'index.html'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
