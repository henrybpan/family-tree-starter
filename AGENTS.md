# Instructions for AI coding tools

This is a family tree site. The family's facts live in `data/` and `photos/`. The code lives in `engine/` and `site/`.

- To add or change family facts, edit only `data/` and `photos/`. The allowed fields are in `engine/schema.py`. Every field is shown in use in `example/data/`.
- After each change run `python3 build.py` and fix everything it lists.
- After changing code run `python3 -m unittest discover tests` and build the example too.
- Write only what the family or a source says. Never invent a name, date or link. Mark guesses with `uncertain`, and put open points in `question`.
- Add a source to `sources.json` for each fact you find, and point to it.
- Never name people in photos by how they look. The family names them.
- Leave out addresses, phone numbers, emails and full birth dates of living people. For children, give a name and place in the family only.
- Never write passwords or keys into a file. Publish only when asked, with `sh site/deploy.sh`.
