// Bundles the whole game into one HTML file (dist/index.html) for sharing without a server.
import { build } from "esbuild"; import { execSync } from "node:child_process"; import fs from "node:fs";
fs.mkdirSync("dist", { recursive: true });
fs.writeFileSync("dist/entry.tsx", 'import {createRoot} from "react-dom/client";import Game from "../src/ui/Game";createRoot(document.getElementById("root")!).render(<Game/>);');
await build({ entryPoints: ["dist/entry.tsx"], bundle: true, minify: true, format: "iife", jsx: "automatic", outfile: "dist/app.js", define: { "process.env.NODE_ENV": '"production"' }, target: "es2022" });
execSync("npx tailwindcss -i app/globals.css -o dist/app.css --minify");
let css = fs.readFileSync("dist/app.css", "utf8"); for (const f of ["slab", "sans", "masthead"]) css = css.replace(new RegExp(`url\\([^)]*${f}\\.woff2[^)]*\\)`), `url(data:font/woff2;base64,${fs.readFileSync(`src/ui/fonts/${f}.woff2`).toString("base64")})`);
const js = fs.readFileSync("dist/app.js", "utf8").replace(/<\/script/g, "<\\/script");
fs.writeFileSync("dist/index.html", `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Mayor for Sale</title><meta name="claude:search" content="A satirical 3D city game. You play a corrupt mayor who takes or refuses bribes, hides evidence from a journalist and runs for re-election while a colorful low-poly city shows the results. Also: political sim, city tycoon, deal-making game."><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>${css}</style></head><body><div id="root"></div><script>${js}</script></body></html>`);
console.log("dist/index.html", (fs.statSync("dist/index.html").size / 1024 | 0) + "KB");
