"""Run with: python3 -m unittest discover tests"""
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT), str(ROOT / "engine")]
import layout  # noqa: E402
import load  # noqa: E402
import build  # noqa: E402


def write(folder, **files):
    data = Path(folder) / "data"
    data.mkdir(parents=True, exist_ok=True)
    base = {"site": {"title": "T"}, "people": [{"id": "a", "name": "A"}, {"id": "b", "name": "B"}, {"id": "c", "name": "C"}]}
    for name, value in {**base, **files}.items():
        (data / f"{name}.json").write_text(value if isinstance(value, str) else json.dumps(value), encoding="utf-8")
    return data, Path(folder) / "photos"


class Loading(unittest.TestCase):
    def problems(self, **files):
        with tempfile.TemporaryDirectory() as t, self.assertRaises(load.Problems) as caught:
            load.load(*write(t, **files))
        return "\n".join(caught.exception.args[0])

    def test_starter_and_example_build(self):
        with tempfile.TemporaryDirectory() as t:
            for root in (ROOT, ROOT / "example"):
                build.build(root, Path(t) / "out")
                page = (Path(t) / "out" / "index.html").read_text(encoding="utf-8")
                self.assertNotIn("__DATA__", page)

    def test_every_problem_is_reported_at_once(self):
        text = self.problems(families=[{"parents": ["a", "zz"], "children": ["c"]}], events=[{"date": "1900", "titel": "x"}])
        for part in ("no person “zz”", "unknown field “titel”", "“title” is missing"):
            self.assertIn(part, text)

    def test_broken_json_names_file_and_line(self):
        self.assertIn("people.json: line 2", self.problems(people='[\n{"id" "a"}]'))

    def test_bad_values(self):
        text = self.problems(people=[{"id": "A b", "name": "x"}, {"id": "a", "name": "x", "photo": "../x.jpg"}, {"id": "a", "name": 3}],
                             sources=[{"id": "s", "name": "S", "link": "javascript:alert(1)"}])
        for part in ("may only use small letters", "no picture “../x.jpg”", "used twice", "should be text", "should start with https"):
            self.assertIn(part, text)

    def test_own_ancestor(self):
        self.assertIn("own ancestor", self.problems(families=[{"parents": ["a"], "children": ["b"]}, {"parents": ["b"], "children": ["a"]}]))

    def test_script_cannot_escape_the_data(self):
        with tempfile.TemporaryDirectory() as t:
            data = load.load(*write(t, people=[{"id": "a", "name": "</script><b>"}]))
        self.assertNotIn("</script><b>", build.page(data))


class Layout(unittest.TestCase):
    def test_rows_and_spacing(self):
        fams = [{"parents": ["g", "h"], "children": ["a", "b"]}, {"parents": ["p"], "children": ["w"]},
                {"parents": ["a", "w"], "children": ["k"]}, {"parents": ["a", "x"], "children": ["m"]}]
        people = [{"id": i} for i in "ghabpwkxmz"]
        spots = layout.arrange(people, fams)
        self.assertEqual(spots["a"][0], spots["w"][0])
        self.assertEqual(spots["k"][0], spots["a"][0] + 1)
        self.assertEqual(spots["p"][0], spots["g"][0])
        for i, (row, col) in spots.items():
            for j, (row2, col2) in spots.items():
                if i < j and row == row2:
                    self.assertGreaterEqual(abs(col - col2), 0.98, (i, j))

    def test_written_position_wins(self):
        self.assertEqual(layout.arrange([{"id": "a", "column": 7}], [])["a"], (0, 7))


if __name__ == "__main__":
    unittest.main()
