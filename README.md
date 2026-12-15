# Kairolys Website — Cloudflare Pages Direct Upload

A static Kairolys product website intended for Cloudflare Pages **Direct Upload**.

## Features
- Product landing page with responsive layout and reduced-motion support.
- Windows and Android download buttons populated from published GitHub Release assets.
- Platform asset matching (Windows EXE/MSI/MSIX and labeled desktop archives; Android APK/APKS).
- Changelog auto-sync from `prabbbz/kairolys-releases`.
  - Searches the repository root and common changelog locations (including `docs/` and `kairolys-website/`) for CHANGELOG / release-notes Markdown or text files.
  - Also supports a changelog text/Markdown file attached as a GitHub Release asset when browser access permits.
  - If a changelog file is not found, displays the latest published GitHub Release notes.
  - Displays release history and syncs on page load, on manual refresh, when the tab becomes visible, and every ten minutes while open.
- No API token is included. The GitHub repository must be public for anonymous browser-side API access.

## Cloudflare Pages — Direct Upload
1. Extract this ZIP. The folder contains `index.html` at its root.
2. In Cloudflare Dashboard, open **Workers & Pages → Create application → Pages → Direct Upload / Drag and drop**.
3. Create a project named `kairolys` (or choose an available name).
4. Upload the extracted folder `kairolys-pages-site` or the ZIP contents. Do not upload a parent folder that nests `index.html` one level deeper.
5. Deploy. Cloudflare will provide a `*.pages.dev` address.

## Automatic data sync
The website fetches:
- `https://api.github.com/repos/prabbbz/kairolys-releases`
- `https://api.github.com/repos/prabbbz/kairolys-releases/releases?per_page=20`
- Repository contents for common CHANGELOG paths.

If your changelog is stored at a different path, add that exact path to `changelogPaths` in `site-config.js`. This only changes the path lookup; no app rebuild is needed beyond uploading the updated static files.

If the repository is private, GitHub's anonymous API will not return its releases/files. Make the repository public or use a small server-side proxy with a securely stored token (never put a GitHub token in this public static website).

## Important behavior
- No fake download links are generated. If a Windows installer or Android APK is not attached to a published release, the corresponding button opens the official Releases page.
- Feature cards describe the product direction and are not a guarantee that every item is available in every app build. The live release notes are the source for version-specific availability.
