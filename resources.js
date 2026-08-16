// Curated, dependency-free data — plain objects, no fetching. Every link
// below was checked to make sure it still resolves to the resource named.

const RESOURCE_GROUPS = [
  {
    group: "Handbooks & Guides",
    items: [
      {
        name: "Competitive Programmer's Handbook",
        note: "Antti Laaksonen's free, classic CP book — start to finish.",
        url: "https://cses.fi/book/book.pdf",
      },
      {
        name: "CP-Algorithms",
        note: "Reference wiki for algorithms & data structures, with proofs and code.",
        url: "https://cp-algorithms.com/",
      },
      {
        name: "USACO Guide",
        note: "Structured roadmap from Bronze to Platinum, usable by anyone.",
        url: "https://usaco.guide/",
      },
    ],
  },
  {
    group: "GitHub Repositories",
    items: [
      {
        name: "KACTL (KTH Notebook)",
        note: "KTH's ICPC reference document — short, battle-tested C++ snippets.",
        url: "https://github.com/kth-competitive-programming/kactl",
      },
      {
        name: "tourist's algo library",
        note: "Code library from Gennady Korotkevich (tourist), the top-rated CF coder.",
        url: "https://github.com/the-tourist/algo",
      },
      {
        name: "cp-algorithms/cp-algorithms",
        note: "Source repo behind the CP-Algorithms site — browsable offline.",
        url: "https://github.com/cp-algorithms/cp-algorithms",
      },
    ],
  },
  {
    group: "YouTube — Topic-wise Tutorials",
    items: [
      {
        name: "Errichto",
        note: "Contest-level tutorials, live problem-solving, and advice from an ICPC finalist.",
        url: "https://www.youtube.com/errichto",
      },
      {
        name: "take U forward (Striver)",
        note: "Beginner-friendly DSA & CP playlists, topic by topic — A2Z DSA course.",
        url: "https://www.youtube.com/@takeUforward",
      },
    ],
  },
  {
    group: "Practice Sheets",
    items: [
      {
        name: "CSES Problem Set",
        note: "400 problems covering every core CP topic — the standard practice set.",
        url: "https://cses.fi/problemset/",
      },
      {
        name: "NeetCode Roadmap",
        note: "Curated LeetCode problem list organized by pattern/topic.",
        url: "https://neetcode.io/",
      },
    ],
  },
];

module.exports = { RESOURCE_GROUPS };
