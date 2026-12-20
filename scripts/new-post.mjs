import fs from "node:fs";
import path from "node:path";

const slug = process.argv[2];
const lang = process.argv[3] || "zh";
if (!slug || !/^[a-z0-9-]+$/i.test(slug)) {
  console.error("Usage: npm run new-post -- <slug> [zh|en]");
  process.exit(1);
}
if (!["zh", "en"].includes(lang)) {
  console.error("Language must be zh or en.");
  process.exit(1);
}
const dir = path.join("src", "content", "blog", lang);
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, `${slug}.md`);
if (fs.existsSync(file)) {
  console.error(`File already exists: ${file}`);
  process.exit(1);
}
const today = new Date().toISOString().slice(0, 10);
const template = `---
title: "Untitled"
description: ""
pubDate: ${today}
lang: ${lang}
tags: []
draft: true
comments: true
---

# Heading

Write your article here.
`;
fs.writeFileSync(file, template);
console.log(`Created ${file}`);
const assetsDir = path.join(dir, slug);
fs.mkdirSync(assetsDir, { recursive: true });
console.log(`Assets dir: ${assetsDir}/ (reference files as ./${slug}/<file>)`);
