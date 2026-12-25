"""Work out where everybody stands: a row for each generation and a column for each person."""
from collections import deque

SWEEPS, GAP, COMPONENT_GAP = 40, 0.35, 1.5
mean = lambda values: sum(values) / len(values)


def find_rows(ids: list, families: list) -> dict:
    """Partners share a row and children stand at least one row below their parents."""
    links = {i: [] for i in ids}
    for f in families:
        for a in f["parents"]:
            for b in f["parents"]:
                if a != b:
                    links[a].append((b, 0))
            for c in f["children"]:
                links[a].append((c, 1))
                links[c].append((a, -1))
    rows = {}
    for start in ids:
        if start in rows:
            continue
        found, queue = {start: 0}, deque([start])
        while queue:
            at = queue.popleft()
            for other, step in links[at]:
                if other not in found:
                    found[other] = found[at] + step
                    queue.append(other)
        top = min(found.values())
        rows.update({i: r - top for i, r in found.items()})
    return push_down(rows, families)


def push_down(rows: dict, families: list) -> dict:
    for _ in range(len(rows) + 2):
        before = dict(rows)
        for f in families:
            level = max(rows[p] for p in f["parents"])
            rows = {**rows, **{p: level for p in f["parents"]}, **{c: max(rows[c], level + 1) for c in f["children"]}}
        if rows == before:
            return rows
    raise ValueError("families.json: somebody is their own ancestor, or a partner is also a child or parent")


def components(ids: list, families: list) -> list:
    group = {i: i for i in ids}

    def root(i):
        while group[i] != i:
            i = group[i]
        return i
    for f in families:
        members = f["parents"] + f["children"]
        for m in members[1:]:
            group[root(m)] = root(members[0])
    out = {}
    for i in ids:
        out.setdefault(root(i), []).append(i)
    return list(out.values())


def couples(ids: list, families: list) -> dict:
    """Everybody mapped to their block: a person with all partners, in the order they stand."""
    partners = {i: [] for i in ids}
    for f in families:
        if len(f["parents"]) == 2:
            a, b = f["parents"]
            if b not in partners[a]:
                partners[a].append(b)
                partners[b].append(a)
    block = {}
    for start in sorted(ids, key=lambda i: (len(partners[i]) > 1, ids.index(i))):
        if start in block:
            continue
        line, stack = [], [start]
        while stack:
            at = stack.pop()
            if at not in line:
                line.append(at)
                stack.extend(p for p in partners[at] if p not in line)
        block.update({i: tuple(line) for i in line})
    return block


def spread(wanted: list, gaps: list) -> list:
    """The nearest positions to the wanted ones that keep the order and the gaps (isotonic regression)."""
    shift, total = [0.0], 0.0
    for g in gaps:
        total += g
        shift.append(total)
    pools = []
    for w, s in zip(wanted, shift):
        pools.append([w - s, 1])
        while len(pools) > 1 and pools[-2][0] > pools[-1][0]:
            (v2, n2), (v1, n1) = pools.pop(), pools.pop()
            pools.append([(v1 * n1 + v2 * n2) / (n1 + n2), n1 + n2])
    flat = [v for v, n in pools for _ in range(n)]
    return [v + s for v, s in zip(flat, shift)]


class Drawing:
    """One connected family. Rows are fixed, columns are improved sweep by sweep."""

    def __init__(self, ids, families, rows):
        self.families, self.ids = families, ids
        self.block = couples(ids, families)
        self.born = {c: f for f in reversed(families) for c in f["children"]}
        self.has = {i: [f for f in families if i in f["parents"] and f["children"]] for i in ids}
        self.rows = {}
        for line in self.first_order():
            self.rows.setdefault(rows[line[0]], []).append(line)
        self.x = {}
        for row in self.rows.values():
            self.place(row, [0.0] * len(row))

    def first_order(self):
        seen, out = set(), []

        def visit(line):
            if line in seen:
                return
            seen.add(line)
            out.append(line)
            for i in line:
                for f in self.has[i]:
                    for c in f["children"]:
                        visit(self.block[c])
        for i in self.ids:
            if not any(m in self.born for m in self.block[i]):
                visit(self.block[i])
        for i in self.ids:
            visit(self.block[i])
        return out

    def place(self, row, wanted):
        gaps = [(len(a) + len(b)) / 2 + (0 if self.related(a, b) else GAP) for a, b in zip(row, row[1:])]
        for line, centre in zip(row, spread(wanted, gaps)):
            for n, i in enumerate(line):
                self.x[i] = centre + n - (len(line) - 1) / 2

    def related(self, a, b):
        return any(self.born.get(i) is not None and self.born.get(i) is self.born.get(j) for i in a for j in b)

    def centre(self, line):
        return mean([self.x[i] for i in line])

    def middle(self, f):
        return mean([self.x[p] for p in f["parents"]])

    def from_above(self, line):
        spots = [self.middle(self.born[i]) for i in line if i in self.born]
        return mean(spots) if spots else None

    def from_below(self, line):
        fams = {id(f): f for i in line for f in self.has[i]}.values()
        spots = [mean([self.x[c] for c in f["children"]]) - self.middle(f) + self.centre(line) for f in fams]
        return mean(spots) if spots else None

    def turned(self, line):
        """Stand each partner on the side their own parents are on."""
        spots = [self.middle(self.born[i]) if i in self.born else None for i in line]
        known = [s for s in spots if s is not None]
        if len(known) < 2:
            return line
        first, last = next(s for s in spots if s is not None), next(s for s in reversed(spots) if s is not None)
        return line[::-1] if first > last else line

    def rank(self, line):
        above = self.from_above(line)
        births = [self.born[i]["children"].index(i) for i in line if i in self.born]
        spot = above if above is not None else self.from_below(line)
        return (round(spot if spot is not None else self.centre(line), 3), min(births) if births else 0)

    def sweep(self, order, sort):
        for level in order:
            row = self.rows[level]
            if sort:
                turned = [self.turned(line) for line in row]
                for old, new in zip(row, turned):
                    self.block.update({i: new for i in new})
                    base = min(self.x[i] for i in old)
                    self.x.update({i: base + n for n, i in enumerate(new)})
                row = self.rows[level] = sorted(turned, key=self.rank)
            wanted = []
            for line in row:
                pulls = [p for p in (self.from_above(line), self.from_below(line)) if p is not None]
                wanted.append(mean(pulls) if pulls else self.centre(line))
            self.place(row, wanted)

    def cost(self):
        spans = [(min([self.middle(f)] + [self.x[c] for c in f["children"]]), max([self.middle(f)] + [self.x[c] for c in f["children"]]), self.level(f))
                 for f in self.families if f["children"]]
        clashes = sum(1 for n, a in enumerate(spans) for b in spans[n + 1:] if a[2] == b[2] and a[0] < b[1] and b[0] < a[1])
        return clashes * 6 + sum(b - a for a, b, _ in spans)

    def level(self, f):
        return next(r for r, row in self.rows.items() if self.block[f["parents"][0]] in row)

    def solve(self):
        down, best = sorted(self.rows), None
        for n in range(SWEEPS):
            sort = n < SWEEPS // 2
            self.sweep(down, sort)
            self.sweep(down[::-1], False)
            score = self.cost()
            if best is None or score < best[0] - 1e-6:
                best = (score, dict(self.x))
        return best[1]


def lanes(families: list, spots: dict) -> list:
    """Give families whose connecting lines would overlap a different height."""
    taken, out = {}, []
    for f in families:
        if not f["children"]:
            out.append(0)
            continue
        middle, level = mean([spots[p][1] for p in f["parents"]]), min(spots[c][0] for c in f["children"])
        xs = [middle] + [spots[c][1] for c in f["children"]]
        low, high, lane = min(xs) - .1, max(xs) + .1, 0
        while any(n == lane and a < high and low < b for a, b, n in taken.get(level, [])):
            lane += 1
        taken.setdefault(level, []).append((low, high, lane))
        out.append(lane)
    return out


def arrange(people: list, families: list) -> dict:
    """Return {id: (row, column)}. A "row" or "column" written in people.json wins."""
    ids = [p["id"] for p in people]
    rows, spots, start = find_rows(ids, families), {}, 0.0
    for group in components(ids, families):
        mine = [f for f in families if f["parents"][0] in group]
        x = Drawing(group, mine, rows).solve()
        left = min(x.values())
        spots.update({i: (rows[i], round(v - left + start, 2)) for i, v in x.items()})
        start = max(c for _, c in spots.values()) + COMPONENT_GAP
    return {p["id"]: (p.get("row", spots[p["id"]][0]), p.get("column", spots[p["id"]][1])) for p in people}
