#!/usr/bin/env python3
"""Exact minimum vertex cover solver.

Input format (stdin, or each /input/*.in file):
    T
    n m
    u v          (m lines, 0-based vertex ids)
    ...          (T cases in total)

Output: one line per case, the size of a minimum vertex cover.
If /input contains .in files, each is solved and written to
/output/<name>.out instead of reading stdin.

Algorithm: branch and bound over Python-int bitmasks.
  * self-loops force their vertex into the cover;
  * duplicate edges collapse into the adjacency bitmask;
  * isolated vertices are stripped for free;
  * a greedy maximal matching gives a lower bound for pruning;
  * branching picks a highest-degree vertex v: either v is in the
    cover, or v is out and every neighbour of v must be in.
"""

import os
import sys

sys.setrecursionlimit(1000000)


def _popcount(x):
    return x.bit_count()


def _bits(mask):
    """Yield indices of set bits in mask."""
    while mask:
        lsb = mask & -mask
        yield lsb.bit_length() - 1
        mask ^= lsb


def _greedy_cover_size(adj, remaining):
    """Upper bound: repeatedly take a highest-degree vertex."""
    count = 0
    rem = remaining
    while rem:
        best_v, best_deg = -1, 0
        for v in _bits(rem):
            deg = _popcount(adj[v] & rem)
            if deg > best_deg:
                best_v, best_deg = v, deg
        if best_deg == 0:
            break
        count += 1
        rem &= ~(1 << best_v)
    return count


def _matching_lower_bound(adj, remaining):
    """Size of a greedy maximal matching: a valid lower bound,
    since every matched edge needs a distinct cover vertex."""
    pool = remaining
    bound = 0
    while pool:
        lsb = pool & -pool
        v = lsb.bit_length() - 1
        neighbours = adj[v] & pool
        if neighbours:
            u = (neighbours & -neighbours).bit_length() - 1
            bound += 1
            pool &= ~(1 << v)
            pool &= ~(1 << u)
        else:
            pool &= ~(1 << v)
    return bound


def minimum_vertex_cover(n, edges):
    if n <= 0:
        return 0

    adj = [0] * n
    forced = 0
    remaining = (1 << n) - 1

    for u, v in edges:
        if not (0 <= u < n and 0 <= v < n):
            continue
        if u == v:
            # A self-loop can only be covered by its own vertex.
            if remaining >> u & 1:
                forced += 1
                remaining &= ~(1 << u)
        else:
            adj[u] |= 1 << v
            adj[v] |= 1 << u

    best = [_greedy_cover_size(adj, remaining)]
    # Memo: remaining-mask -> smallest `chosen` it was reached with.
    # Reaching the same subproblem with no fewer vertices taken can
    # never beat the earlier exploration, so it is pruned.
    seen = {}

    def search(rem, chosen):
        # Reductions, applied until none fires:
        #  * isolated vertices never need to be taken;
        #  * leaf reduction: for a degree-1 vertex v with neighbour
        #    u, some optimum takes u instead of v, so force u in.
        while True:
            isolated = 0
            leaf_neighbour = -1
            for v in _bits(rem):
                neighbours = adj[v] & rem
                deg = _popcount(neighbours)
                if deg == 0:
                    isolated |= 1 << v
                elif deg == 1 and leaf_neighbour < 0:
                    leaf_neighbour = (
                        neighbours & -neighbours).bit_length() - 1
            if isolated:
                rem &= ~isolated
                continue
            if leaf_neighbour >= 0:
                chosen += 1
                rem &= ~(1 << leaf_neighbour)
                continue
            break

        if rem == 0:
            if chosen < best[0]:
                best[0] = chosen
            return

        if seen.get(rem, chosen + 1) <= chosen:
            return
        seen[rem] = chosen

        if chosen + _matching_lower_bound(adj, rem) >= best[0]:
            return

        # Branch on a highest-degree vertex.
        branch_v, branch_deg = -1, -1
        for v in _bits(rem):
            deg = _popcount(adj[v] & rem)
            if deg > branch_deg:
                branch_v, branch_deg = v, deg

        # Branch 1: take v.
        search(rem & ~(1 << branch_v), chosen + 1)

        # Branch 2: leave v out, so all its neighbours must be taken.
        neighbours = adj[branch_v] & rem
        search(rem & ~(1 << branch_v) & ~neighbours,
               chosen + _popcount(neighbours))

    search(remaining, 0)
    return forced + best[0]


def solve_text(text):
    """Solve all cases in one input text, return list of answers."""
    data = list(map(int, text.split()))
    if not data:
        return []
    pos = 0
    t = data[pos]
    pos += 1
    answers = []
    for _ in range(t):
        if pos + 1 >= len(data):
            break
        n, m = data[pos], data[pos + 1]
        pos += 2
        edges = []
        for _ in range(m):
            if pos + 1 >= len(data):
                break
            edges.append((data[pos], data[pos + 1]))
            pos += 2
        answers.append(minimum_vertex_cover(n, edges))
    return answers


def main():
    input_dir = "/input"
    in_files = []
    if os.path.isdir(input_dir):
        in_files = sorted(f for f in os.listdir(input_dir)
                           if f.endswith(".in"))
    if in_files:
        os.makedirs("/output", exist_ok=True)
        for name in in_files:
            with open(os.path.join(input_dir, name), "r",
                      encoding="utf-8") as fh:
                answers = solve_text(fh.read())
            out_name = os.path.splitext(name)[0] + ".out"
            with open(os.path.join("/output", out_name), "w",
                      encoding="utf-8") as fh:
                for ans in answers:
                    fh.write("%d\n" % ans)
        return

    answers = solve_text(sys.stdin.read())
    sys.stdout.write("".join("%d\n" % ans for ans in answers))


if __name__ == "__main__":
    main()
