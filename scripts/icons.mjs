// Regenerates the PNG app icons from src/app/icon.svg: node scripts/icons.mjs
import sharp from "sharp";

for (const [size, out] of [[180, "src/app/apple-icon.png"], [192, "public/icon-192.png"], [512, "public/icon-512.png"]])
  await sharp("src/app/icon.svg", { density: 600 }).resize(size, size).png().toFile(out);
