// The "ultimate" competitive programming topic list, grouped by level.
// This is plain data — no dependencies — shared with the renderer via IPC.

const TOPIC_LIST = [
  {
    level: "Beginner",
    blurb: "The toolbox you need before rating even matters.",
    topics: [
      "Time & Space Complexity (Big-O)",
      "Arrays & Strings",
      "Basic Math (GCD, LCM, Primes, Modulo)",
      "Sorting Algorithms",
      "Binary Search",
      "Two Pointers",
      "Recursion & Backtracking Basics",
      "Standard Library Containers (STL / Collections)",
      "Prefix Sums",
      "Basic Greedy",
    ],
  },
  {
    level: "Intermediate",
    blurb: "Where most of Div 2 B–D and LeetCode Medium live.",
    topics: [
      "Sliding Window",
      "Hashing (Hash Maps / Sets)",
      "Stacks & Queues",
      "Linked Lists",
      "Trees & Binary Search Trees",
      "Graphs: BFS & DFS",
      "Dijkstra / Shortest Paths",
      "Union-Find (DSU)",
      "Dynamic Programming (1D & 2D)",
      "Bit Manipulation",
      "Number Theory (Sieve, Modular Inverse)",
      "Combinatorics Basics",
    ],
  },
  {
    level: "Advanced",
    blurb: "Div 1 territory — structures that make the impossible fast.",
    topics: [
      "Segment Trees & Fenwick (BIT)",
      "Advanced DP (Bitmask, Digit DP, Tree DP)",
      "Minimum Spanning Tree (Kruskal / Prim)",
      "Topological Sort",
      "Strongly Connected Components",
      "Trie",
      "String Algorithms (KMP, Z-function)",
      "Advanced Greedy & Exchange Arguments",
      "Sqrt Decomposition",
      "Heavy-Light Decomposition Basics",
      "Game Theory Basics",
    ],
  },
  {
    level: "Expert",
    blurb: "The rare tools that separate red from orange.",
    topics: [
      "Max Flow / Bipartite Matching",
      "Suffix Array / Suffix Automaton",
      "Persistent Data Structures",
      "Centroid Decomposition",
      "Convex Hull Trick / Li Chao Tree",
      "FFT / NTT",
      "Advanced Number Theory",
      "Heavy Combinatorics & Probability",
      "Randomized Algorithms",
      "Aho-Corasick / Suffix Trees",
    ],
  },
];

module.exports = { TOPIC_LIST };
