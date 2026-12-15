import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const icons = ["manifest.json", "manifest.webmanifest", "sw.js", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "favicon.ico", "favicon-16.png", "favicon-32.png", "favicon-48.png", "favicon.svg", "apple-touch-icon.png"];
for (const file of icons) {
  copyFileSync(join(root, "public", file), join(dist, file));
}
let html = readFileSync(join(dist, "index.html"), "utf8");
html = html.replace(
  /<meta name="viewport" content="[^"]*"\s*\/?>/,
  '<meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover" />',
);
if (!/<title>/.test(html)) html = html.replace("</head>", "<title>SAGE Skills</title></head>");
html = html.replace(/<title>[^<]*<\/title>/, "<title>SAGE Skills</title>");
html = html.replace(/<link rel="(?:shortcut )?icon"[^>]*>/g, "");
html = html.replace(/<link rel="apple-touch-icon"[^>]*>/g, "");
html = html.replace(/<link rel="manifest" href="[^"]*"\s*\/?>/g, "");
const headLinks = `    <meta name="theme-color" content="#0B1F3A" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="SAGE Skills" />
    <link rel="manifest" href="./manifest.json?v=0.2.17" />
    <link rel="icon" href="./favicon.ico?v=0.2.17" sizes="any" />
    <link rel="icon" type="image/png" sizes="32x32" href="./favicon-32.png?v=0.2.17" />
    <link rel="icon" type="image/png" sizes="16x16" href="./favicon-16.png?v=0.2.17" />
    <link rel="icon" type="image/svg+xml" href="./favicon.svg?v=0.2.17" />
    <link rel="apple-touch-icon" href="./apple-touch-icon.png?v=0.2.17" />
    <style>html,body,#root{height:100dvh;min-height:100dvh}</style>`;
html = html.replace("</head>", `${headLinks}\n  </head>`);
if (!html.includes("serviceWorker.register")) {
  html = html.replace(
    "</body>",
    `    <script>if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(function () {})</script>
  </body>`,
  );
}
writeFileSync(join(dist, "index.html"), html);
console.log("patched", join(dist, "index.html"));
