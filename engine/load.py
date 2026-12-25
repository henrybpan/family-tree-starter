"""Read the data files, check them, and return the one object the page uses."""
import colorsys
import json
import re
from pathlib import Path

import layout
import schema as s

ID, COLOUR = re.compile(r"[a-z0-9][a-z0-9-]{0,39}"), re.compile(r"#[0-9a-fA-F]{6}")
GREY, NOW = "#e9e7e1", 9999


class Problems(Exception):
    """Everything wrong with the data, collected so that it can be fixed in one go."""


class Checker:
    def __init__(self):
        self.found = []

    def say(self, where, text):
        self.found.append(f"{where}: {text}")

    def row(self, item, fields, where, need=()):
        """Check one entry against its fields and give it the short names."""
        if not isinstance(item, dict):
            self.say(where, "should be { ... }")
            return {short: s.EMPTY[kind] for short, kind in fields.values()}
        for key in item:
            if key not in fields:
                self.say(where, f"unknown field “{key}”. Allowed: {', '.join(fields)}")
        out = {}
        for key, (short, kind) in fields.items():
            value = item.get(key)
            if value is None or value == "":
                if key in need:
                    self.say(where, f"“{key}” is missing")
                out[short] = s.EMPTY[kind]
            elif not isinstance(value, s.KINDS[kind]) or (kind == "number" and isinstance(value, bool)):
                self.say(where, f"“{key}” should be {dict(text='text in quotes', list='a list [ ... ]', flag='true or false', number='a number')[kind]}")
                out[short] = s.EMPTY[kind]
            else:
                out[short] = value
        return out

    def rows(self, items, fields, where, need=()):
        return [self.row(item, fields, f"{where}, entry {n} ({label(item)})", need) for n, item in enumerate(items, 1)]

    def refs(self, values, known, where, what):
        for v in values:
            if v not in known:
                self.say(where, f"there is no {what} “{v}”")

    def ids(self, rows, where):
        seen = set()
        for r in rows:
            if not ID.fullmatch(str(r["id"])):
                self.say(where, f"the id “{r['id']}” may only use small letters, numbers and hyphens (40 at most)")
            if r["id"] in seen:
                self.say(where, f"the id “{r['id']}” is used twice")
            seen.add(r["id"])
        return seen

    def link(self, value, where):
        if value and not re.match(r"https?://", value):
            self.say(where, f"the link “{value}” should start with https://")

    def image(self, name, photos, where):
        if name and (re.search(r'["<>\\]|\.\.', name) or not (photos / name).is_file()):
            self.say(where, f"there is no picture “{name}” in the {photos.name} folder")


def label(item):
    return next((str(item[k]) for k in ("id", "name", "title", "label") if isinstance(item, dict) and item.get(k)), "no name")


def read(path, empty, check):
    if not path.exists():
        return empty
    try:
        value = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as error:
        check.say(path.name, f"line {error.lineno}: {error.msg}. Often a comma is missing, or there is one too many")
        return empty
    if type(value) is not type(empty):
        check.say(path.name, "should start with " + ("[" if isinstance(empty, list) else "{"))
        return empty
    return value


def hsl(colour):
    h, l, sat = colorsys.rgb_to_hls(*(int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5)))
    return [round(h * 360), round(sat * 100), round(l * 100, 1)]


def load_site(raw, check):
    site = check.row(raw, s.SITE, "site.json", ("title",))
    branches = check.rows(site["branches"], s.BRANCH, "site.json branches", ("id", "name", "color"))
    check.ids(branches, "site.json branches")
    for b in branches:
        if not COLOUR.fullmatch(b["color"]):
            check.say("site.json branches", f"the colour “{b['color']}” should look like #dbe7d7")
    good = [b if COLOUR.fullmatch(b["color"]) else {**b, "color": GREY} for b in branches]
    rows = [{**b, "c": f"br{n}", "hsl": hsl(b["color"])} for n, b in enumerate(good, 1)] + [{"id": "", "name": "Other", "color": GREY, "c": "br0", "hsl": hsl(GREY)}]
    return {**site, "branches": rows}


def blocks(items, where, check):
    """Paragraphs, quotes and pictures inside a story or a biography."""
    out = []
    for b in check.rows(items, s.BLOCK, where):
        if sum(bool(b[k]) for k in ("t", "doc", "q")) != 1:
            check.say(where, "each block needs exactly one of “text”, “quote” or “document”")
        out.append({k: v for k, v in b.items() if v})
    return out


def load_story(raw, check):
    story = check.row(raw, s.STORY, "story.json")
    parts = check.rows(story["parts"], s.CHAPTER, "story.json", ("title",))
    return {**story, "parts": [{**p, "p": blocks(p["p"], f"story.json, “{p['h']}”", check)} for p in parts]}


def load_biographies(folder, people, check):
    out = {}
    for path in sorted(folder.glob("*.json")) if folder.is_dir() else []:
        where = f"biographies/{path.name}"
        if path.stem not in people:
            check.say(where, f"there is no person with the id “{path.stem}”")
        bio = check.row(read(path, {}, check), s.BIOGRAPHY, where)
        facts = check.rows(bio["box"], s.FACT, where, ("label", "value"))
        sections = check.rows(bio["sec"], s.SECTION, where, ("title",))
        out[path.stem] = {"box": [[f["label"], f["value"], f["src"]] for f in facts], "lead": blocks(bio["lead"], where, check),
                          "sec": [{**x, "p": blocks(x["p"], where, check)} for x in sections], "open": bio["open"]}
    return out


def load_documents(raw, photos, check):
    out = []
    for d in check.rows(raw, s.DOCUMENTS, "documents.json", ("id", "title", "image")):
        where = f"documents.json, {d['id']}"
        check.image(d["img"], photos, where)
        check.link(d["u"], where)
        faces = check.rows(d["faces"], s.FACE, where + " faces", ("x", "y", "width", "height"))
        entry = {**d, "img": f"photos/{d['img']}", "marks": check.rows(d["marks"], s.HIGHLIGHT, where + " highlights", ("x", "y", "width", "height"))}
        named = {str(n): f["person"] for n, f in enumerate(faces, 1) if f["person"]}
        out.append({**entry, "faces": [[f["x"], f["y"], f["w"], f["h"]] for f in faces], "named": named} if faces else {k: v for k, v in entry.items() if k != "faces"})
    return out


def load_people(raw, site, photos, check):
    classes = {b["id"]: b["c"] for b in site["branches"]}
    out = []
    for p in check.rows(raw, s.PEOPLE, "people.json", ("id", "name")):
        where = f"people.json, {p['id']}"
        if p["c"] not in classes:
            check.say(where, f"there is no branch “{p['c']}” in site.json")
        if p["sex"] not in ("", "m", "f"):
            check.say(where, "“sex” should be \"m\", \"f\" or left out")
        check.image(p["face"], photos, where)
        out.append({**p, "c": classes.get(p["c"], "br0"), "face": f"photos/{p['face']}" if p["face"] else None})
    return out


def load_families(raw, people, check):
    out = []
    for n, f in enumerate(check.rows(raw, s.FAMILIES, "families.json", ("parents",)), 1):
        where, members = f"families.json, entry {n}", f["parents"] + f["children"]
        if not 1 <= len(f["parents"]) <= 2:
            check.say(where, "needs one or two parents")
        if len(members) != len(set(members)):
            check.say(where, "the same person is in it twice")
        check.refs(members, people, where, "person")
        check.refs(f["unsure"], f["children"], where, "child")
        out.append(f)
    return out


def check_links(data, check):
    """Every id that is mentioned has to exist."""
    people, sources = {p["id"] for p in data["people"]}, {x["id"] for x in data["sources"]}
    docs, places = {d["id"] for d in data["docs"]}, {p["n"] for p in data["places"]}
    named = [("people.json", data["people"]), ("events.json", data["events"]), ("places.json", data["places"]), ("documents.json", data["docs"])]
    for name, rows in named:
        for r in rows:
            where = f"{name}, {r.get('id') or r.get('h') or r.get('n')}"
            check.refs(r["src"], sources, where, "source")
            check.refs(r.get("who", []) + r.get("sibs", []) + list(r.get("named", {}).values()), people, where, "person")
            check.refs(r.get("docs", []) + [x for x in [r.get("doc")] if x], docs, where, "document")
            check.refs([x for x in [r.get("pl")] if x], places, where, "place")
    texts = [("story.json", b) for c in data["story"]["parts"] for b in c["p"]]
    texts += [(f"biographies/{p['id']}.json", b) for p in data["people"] if p.get("art") for b in p["art"]["lead"] + [b for x in p["art"]["sec"] for b in x["p"]]]
    texts += [(f"biographies/{p['id']}.json", {"src": src}) for p in data["people"] if p.get("art") for _, _, src in p["art"]["box"]]
    for where, b in texts:
        check.refs(b.get("src", []), sources, where, "source")
        check.refs([b["doc"]] if b.get("doc") else [], docs, where, "document")


def load_places(raw, check):
    out = []
    for p in check.rows(raw, s.PLACES, "places.json", ("name", "lat", "lon")):
        if not (-85 <= (p["lat"] or 0) <= 85 and -180 <= (p["lon"] or 0) <= 180):
            check.say(f"places.json, {p['n']}", "“lat” goes from -85 to 85 and “lon” from -180 to 180")
        out.append({**p, "y0": -NOW if p["y0"] is None else p["y0"], "y1": NOW if p["y1"] is None else p["y1"]})
    return out


def load_events(raw, check):
    out = check.rows(raw, s.EVENTS, "events.json", ("date", "title"))
    for e in out:
        if e["ic"] and e["ic"] not in s.ICONS:
            check.say(f"events.json, {e['h']}", f"unknown icon “{e['ic']}”. Allowed: {', '.join(sorted(s.ICONS))}")
    return [{**e, "ic": e["ic"] or "star"} for e in out]


def load(folder: Path, photos: Path) -> dict:
    check = Checker()
    site = load_site(read(folder / "site.json", {}, check), check)
    people = load_people(read(folder / "people.json", [], check), site, photos, check)
    known = check.ids(people, "people.json")
    if not people:
        check.say("people.json", "add at least one person")
    families = load_families(read(folder / "families.json", [], check), known, check)
    sources = check.rows(read(folder / "sources.json", [], check), s.SOURCES, "sources.json", ("id", "name"))
    check.ids(sources, "sources.json")
    for x in sources:
        check.link(x["u"], f"sources.json, {x['id']}")
    docs = load_documents(read(folder / "documents.json", [], check), photos, check)
    check.ids(docs, "documents.json")
    bios = load_biographies(folder / "biographies", known, check)
    data = {"site": site, "people": [{**p, **({"art": bios[p["id"]]} if p["id"] in bios else {})} for p in people], "sources": sources, "docs": docs,
            "events": load_events(read(folder / "events.json", [], check), check), "places": load_places(read(folder / "places.json", [], check), check),
            "story": load_story(read(folder / "story.json", {}, check), check)}
    check_links(data, check)
    if site["home"] and site["home"] not in known:
        check.say("site.json", f"“start_person” is “{site['home']}”, but there is no such person")
    if check.found:
        raise Problems(check.found)
    return position(data, families)


def position(data, families):
    try:
        spots = layout.arrange([{k: v for k, v in p.items() if v is not None} for p in data["people"]], families)
    except ValueError as error:
        raise Problems([str(error)]) from error
    if len(set(spots.values())) < len(spots):
        raise Problems(["people.json: two people have the same “row” and “column”"])
    people = [{**{k: v for k, v in p.items() if k not in ("row", "column")}, "g": spots[p["id"]][0], "x": spots[p["id"]][1]} for p in data["people"]]
    unions = [{"a": f["parents"][0], "b": f["parents"][1] if len(f["parents"]) == 2 else None, "w": f["w"], "q": f["q"], "lane": lane,
               "kids": [{"id": c, "q": c in f["unsure"]} for c in f["children"]]} for f, lane in zip(families, layout.lanes(families, spots))]
    home = data["site"]["home"] or data["people"][0]["id"]
    return {**data, "site": {**data["site"], "home": home}, "people": people, "unions": unions}
