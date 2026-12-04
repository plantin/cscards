import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripTypeScriptTypes } from 'node:module';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist');
fs.mkdirSync(distDir, { recursive: true });

const visited = new Set();
const orderedFiles = [];

function resolveImport(fromFile, spec) {
  let target = path.resolve(path.dirname(fromFile), spec);
  if (fs.existsSync(target) && fs.statSync(target).isFile()) return target;
  if (fs.existsSync(target + '.ts')) return target + '.ts';
  if (fs.existsSync(target + '.js')) return target + '.js';
  throw new Error(`Cannot resolve import "${spec}" from ${fromFile}`);
}

function walk(entryFile) {
  const full = path.resolve(entryFile);
  if (visited.has(full)) return;
  visited.add(full);
  const src = fs.readFileSync(full, 'utf8');
  const importRe = /^\s*import\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]\s*;?/gm;
  let m;
  while ((m = importRe.exec(src)) !== null) {
    const line = m[0];
    if (/^\s*import\s+type\s+/.test(line)) continue;
    walk(resolveImport(full, m[1]));
  }
  orderedFiles.push(full);
}

walk(path.join(root, 'src', 'main.ts'));

const chunks = [];
for (const file of orderedFiles) {
  const rawTs = fs.readFileSync(file, 'utf8');
  let js = stripTypeScriptTypes(rawTs, { mode: 'strip' });
  // Remove ES module import statements and export keywords for clean single-scope bundle
  js = js.replace(/^\s*import\s+(?:[\s\S]*?\s+from\s+)?['"][^'"]+['"]\s*;?\s*$/gm, '');
  js = js.replace(/^\s*export\s+(async\s+function|function|const|let|var|class)\b/gm, '$1');
  js = js.replace(/^\s*export\s*\{[^}]*\}\s*;?\s*$/gm, '');
  chunks.push(`// === ${path.relative(root, file).replace(/\\/g, '/')} ===\n${js}`);
}

const bundleJs = `(() => {\n'use strict';\n${chunks.join('\n\n')}\n})();\n`;

// Syntax-check the generated bundle via Function constructor parse check
new Function(bundleJs);

const css = fs.readFileSync(path.join(root, 'src', 'styles', 'main.css'), 'utf8');
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

html = html.replace(/<link\s+rel="stylesheet"\s+href="[^"]*main\.css"\s*\/?>/i, () => `<style>\n${css}\n</style>`);
html = html.replace(/<script\s+type="module"\s+src="[^"]*main\.ts"\s*><\/script>/i, () => `<script>\n${bundleJs}\n</script>`);

const outHtml = path.join(distDir, 'index.html');
fs.writeFileSync(outHtml, html, 'utf8');
console.log(`Built standalone dist/index.html (${(fs.statSync(outHtml).size / 1024).toFixed(1)} KB) from ${orderedFiles.length} modules.`);
