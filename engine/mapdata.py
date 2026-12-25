"""Turn the Natural Earth outlines into one small file for the map."""
import json
import math
from pathlib import Path

HERE = Path(__file__).parent
GEO = {"land": "land", "lakes": "lakes", "borders": "admin_0_boundary_lines_land",
       "states": "admin_1_states_provinces_lines", "rivers": "rivers_lake_centerlines"}


def lines_of(geom: dict) -> list:
    c = geom["coordinates"]
    return {"Polygon": lambda: c, "MultiPolygon": lambda: [r for p in c for r in p],
            "LineString": lambda: [c], "MultiLineString": lambda: c}[geom["type"]]()


def project(lon: float, lat: float) -> tuple:
    """Web Mercator on a 100000 unit wide world."""
    lat = max(-72.0, min(84.0, lat))
    y = math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))
    return round((lon + 180) / 360 * 100000), round((math.pi - y) / (2 * math.pi) * 100000)


def encode(line: list) -> str:
    """Delta-encode one line, dropping steps too small to see."""
    out, last = [], None
    for lon, lat, *_ in line:
        p = project(lon, lat)
        if last is None:
            out += p
        elif abs(p[0] - last[0]) + abs(p[1] - last[1]) < 9:
            continue
        else:
            out += (p[0] - last[0], p[1] - last[1])
        last = p
    return " ".join(map(str, out)) if len(out) > 4 else ""


def map_js() -> str:
    layers = {}
    for key, name in GEO.items():
        feats = json.loads((HERE / f"geo/ne_50m_{name}.geojson").read_text())["features"]
        if key == "rivers":
            feats = [f for f in feats if (f["properties"].get("scalerank") or 0) <= 6]
        rows = [encode(l) for f in feats if f["geometry"] and f["geometry"]["coordinates"] for l in lines_of(f["geometry"])]
        layers[key] = "|".join(r for r in rows if r)
    return "window.MAPDATA=" + json.dumps(layers) + ";"
