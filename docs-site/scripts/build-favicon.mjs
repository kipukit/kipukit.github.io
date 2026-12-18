import { join } from "node:path";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const sizes = [16, 32, 48];
const logo = fileURLToPath(new URL("../../brand/kipukit_logo.svg", import.meta.url));
const images = await Promise.all(sizes.map((size) => sharp(logo).resize(size).png().toBuffer()));

const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
for (const [index, size] of sizes.entries()) {
  const entry = 6 + 16 * index;
  const length = images[index].length;
  header[entry] = size;
  header[entry + 1] = size;
  header.writeUInt16LE(1, entry + 4);
  header.writeUInt16LE(32, entry + 6);
  header.writeUInt32LE(length, entry + 8);
  header.writeUInt32LE(offset, entry + 12);
  offset += length;
}

await writeFile(join(process.argv[2], "favicon.ico"), Buffer.concat([header, ...images]));
