//! Edmonds' blossom algorithm — maximum cardinality matching in a general
//! (non-bipartite) graph. O(n³), fine for n = 32 clubs.
//!
//! Adapted from the classic CP-algorithms implementation.

/// adjacency list of allowed edges (unweighted).
fn max_matching(adj: &[Vec<usize>]) -> Vec<Option<usize>> {
    let n = adj.len();
    let mut match_ = vec![usize::MAX; n];
    let mut p = vec![usize::MAX; n];
    let mut base = vec![0usize; n];
    let mut used = vec![false; n];
    let mut blossom = vec![false; n];

    fn lca(mut a: usize, mut b: usize, match_: &[usize], p: &[usize], base: &[usize]) -> usize {
        let n = base.len();
        let mut used_lca = vec![false; n];
        loop {
            a = base[a];
            used_lca[a] = true;
            if match_[a] == usize::MAX {
                break;
            }
            a = p[match_[a]];
        }
        loop {
            b = base[b];
            if used_lca[b] {
                return b;
            }
            b = p[match_[b]];
        }
    }

    fn mark_path(
        mut v: usize,
        b: usize,
        mut children: usize,
        match_: &[usize],
        p: &mut [usize],
        base: &[usize],
        blossom: &mut [bool],
    ) {
        while base[v] != b {
            blossom[base[v]] = true;
            blossom[base[match_[v]]] = true;
            p[v] = children;
            children = match_[v];
            v = p[match_[v]];
        }
    }

    fn find_path(
        root: usize,
        adj: &[Vec<usize>],
        match_: &mut [usize],
        p: &mut [usize],
        base: &mut [usize],
        used: &mut [bool],
        blossom: &mut [bool],
    ) -> usize {
        p.iter_mut().for_each(|x| *x = usize::MAX);
        for (i, b) in base.iter_mut().enumerate() {
            *b = i;
        }
        used.iter_mut().for_each(|x| *x = false);
        let mut q = std::collections::VecDeque::new();
        q.push_back(root);
        used[root] = true;
        while let Some(v) = q.pop_front() {
            for &to in &adj[v] {
                if base[v] == base[to] || match_[v] == to {
                    continue;
                }
                if to == root || (match_[to] != usize::MAX && p[match_[to]] != usize::MAX) {
                    let curbase = lca(v, to, match_, p, base);
                    blossom.iter_mut().for_each(|x| *x = false);
                    mark_path(v, curbase, to, match_, p, base, blossom);
                    mark_path(to, curbase, v, match_, p, base, blossom);
                    for (i, b) in base.iter_mut().enumerate() {
                        if blossom[*b] {
                            *b = curbase;
                            if !used[i] {
                                used[i] = true;
                                q.push_back(i);
                            }
                        }
                    }
                } else if p[to] == usize::MAX {
                    p[to] = v;
                    if match_[to] == usize::MAX {
                        return to;
                    }
                    let m = match_[to];
                    used[m] = true;
                    q.push_back(m);
                }
            }
        }
        usize::MAX
    }

    let mut v = 0;
    while v < n {
        if match_[v] == usize::MAX {
            let endpoint = find_path(
                v,
                adj,
                &mut match_,
                &mut p,
                &mut base,
                &mut used,
                &mut blossom,
            );
            if endpoint != usize::MAX {
                // Augment along the alternating path: cur walks from the free
                // endpoint back toward the root, flipping matched/unmatched
                // edges. Ends when the walk reaches the unmatched root.
                let mut cur = endpoint;
                while cur != usize::MAX {
                    let pv = p[cur];
                    let nv = match_[pv];
                    match_[cur] = pv;
                    match_[pv] = cur;
                    cur = nv;
                }
            }
        }
        v += 1;
    }

    (0..n)
        .map(|i| (match_[i] != usize::MAX).then_some(match_[i]))
        .collect()
}

/// Maximum-cardinality perfect-ish matching over `allowed` edges.
/// Returns partner array (`None` = unmatched).
pub fn perfect_matching(n: usize, allowed: &[Vec<bool>], order_seed: u64) -> Vec<Option<usize>> {
    let mut adj: Vec<Vec<usize>> = vec![Vec::new(); n];
    // Deterministic neighbour order, perturbed per seed for restart variety.
    let mut order: Vec<usize> = (0..n).collect();
    // Simple deterministic shuffle (Fisher–Yates with splitmix).
    let mut s = order_seed;
    let mut next = move || {
        s = s.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = s;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        (z ^ (z >> 31)) as usize
    };
    for i in (1..n).rev() {
        let j = next() % (i + 1);
        order.swap(i, j);
    }
    let rank: Vec<usize> = {
        let mut r = vec![0usize; n];
        for (pos, &v) in order.iter().enumerate() {
            r[v] = pos;
        }
        r
    };
    for i in 0..n {
        let mut nbrs: Vec<usize> = (0..n).filter(|&j| allowed[i][j]).collect();
        nbrs.sort_by_key(|&j| rank[j]);
        adj[i] = nbrs;
    }
    max_matching(&adj)
}
