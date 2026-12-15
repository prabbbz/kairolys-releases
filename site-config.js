/* Kairolys website configuration.
 * The public GitHub repository is the single source of truth for releases and changelog data.
 */
window.KAIROLYS_CONFIG = Object.freeze({
  owner: "prabbbz",
  repo: "kairolys-releases",
  githubProxyPath: "/api/github",
  portfolioUrl: "https://prabu.prabuggg59.workers.dev/",
  syncIntervalMs: 10 * 60 * 1000,
  changelogPaths: [
    "CHANGELOG.md",
    "changelog.md",
    "CHANGELOG.txt",
    "changelog.txt",
    "KAIROLYS_CHANGELOG.md",
    "docs/CHANGELOG.md",
    "docs/changelog.md",
    "docs/CHANGES.md",
    "kairolys-website/CHANGELOG.md",
    "kairolys-website/changelog.md",
    "release-notes/CHANGELOG.md"
  ]
});
