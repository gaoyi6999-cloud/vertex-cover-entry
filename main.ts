// Exact minimum vertex cover solver.
// Input:  T, then per case: n m, followed by m lines "u v" (0-based).
// Output: one line per case — the size of a minimum vertex cover.
// Method: branch-and-bound. Branch on a maximum-degree vertex v:
//   include v, or exclude v (which forces all of v's neighbours in).
// Lower bound: size of a greedy maximal matching on the remaining graph.
// Self-loops force their vertex; isolated vertices are stripped for free.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

function popcount(x: bigint): number {
  let c = 0;
  while (x !== 0n) { x &= x - 1n; c++; }
  return c;
}

function solveCase(n: number, edges: Array<[number, number]>): number {
  if (n <= 0) return 0;
  const adj: bigint[] = new Array(n).fill(0n);
  const forced = new Set<number>();
  for (const [u, v] of edges) {
    if (u < 0 || v < 0 || u >= n || v >= n) continue;
    if (u === v) { forced.add(u); continue; }
    adj[u] |= 1n << BigInt(v);
    adj[v] |= 1n << BigInt(u);
  }
  let answer = forced.size;
  let active = (1n << BigInt(n)) - 1n;
  for (const v of forced) active &= ~(1n << BigInt(v));
  // Strip isolated vertices.
  for (let v = 0; v < n; v++) {
    if ((active >> BigInt(v)) & 1n) {
      if ((adj[v] & active) === 0n) active &= ~(1n << BigInt(v));
    }
  }
  if (active === 0n) return answer;

  // Greedy upper bound: repeatedly take a maximum-degree vertex.
  function greedyUB(mask: bigint): number {
    let count = 0;
    let m = mask;
    while (m !== 0n) {
      let bestV = -1, bestD = 0;
      for (let v = 0; v < n; v++) {
        if (!((m >> BigInt(v)) & 1n)) continue;
        const d = popcount(adj[v] & m);
        if (d > bestD) { bestD = d; bestV = v; }
      }
      if (bestV === -1 || bestD === 0) break;
      count++;
      m &= ~(1n << BigInt(bestV));
    }
    return count;
  }

  // Lower bound: greedy maximal matching (each matched edge needs >=1 cover vertex).
  function matchingLB(mask: bigint): number {
    let used = 0n, count = 0;
    for (let v = 0; v < n; v++) {
      if (!((mask >> BigInt(v)) & 1n)) continue;
      if ((used >> BigInt(v)) & 1n) continue;
      const nbrs = adj[v] & mask & ~used;
      if (nbrs === 0n) continue;
      const low = nbrs & -nbrs;
      used |= (1n << BigInt(v)) | low;
      count++;
    }
    return count;
  }

  let best = greedyUB(active);
  const memo = new Map<string, number>();

  function branch(mask: bigint, chosen: number): void {
    // Strip isolated vertices inside this subproblem.
    let m = mask;
    for (let v = 0; v < n; v++) {
      if (((m >> BigInt(v)) & 1n) && (adj[v] & m) === 0n) m &= ~(1n << BigInt(v));
    }
    if (m === 0n) { if (chosen < best) best = chosen; return; }
    if (chosen + matchingLB(m) >= best) return;
    const key = m.toString();
    const seen = memo.get(key);
    if (seen !== undefined && seen <= chosen) return;
    memo.set(key, chosen);

    // Leaf reduction: some minimum cover always contains a leaf's neighbour,
    // so take it for free instead of branching.
    for (let v = 0; v < n; v++) {
      if (!((m >> BigInt(v)) & 1n)) continue;
      const nbrs = adj[v] & m;
      if (popcount(nbrs) === 1) {
        branch(m & ~nbrs, chosen + 1);
        return;
      }
    }

    // Pick maximum-degree vertex.
    let pick = -1, pickD = -1;
    for (let v = 0; v < n; v++) {
      if (!((m >> BigInt(v)) & 1n)) continue;
      const d = popcount(adj[v] & m);
      if (d > pickD) { pickD = d; pick = v; }
    }
    const vBit = 1n << BigInt(pick);
    const nbrs = adj[pick] & m;
    // Branch 1: include v.
    branch(m & ~vBit, chosen + 1);
    // Branch 2: exclude v -> all neighbours must be included.
    branch(m & ~vBit & ~nbrs, chosen + popcount(nbrs));
  }

  branch(active, 0);
  return answer + best;
}

export function solve(input: string): string {
  const nums = input.trim().split(/\s+/).filter(Boolean).map(Number);
  if (nums.length === 0) return "";
  let i = 0;
  const t = nums[i++];
  const out: string[] = [];
  for (let c = 0; c < t; c++) {
    const n = nums[i++] ?? 0;
    const m = nums[i++] ?? 0;
    const edges: Array<[number, number]> = [];
    for (let e = 0; e < m; e++) {
      const u = nums[i++], v = nums[i++];
      if (u !== undefined && v !== undefined) edges.push([u, v]);
    }
    out.push(String(solveCase(n, edges)));
  }
  return out.join("\n") + (out.length ? "\n" : "");
}

function main(): void {
  const inputDir = process.env.MAKEFUN_INPUT_DIR || "/input";
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  if (existsSync(inputDir)) {
    const files = readdirSync(inputDir).filter((f) => f.endsWith(".in")).sort();
    if (files.length > 0) {
      mkdirSync(outputDir, { recursive: true });
      for (const f of files) {
        const result = solve(readFileSync(join(inputDir, f), "utf8"));
        writeFileSync(join(outputDir, f.replace(/\.in$/, ".out")), result);
      }
      return;
    }
  }
  const data = readFileSync(0, "utf8");
  process.stdout.write(solve(data));
}

main();
