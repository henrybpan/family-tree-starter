"""What each file may contain. Every field is listed here once: name, short name on the page, kind."""

BLOCK = {"text": ("t", "text"), "sources": ("src", "list"), "document": ("doc", "text"), "caption": ("c", "text"),
         "quote": ("q", "text"), "by": ("by", "text")}
PEOPLE = {"id": ("id", "text"), "name": ("n", "text"), "branch": ("c", "text"), "sex": ("sex", "text"), "dates": ("d", "text"),
          "other_name": ("zh", "text"), "role": ("r", "text"), "photo": ("face", "text"), "text": ("t", "text"), "question": ("ask", "text"),
          "sources": ("src", "list"), "uncertain": ("q", "flag"), "siblings": ("sibs", "list"), "row": ("row", "number"), "column": ("column", "number")}
FAMILIES = {"parents": ("parents", "list"), "children": ("children", "list"), "status": ("w", "text"),
            "uncertain": ("q", "flag"), "uncertain_children": ("unsure", "list")}
DOCUMENTS = {"id": ("id", "text"), "title": ("t", "text"), "image": ("img", "text"), "kind": ("k", "text"), "date": ("y", "text"),
             "people": ("who", "list"), "summary": ("sum", "text"), "credit": ("cred", "text"), "link": ("u", "text"), "text": ("text", "text"),
             "translation": ("en", "text"), "sources": ("src", "list"), "highlights": ("marks", "list"), "faces": ("faces", "list")}
SOURCES = {"id": ("id", "text"), "name": ("n", "text"), "kind": ("k", "text"), "link": ("u", "text"), "quote": ("q", "text"), "translation": ("en", "text")}
EVENTS = {"date": ("y", "text"), "title": ("h", "text"), "text": ("t", "text"), "people": ("who", "list"), "place": ("pl", "text"),
          "document": ("doc", "text"), "icon": ("ic", "text"), "sources": ("src", "list")}
PLACES = {"name": ("n", "text"), "region": ("reg", "text"), "lat": ("lat", "number"), "lon": ("lon", "number"), "from": ("y0", "number"),
          "to": ("y1", "number"), "text": ("t", "text"), "people": ("who", "list"), "documents": ("docs", "list"), "sources": ("src", "list")}
SITE = {"title": ("title", "text"), "about": ("about", "text"), "start_person": ("home", "text"), "other_name_label": ("other", "text"),
        "branches": ("branches", "list")}
BRANCH = {"id": ("id", "text"), "name": ("name", "text"), "color": ("color", "text")}
CHAPTER = {"title": ("h", "text"), "period": ("y", "text"), "blocks": ("p", "list")}
STORY = {"title": ("title", "text"), "chapters": ("parts", "list")}
SECTION = {"title": ("h", "text"), "blocks": ("p", "list")}
BIOGRAPHY = {"facts": ("box", "list"), "intro": ("lead", "list"), "sections": ("sec", "list"), "unknown": ("open", "list")}
FACT = {"label": ("label", "text"), "value": ("value", "text"), "sources": ("src", "list")}
HIGHLIGHT = {"x": ("x", "number"), "y": ("y", "number"), "width": ("w", "number"), "height": ("h", "number"), "title": ("t", "text"), "note": ("n", "text")}
FACE = {"x": ("x", "number"), "y": ("y", "number"), "width": ("w", "number"), "height": ("h", "number"), "person": ("person", "text")}
ICONS = {"user", "cal", "file", "home", "star", "book", "ship", "work", "leaf", "rings"}
KINDS = {"text": str, "list": list, "flag": bool, "number": (int, float)}
EMPTY = {"text": "", "list": [], "flag": False, "number": None}
