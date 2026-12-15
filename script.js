(() => {
  "use strict";
  const cfg = window.KAIROLYS_CONFIG || { owner: "prabbbz", repo: "kairolys-releases", syncIntervalMs: 300000, changelogPaths: [] };
  const apiRoot = cfg.githubProxyPath || "/api/github";
  const releasesUrl = `https://github.com/${cfg.owner}/${cfg.repo}/releases`;
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  const $ = (selector) => document.querySelector(selector);
  const setText = (selector, text) => { const node = $(selector); if (node) node.textContent = text; };
  const sizeLabel = (bytes) => {
    if (!Number.isFinite(bytes) || bytes <= 0) return "SIZE NOT PROVIDED";
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };
  const dateLabel = (value) => {
    if (!value) return "DATE NOT PROVIDED";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "DATE NOT PROVIDED";
    return new Intl.DateTimeFormat("en", { day: "2-digit", month: "short", year: "numeric" }).format(date);
  };
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

  function inlineMarkdown(value) {
    let text = escapeHtml(value);
    text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1 ↗</a>');
    text = text.replace(/`([^`]+)`/g, "<code>$1</code>");
    text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    text = text.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, "$1<em>$2</em>");
    return text;
  }

  function markdownToHtml(markdown) {
    const lines = String(markdown || "").replace(/\r\n?/g, "\n").split("\n");
    const output = [];
    let listOpen = false;
    let paragraph = [];
    const closeList = () => { if (listOpen) { output.push("</ul>"); listOpen = false; } };
    const flushParagraph = () => {
      if (paragraph.length) { output.push(`<p>${paragraph.map(inlineMarkdown).join("<br>")}</p>`); paragraph = []; }
    };
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) { flushParagraph(); closeList(); continue; }
      const heading = line.match(/^(#{1,4})\s+(.+)$/);
      if (heading) {
        flushParagraph(); closeList();
        const level = Math.min(heading[1].length + 1, 5);
        output.push(`<h${level}>${inlineMarkdown(heading[2])}</h${level}>`);
        continue;
      }
      if (/^(---+|___+|\*\*\*+)$/.test(line)) { flushParagraph(); closeList(); output.push('<hr class="markdown-rule">'); continue; }
      if (/^>\s?/.test(line)) { flushParagraph(); closeList(); output.push(`<blockquote>${inlineMarkdown(line.replace(/^>\s?/, ""))}</blockquote>`); continue; }
      const bullet = line.match(/^[-*+]\s+(.+)$/);
      if (bullet) {
        flushParagraph();
        if (!listOpen) { output.push("<ul>"); listOpen = true; }
        output.push(`<li>${inlineMarkdown(bullet[1])}</li>`);
        continue;
      }
      const numbered = line.match(/^\d+[.)]\s+(.+)$/);
      if (numbered) {
        flushParagraph();
        if (!listOpen) { output.push('<ul class="numbered-list">'); listOpen = true; }
        output.push(`<li>${inlineMarkdown(numbered[1])}</li>`);
        continue;
      }
      paragraph.push(line);
    }
    flushParagraph(); closeList();
    return output.join("\n") || '<p class="empty-note">No changelog content has been published yet.</p>';
  }

  function isSourceArchive(asset) {
    return /(^|[._ -])(source|sources|src|checksums?|sha256|symbols?|debug)([._ -]|$)/i.test(asset.name || "") || /^source code/i.test(asset.name || "");
  }
  function isWindowsAsset(asset) {
    if (isSourceArchive(asset)) return false;
    const name = (asset.name || "").toLowerCase();
    const ext = name.match(/\.([a-z0-9]+)$/)?.[1] || "";
    if (["exe", "msi", "msix", "msixbundle", "appx", "appinstaller"].includes(ext)) return true;
    if (["zip", "7z", "rar"].includes(ext)) {
      if (/(android|\bapk\b|macos|\bmac\b|linux|source|src)/i.test(name)) return false;
      return /(windows|win64|win32|win-x64|desktop|setup|installer|x64|x86_64|kairolys)/i.test(name);
    }
    return false;
  }
  function isAndroidAsset(asset) {
    if (isSourceArchive(asset)) return false;
    return /\.(apk|apks|xapk)$/i.test(asset.name || "");
  }
  function publishedReleases(releases) {
    return (Array.isArray(releases) ? releases : []).filter((release) => release && !release.draft && Array.isArray(release.assets));
  }
  function pickPlatformAsset(releases, test) {
    for (const release of releases) {
      const asset = (release.assets || []).find(test);
      if (asset) return { release, asset };
    }
    return null;
  }
  function platformButton(platform, match) {
    const card = $(`#${platform}-card`);
    const button = $(`#${platform}-download`);
    const version = $(`#${platform}-version`);
    const file = $(`#${platform}-file`);
    const note = $(`#${platform}-note`);
    if (!button) return;
    if (!match) {
      button.href = releasesUrl;
      button.querySelector("span").textContent = "VIEW ALL RELEASES";
      if (version) version.textContent = "NO MATCHING BUILD FOUND";
      if (file) file.textContent = "CHECK RELEASE ASSETS";
      if (note) note.textContent = "No matching installer was detected. Open GitHub Releases to inspect published files.";
      card?.classList.add("download-unavailable");
      return;
    }
    const { release, asset } = match;
    button.href = asset.browser_download_url || release.html_url || releasesUrl;
    button.querySelector("span").textContent = platform === "windows" ? "DOWNLOAD FOR WINDOWS" : "DOWNLOAD FOR ANDROID";
    if (version) version.textContent = release.tag_name || release.name || "LATEST BUILD";
    if (file) file.textContent = `${asset.name} · ${sizeLabel(asset.size)}`;
    if (note) note.textContent = `Published ${dateLabel(release.published_at || release.created_at)} · Official GitHub asset.`;
    card?.classList.remove("download-unavailable");
  }

  async function githubJson(path) {
    // Requests go through a same-origin Cloudflare Pages Function.
    // The GitHub token stays server-side in the encrypted GITHUB_TOKEN secret.
    const proxyUrl = `${apiRoot}?path=${encodeURIComponent(path || "")}`;
    const response = await fetch(proxyUrl, {
      headers: { Accept: "application/vnd.github+json" },
      cache: "no-store"
    });
    if (!response.ok) {
      let detail = "";
      try { detail = (await response.clone().json()).message || ""; } catch { /* no JSON body */ }
      const error = new Error(detail || `GitHub proxy returned ${response.status}`);
      error.status = response.status;
      throw error;
    }
    return response.json();
  }

  async function fetchChangelogFile(defaultBranch, releases = []) {
    const candidates = [];
    let rootEntries = [];
    try {
      const root = await githubJson(`/contents?ref=${encodeURIComponent(defaultBranch)}`);
      if (Array.isArray(root)) {
        rootEntries = root;
        const changelogPattern = /^(change.?log|changes|release.?notes)([-_.].*)?\.(md|markdown|txt)$/i;
        root.filter((item) => item.type === "file" && changelogPattern.test(item.name || ""))
          .forEach((item) => candidates.push(item.path));
        const usefulDirs = root.filter((item) => item.type === "dir" && /^(docs|documentation|release-notes|changelog|kairolys-website)$/i.test(item.name || ""));
        for (const dir of usefulDirs) {
          try {
            const entries = await githubJson(`/contents/${encodeURIComponent(dir.name)}?ref=${encodeURIComponent(defaultBranch)}`);
            if (Array.isArray(entries)) {
              entries.filter((entry) => entry.type === "file" && changelogPattern.test(entry.name || ""))
                .forEach((entry) => candidates.push(entry.path || `${dir.name}/${entry.name}`));
            }
          } catch { /* Optional directories are not required. */ }
        }
        // Configured nested paths are only queried when their parent directory exists.
        for (const configuredPath of (cfg.changelogPaths || [])) {
          const parts = configuredPath.split("/");
          const basename = parts[parts.length - 1];
          if (!changelogPattern.test(basename)) continue;
          if (parts.length === 1) {
            if (rootEntries.some((entry) => entry.type === "file" && entry.name.toLowerCase() === basename.toLowerCase())) candidates.push(configuredPath);
          } else if (rootEntries.some((entry) => entry.type === "dir" && entry.name.toLowerCase() === parts[0].toLowerCase())) {
            candidates.push(configuredPath);
          }
        }
      }
    } catch { /* If repository browsing is unavailable, use release notes below. */ }

    for (const filePath of [...new Set(candidates)]) {
      try {
        const data = await githubJson(`/contents/${filePath.split("/").map(encodeURIComponent).join("/")}?ref=${encodeURIComponent(defaultBranch)}`);
        if (data && data.type === "file" && data.content) {
          const binary = atob(data.content.replace(/\s/g, ""));
          const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
          const content = new TextDecoder("utf-8").decode(bytes);
          if (content.trim()) return { path: data.path || filePath, content, sha: data.sha || "" };
        }
      } catch { /* Continue with the next discovered changelog. */ }
    }

    // Also support a CHANGELOG.md / release-notes file uploaded as a release asset.
    for (const release of releases) {
      const changelogAsset = (release.assets || []).find((asset) =>
        /(?:change.?log|release.?notes|changes).*\.(md|markdown|txt)$/i.test(asset.name || "")
      );
      if (!changelogAsset?.browser_download_url) continue;
      try {
        const response = await fetch(changelogAsset.browser_download_url, { cache: "no-store" });
        if (response.ok) {
          const content = await response.text();
          if (content.trim()) return { path: `release asset: ${changelogAsset.name}`, content, sha: "release asset" };
        }
      } catch { /* If asset CORS is unavailable, fall back to the release description. */ }
    }
    return null;
  }

  function renderHistory(releases) {
    const target = $("#release-history");
    if (!target) return;
    if (!releases.length) {
      target.innerHTML = '<div class="history-empty">No public releases found yet.</div>';
      setText("#release-count", "00");
      return;
    }
    setText("#release-count", String(releases.length).padStart(2, "0"));
    target.innerHTML = releases.slice(0, 7).map((release, index) => {
      const version = escapeHtml(release.tag_name || release.name || "Untitled release");
      const name = escapeHtml(release.name && release.name !== release.tag_name ? release.name : "Kairolys update");
      const date = escapeHtml(dateLabel(release.published_at || release.created_at));
      const prerelease = release.prerelease ? '<span class="pre-tag">PRE-RELEASE</span>' : "";
      const url = escapeHtml(release.html_url || releasesUrl);
      return `<a class="history-item ${index === 0 ? "history-item-current" : ""}" href="${url}" target="_blank" rel="noopener"><span class="history-index">${String(index + 1).padStart(2, "0")}</span><span class="history-copy"><b>${version}</b><small>${name}</small></span><span class="history-date">${date}</span>${prerelease}</a>`;
    }).join("");
  }

  function renderReleaseNotes(release) {
    const heading = release?.name || release?.tag_name || "Latest release notes";
    setText("#changelog-heading", heading);
    setText("#changelog-source", "GITHUB RELEASE NOTES");
    const body = release?.body?.trim();
    const content = $("#changelog-content");
    if (content) content.innerHTML = body ? markdownToHtml(body) : '<p class="empty-note">This GitHub Release does not include a description yet. Open the release page to see its assets and details.</p>';
    setText("#changelog-updated", `RELEASE ${release?.tag_name || "—"} · ${dateLabel(release?.published_at || release?.created_at)}`);
  }

  function setSyncState(state, message, timestamp = "") {
    const root = $("#sync-status");
    root?.setAttribute("data-state", state);
    setText("#sync-label", message);
    setText("#sync-time", timestamp);
  }

  async function syncFromGitHub() {
    const button = $("#sync-button");
    if (button?.disabled) return;
    if (button) { button.disabled = true; button.classList.add("is-loading"); }
    setSyncState("loading", "SYNCING WITH GITHUB…", "");
    try {
      const [repo, rawReleases] = await Promise.all([
        githubJson(""),
        githubJson("/releases?per_page=20")
      ]);
      const releases = publishedReleases(rawReleases).sort((a, b) => new Date(b.published_at || b.created_at || 0) - new Date(a.published_at || a.created_at || 0));
      const stableReleases = releases.filter((release) => !release.prerelease);
      const preferredReleases = stableReleases.length ? stableReleases : releases;
      const latest = preferredReleases[0] || releases[0] || null;

      setText("#latest-version", latest?.tag_name || latest?.name || "NO RELEASE YET");
      setText("#latest-date", latest ? dateLabel(latest.published_at || latest.created_at) : "—");
      setText("#hero-status", latest ? `LATEST ${latest.tag_name || latest.name}` : "RELEASES NOT PUBLISHED");
      platformButton("windows", pickPlatformAsset(preferredReleases, isWindowsAsset));
      platformButton("android", pickPlatformAsset(preferredReleases, isAndroidAsset));
      renderHistory(releases);

      const changelog = await fetchChangelogFile(repo.default_branch || "main", releases);
      if (changelog) {
        setText("#changelog-heading", changelog.path.split("/").pop());
        setText("#changelog-source", `SYNCED FILE · ${changelog.path}`);
        const content = $("#changelog-content");
        if (content) content.innerHTML = markdownToHtml(changelog.content);
        setText("#changelog-updated", `BRANCH ${repo.default_branch || "main"} · FILE SHA ${changelog.sha.slice(0, 7) || "LATEST"}`);
      } else if (latest) {
        renderReleaseNotes(latest);
      } else {
        setText("#changelog-heading", "No updates published yet.");
        setText("#changelog-source", "WAITING FOR CHANGELOG");
        const content = $("#changelog-content");
        if (content) content.innerHTML = '<p class="empty-note">No CHANGELOG file or published GitHub Release notes were found. Add a changelog file to the repository or publish a release and it will appear here automatically.</p>';
        setText("#changelog-updated", "NO CHANGELOG SOURCE FOUND");
      }
      const now = new Date();
      setSyncState("success", "LIVE FROM GITHUB", `LAST SYNC ${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`);
    } catch (error) {
      console.error("Kairolys GitHub sync failed:", error);
      const status = error.status ? `HTTP ${error.status}` : "NETWORK ERROR";
      const errorHint = [403, 429].includes(error.status)
        ? "GitHub membatasi request. Periksa GITHUB_TOKEN di Cloudflare Pages Settings → Variables and Secrets."
        : error.status === 503
          ? "GITHUB_TOKEN belum dipasang sebagai Secret pada Cloudflare Pages."
          : "Periksa koneksi GitHub dan konfigurasi Pages Function.";
      setSyncState("error", `GITHUB SYNC FAILED · ${status}`, "OPEN REPOSITORY");
      setText("#latest-version", "UNAVAILABLE");
      setText("#latest-date", "—");
      setText("#hero-status", "CHECK GITHUB RELEASES");
      setText("#changelog-heading", "Unable to sync right now.");
      setText("#changelog-source", "SYNC ERROR");
      const content = $("#changelog-content");
      if (content) content.innerHTML = `<p class="empty-note">${escapeHtml(errorHint)} (${escapeHtml(status)}).</p><p><a href="${releasesUrl}" target="_blank" rel="noopener">Open Kairolys GitHub Releases ↗</a></p>`;
      setText("#changelog-updated", "LIVE DATA WILL RETRY AUTOMATICALLY");
    } finally {
      if (button) { button.disabled = false; button.classList.remove("is-loading"); }
    }
  }

  // Mobile navigation.
  const menuButton = $("#menu-toggle");
  const nav = $("#primary-nav");
  function closeMenu() {
    nav?.classList.remove("open");
    menuButton?.setAttribute("aria-expanded", "false");
    menuButton?.setAttribute("aria-label", "Open navigation");
  }
  menuButton?.addEventListener("click", () => {
    const open = menuButton.getAttribute("aria-expanded") !== "true";
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    nav?.classList.toggle("open", open);
  });
  nav?.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeMenu));
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeMenu(); });

  // Scroll progress, reveal and back-to-top.
  const progress = $("#scroll-progress");
  const backTop = $("#back-top");
  const onScroll = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (progress) progress.style.width = `${max > 0 ? Math.min(100, window.scrollY / max * 100) : 0}%`;
    backTop?.classList.toggle("visible", window.scrollY > 600);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  backTop?.addEventListener("click", () => window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" }));
  if (!reducedMotion && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries, instance) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) { entry.target.classList.add("visible"); instance.unobserve(entry.target); }
      });
    }, { threshold: 0.1, rootMargin: "0px 0px -36px 0px" });
    document.querySelectorAll(".reveal").forEach((item) => observer.observe(item));
  } else {
    document.querySelectorAll(".reveal").forEach((item) => item.classList.add("visible"));
  }
  const year = $("#year");
  if (year) year.textContent = String(new Date().getFullYear());
  $("#sync-button")?.addEventListener("click", syncFromGitHub);
  const portfolioLink = cfg.portfolioUrl;
  document.querySelectorAll('[data-portfolio-link]').forEach((link) => { link.href = portfolioLink; });

  syncFromGitHub();
  const syncTimer = window.setInterval(() => {
    if (document.visibilityState === "visible") syncFromGitHub();
  }, Math.max(60000, cfg.syncIntervalMs || 300000));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") syncFromGitHub();
  });
  window.addEventListener("pagehide", () => window.clearInterval(syncTimer), { once: true });
})();
