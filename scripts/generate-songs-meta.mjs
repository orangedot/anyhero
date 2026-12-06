import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const songsDir = path.join(rootDir, 'public', 'songs');
const outPath = path.join(rootDir, 'src', 'utils', 'builtinSongMidis.js');

function readVlq(buf, state) {
  let val = 0;
  while (state.pos < buf.length) {
    const b = buf[state.pos++];
    val = (val << 7) | (b & 0x7f);
    if ((b & 0x80) === 0) break;
  }
  return val;
}

function extractUniqueMidis(buf) {
  let offset = 0;
  if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF') {
    const rmidIdx = buf.indexOf('MThd');
    if (rmidIdx !== -1) offset = rmidIdx;
  }
  if (buf.length < offset + 14 || buf.toString('ascii', offset, offset + 4) !== 'MThd') {
    return [];
  }
  const ntrks = buf.readUInt16BE(offset + 10);
  const state = { pos: offset + 14 };
  const unique = new Set();

  for (let t = 0; t < ntrks; t++) {
    if (state.pos + 8 > buf.length || buf.toString('ascii', state.pos, state.pos + 4) !== 'MTrk') {
      break;
    }
    const trkLen = buf.readUInt32BE(state.pos + 4);
    const trkEnd = Math.min(buf.length, state.pos + 8 + trkLen);
    state.pos += 8;
    let runningStatus = 0;

    while (state.pos < trkEnd) {
      readVlq(buf, state);
      if (state.pos >= trkEnd) break;
      let status = buf[state.pos];
      if (status & 0x80) {
        state.pos++;
        if (status < 0xf0) runningStatus = status;
      } else {
        status = runningStatus;
      }

      if (status === 0xff) {
        if (state.pos >= trkEnd) break;
        state.pos++;
        const mlen = readVlq(buf, state);
        state.pos += mlen;
      } else if (status === 0xf0 || status === 0xf7) {
        const slen = readVlq(buf, state);
        state.pos += slen;
      } else if (status >= 0x80 && status <= 0xef) {
        const evType = status & 0xf0;
        const ch = status & 0x0f;
        const d1 = state.pos < trkEnd ? buf[state.pos++] : 0;
        if (evType !== 0xc0 && evType !== 0xd0) {
          const d2 = state.pos < trkEnd ? buf[state.pos++] : 0;
          if (evType === 0x90 && d2 > 0 && ch !== 9) {
            unique.add(d1);
          }
        }
      } else {
        break;
      }
    }
    state.pos = trkEnd;
  }

  return Array.from(unique).sort((a, b) => a - b);
}

const files = fs
  .readdirSync(songsDir)
  .filter((f) => /\.(mid|midi)$/i.test(f))
  .sort((a, b) => a.localeCompare(b));

const result = {};
for (const file of files) {
  const buf = fs.readFileSync(path.join(songsDir, file));
  result[`/songs/${file}`] = extractUniqueMidis(buf);
}

fs.writeFileSync(
  outPath,
  `export const BUILTIN_SONG_MIDIS = ${JSON.stringify(result, null, 2)};\n`,
  'utf8'
);
console.log(`Generated ${outPath} (${Object.keys(result).length} songs)`);
