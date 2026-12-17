import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(__dirname, "config.json");
const CARDS_DIR = path.join(__dirname, "cards");
const PORT = Number(process.env.PORT || 4173);

function buildPreviewHtml(config) {
  const projects = (config.projects ?? []).slice(0, 4);
  const links = config.links ?? [];

  const renderStack = (mode) => {
    const img = (name, alt, cls = "full") =>
      `<img class="${cls}" src="/profile/cards/${name}-${mode}.svg" alt="${alt}">`;

    let projHtml = "";
    if (projects.length > 0) {
      projHtml += `<div class="row">${img("projects-heading", "Projects")}</div>`;
      for (let i = 0; i < projects.length; i += 2) {
        const pair = projects
          .slice(i, i + 2)
          .map(
            (p, j) =>
              `<a class="half" href="${p.url}" target="_blank" rel="noreferrer">${img(`project-${i + j + 1}`, p.name, "fill")}</a>`
          )
          .join("");
        projHtml += `<div class="row pair">${pair}</div>`;
      }
    }

    const linksHtml = links
      .map(
        (l) =>
          `<a class="quarter" href="${l.url}" target="_blank" rel="noreferrer">${img(`link-${l.id}`, l.label, "fill")}</a>`
      )
      .join("");

    return `
      <div class="gh-readme ${mode}">
        <div class="gh-header-bar"><span>${config.username}</span> / README.md</div>
        <div class="cards">
          <div class="row">${img("header", "Header")}</div>
          <div class="row">${img("about", "About")}</div>
          <div class="row">${img("stack", "Stack")}</div>
          <div class="row pair">
            <div class="half">${img("stats", "Stats", "fill")}</div>
            <div class="half">${img("languages", "Languages", "fill")}</div>
          </div>
          <div class="row">${img("streak", "Streak")}</div>
          ${projHtml}
          <div class="row quad">${linksHtml}</div>
          <div class="row">${img("footer", "Footer")}</div>
        </div>
      </div>`;
  };

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${config.username} — GitHub Profile README Preview</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
    background: #0d1117;
    color: #e6edf3;
    transition: background 0.2s ease, color 0.2s ease;
  }
  body.light-page {
    background: #ffffff;
    color: #1f2328;
  }
  .toolbar {
    position: sticky;
    top: 0;
    z-index: 20;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 24px;
    background: rgba(13, 17, 23, 0.9);
    border-bottom: 1px solid #30363d;
    backdrop-filter: blur(8px);
  }
  body.light-page .toolbar {
    background: rgba(246, 248, 250, 0.92);
    border-bottom-color: #d0d7de;
  }
  .brand { font-weight: 600; font-size: 14px; }
  .controls { display: flex; gap: 8px; }
  button {
    cursor: pointer;
    border: 1px solid #30363d;
    background: #161b22;
    color: #e6edf3;
    border-radius: 8px;
    padding: 6px 14px;
    font-size: 13px;
    font-weight: 500;
  }
  body.light-page button {
    border-color: #d0d7de;
    background: #ffffff;
    color: #1f2328;
  }
  button.active,
  body.light-page button.active {
    border-color: #e1141a;
    background: #e1141a;
    color: #ffffff;
  }
  main {
    display: flex;
    justify-content: center;
    gap: 32px;
    padding: 28px 20px 64px;
    flex-wrap: wrap;
  }
  .gh-readme {
    width: 100%;
    max-width: 896px;
    border-radius: 10px;
    padding: 20px 24px 24px;
  }
  .gh-readme.dark {
    background: #0d1117;
    border: 1px solid #30363d;
    color: #e6edf3;
  }
  .gh-readme.light {
    background: #ffffff;
    border: 1px solid #d0d7de;
    color: #1f2328;
  }
  .gh-header-bar {
    font-size: 12px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    opacity: 0.72;
    margin-bottom: 16px;
  }
  .gh-header-bar span { font-weight: 700; opacity: 1; }
  .cards { display: flex; flex-direction: column; gap: 12px; }
  .row { width: 100%; }
  .row img.full, .row img.fill { display: block; width: 100%; height: auto; }
  .pair { display: flex; justify-content: space-between; gap: 2%; }
  .half { width: 49%; display: block; }
  .quad { display: flex; justify-content: space-between; gap: 2.66%; }
  .quarter { width: 23%; display: block; }
  .hidden { display: none !important; }
</style>
</head>
<body>
  <div class="toolbar">
    <div class="brand">${config.username} / README.md — GitHub width (896px)</div>
    <div class="controls">
      <button id="btn-dark" class="active">Dark</button>
      <button id="btn-light">Light</button>
      <button id="btn-both">Side by side</button>
    </div>
  </div>
  <main>
    <div id="view-dark">${renderStack("dark")}</div>
    <div id="view-light" class="hidden">${renderStack("light")}</div>
  </main>
  <script>
    const d = document.getElementById("view-dark");
    const l = document.getElementById("view-light");
    const bD = document.getElementById("btn-dark");
    const bL = document.getElementById("btn-light");
    const bB = document.getElementById("btn-both");
    function setMode(m) {
      bD.classList.toggle("active", m === "dark");
      bL.classList.toggle("active", m === "light");
      bB.classList.toggle("active", m === "both");
      d.classList.toggle("hidden", m === "light");
      l.classList.toggle("hidden", m === "dark");
      document.body.classList.toggle("light-page", m === "light");
    }
    bD.onclick = () => setMode("dark");
    bL.onclick = () => setMode("light");
    bB.onclick = () => setMode("both");
    const q = new URLSearchParams(location.search).get("mode");
    if (q === "light" || q === "both") setMode(q);
  </script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://localhost:${PORT}`);
    if (url.pathname === "/" || url.pathname === "/index.html") {
      const config = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"));
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      res.end(buildPreviewHtml(config));
      return;
    }

    if (url.pathname.startsWith("/profile/cards/") && url.pathname.endsWith(".svg")) {
      const filename = path.basename(url.pathname);
      const filePath = path.join(CARDS_DIR, filename);
      const svg = await fs.readFile(filePath, "utf8");
      res.writeHead(200, { "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": "no-store" });
      res.end(svg);
      return;
    }

    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not found");
  } catch (err) {
    res.writeHead(500, { "Content-Type": "text/plain" });
    res.end(err.message);
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Preview server running at http://127.0.0.1:${PORT}`);
});
