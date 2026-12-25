# Family tree starter

A blank, private family tree website. You fill in simple text files, run one command, and get a site with:

- a tree and a fan chart, laid out for you
- "Who are you?", which tells each visitor how everyone is related to them
- photos and documents, a timeline, a map, a written family story and long biographies
- comments, so relatives can add stories and name faces in photos
- one shared family password in front of everything

## Try it

You need Python 3.9 or newer. Nothing else to install.

```sh
python3 build.py --example   # a made-up family, shows every feature
python3 build.py             # your family
```

Each command prints the file to open in your browser. If something is wrong in your files, it lists what to fix and where.

## Add your family

Edit the files in `data/`. The same files in `example/data/` show every field in use.

| File | What goes in it |
| --- | --- |
| `site.json` | The title, who the tree starts from, and the branches with their colours |
| `people.json` | Everyone. Each person needs an `id` (small letters, numbers, hyphens) and a `name` |
| `families.json` | Who belongs to whom: one or two `parents` and their `children` |
| `documents.json` | Photos and papers. Put the pictures in `photos/` |
| `sources.json` | Where facts come from. Other files point to a source by its `id` |
| `events.json` | The timeline |
| `places.json` | The map, with latitude and longitude |
| `story.json` | The family story, in chapters |
| `biographies/<id>.json` | A long biography for one person (optional) |

Start small. This is a complete family:

`people.json`
```json
[
  {"id": "me", "name": "Your Name", "branch": "dad"},
  {"id": "father", "name": "Your Father", "branch": "dad", "sex": "m", "dates": "b. 1960"},
  {"id": "mother", "name": "Your Mother", "branch": "mum", "sex": "f"}
]
```

`families.json`
```json
[
  {"parents": ["father", "mother"], "children": ["me"], "status": "Married 1988"}
]
```

Good to know:

- `sex` is `"m"`, `"f"` or left out. It only picks words like uncle or aunt. Without it the site uses neutral words.
- For a couple who are no longer together, start `status` with `Divorced`. For an engaged couple use `Engaged`.
- `"uncertain": true` on a person or family draws a dashed line. For one child, list the id in `uncertain_children`.
- `question` on a person shows up under "Help fill the gaps", so relatives can answer.
- Children stand in the order you list them. To place someone by hand, give them a `row` and `column` (both are numbers).
- `faces` on a photo adds numbers that relatives can put names to. Positions are percentages of the picture.

An AI coding tool such as Claude Code or Codex can do the typing. Open this folder in it and tell it about your family. `AGENTS.md` gives it the rules.

## Put it online

You need a free [Vercel](https://vercel.com) account and [Node.js](https://nodejs.org). Run these once, from the `site` folder:

```sh
cd site
npm install
npx vercel login
npx vercel link
npx vercel env add FAMILY_PASSWORD production
npx vercel blob create-store family-comments --access private --environment production
```

`FAMILY_PASSWORD` is the password your relatives will type. Use a few random words, since capital letters are ignored. The last command makes the private storage for comments. Say yes if it offers to connect the storage to your project.

Then publish, now and after every change:

```sh
sh site/deploy.sh
```

Without a password set, the site stays closed.

To copy new comments to the `notes/` folder on your computer:

```sh
sh site/pull-notes.sh
```

## Keep it private

- Keep your copy of this repository **private**. It will hold your relatives' names and photos.
- Leave out addresses, phone numbers and full birth dates of living people, and ask before adding children.
- Never write the password into a file here.

## Credits

The layout follows Tyler Beauchamp's family tree. Map outlines: [Natural Earth](https://www.naturalearthdata.com), public domain. Fonts: Newsreader and Inter, SIL Open Font License.
