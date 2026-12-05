// SPDX-License-Identifier: MPL-2.0
import { build } from "esbuild";
import { mkdir, copyFile, cp } from "node:fs/promises";
await mkdir("dist", {recursive:true});
await build({entryPoints:["src/main.tsx"],bundle:true,format:"esm",target:"es2020",outfile:"dist/app.js",legalComments:"eof",minify:true});
await copyFile("index.html","dist/index.html");
await cp("dist","../app/build/emu/editor",{recursive:true});
console.log("Editor built: app/build/emu/editor/");
