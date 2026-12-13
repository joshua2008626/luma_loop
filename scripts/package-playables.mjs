// Creates a submission-ready ZIP archive from dist-playables/ with index.html at the root and forward-slash entries.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';

const CRC_TABLE = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = buf => {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const walk = (dir, base = dir, out = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) walk(f, base, out);
    else out.push({ rel: path.relative(base, f).split(path.sep).join('/'), file: f });
  }
  return out.sort((a, b) => a.rel.localeCompare(b.rel));
};

export function zipDirectory(srcDir, outZip) {
  if (!fs.existsSync(path.join(srcDir, 'index.html'))) {
    throw new Error(`index.html missing in ${srcDir}`);
  }
  const files = walk(srcDir), locals = [], centrals = [];
  let offset = 0;
  for (const { rel, file } of files) {
    const raw = fs.readFileSync(file), comp = zlib.deflateRawSync(raw, { level: 9 });
    const name = Buffer.from(rel, 'utf8'), crc = crc32(raw);
    const local = Buffer.alloc(30 + name.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(comp.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(name.length, 26);
    name.copy(local, 30);
    locals.push(local, comp);

    const central = Buffer.alloc(46 + name.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(comp.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    name.copy(central, 46);
    centrals.push(central);
    offset += local.length + comp.length;
  }
  const centralSize = centrals.reduce((a, b) => a + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  const out = Buffer.concat([...locals, ...centrals, eocd]);
  fs.writeFileSync(outZip, out);
  return { files: files.length, bytes: out.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const src = process.argv[2] || 'dist-playables', out = process.argv[3] || 'luma-loop-playables.zip';
  const r = zipDirectory(src, out);
  console.log(`Packaged ${r.files} files into ${out} (${(r.bytes / 1024).toFixed(1)} KiB)`);
}
