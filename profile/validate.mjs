import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CARDS_DIR = path.join(__dirname, "cards");

async function main() {
  const files = (await fs.readdir(CARDS_DIR)).filter((f) => f.endsWith(".svg")).sort();
  if (!files.length) {
    throw new Error("No SVG files found in profile/cards/");
  }

  let failures = 0;
  for (const file of files) {
    const full = path.join(CARDS_DIR, file);
    const content = await fs.readFile(full, "utf8");
    const errors = [];

    if (!content.trimStart().startsWith("<svg ") || !content.trimEnd().endsWith("</svg>")) {
      errors.push("Missing root <svg>...</svg>");
    }
    if (/<script[\s>]/i.test(content)) {
      errors.push("Contains forbidden <script> tag");
    }
    if (/on[a-z]+\s*=/i.test(content)) {
      errors.push("Contains inline event handler");
    }
    if (/href\s*=\s*["']https?:/i.test(content)) {
      errors.push("Contains external HTTP reference");
    }
    if (!content.includes("@font-face") || !content.includes("data:font/woff2;base64,")) {
      errors.push("Missing embedded base64 JetBrains Mono @font-face");
    }
    if (!content.includes("prefers-reduced-motion: reduce")) {
      errors.push("Missing prefers-reduced-motion media query");
    }

    // Verify librsvg / sharp can parse and rasterize the SVG XML without error
    try {
      const meta = await sharp(Buffer.from(content)).metadata();
      if (!meta.width || !meta.height) {
        errors.push("Invalid rasterized dimensions");
      }
    } catch (err) {
      errors.push(`SVG XML/raster parse failed: ${err.message}`);
    }

    const kb = (Buffer.byteLength(content, "utf8") / 1024).toFixed(1);
    if (errors.length) {
      failures += 1;
      console.error(`FAIL ${file} (${kb} KB): ${errors.join("; ")}`);
    } else {
      console.log(`PASS ${file} (${kb} KB)`);
    }
  }

  if (failures > 0) {
    process.exit(1);
  }
  console.log(`\nAll ${files.length} SVG cards passed validation.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
