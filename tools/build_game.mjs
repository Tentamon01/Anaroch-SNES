// node tools/build_game.mjs -> out/anaroch_game.sfc: the remake, a plain 8 MB ExHiROM cartridge with battery memory (needs build_assets.py, build_world.py and build_audio.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assemble } from './asm816.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const out = path.join(root, 'out');
const spc = JSON.parse(fs.readFileSync(path.join(out, 'audio', 'spc.json'), 'utf8'));          // (tools/build_audio.mjs)
const { rom: program, syms } = assemble(path.join(root, 'src', 'game.asm'), { banks: 64, defines: { MODE7: 0, SPC_SIZE: spc.size, SPC_ENTRY: spc.entry } });
const places = fs.readFileSync(path.join(out, 'game', 'world_rom.bin'));       // (tools/build_world.py)
// ExHiROM: the game's banks (32 KB, run at $80:8000 on) are the upper halves of the first 4 MB's banks, and again of the
// second 4 MB's, which is what banks $00-$3F show (vectors, header, long addresses). The places fill the lower halves.
const rom = Buffer.alloc(0x800000);
for (let b = 0; b < 64; b++) for (const half of [0, 0x400000]) program.copy(rom, half + b * 0x10000 + 0x8000, b * 0x8000, (b + 1) * 0x8000);
for (let c = 0; c * 0x8000 < places.length; c++) places.copy(rom, (c < 64 ? c * 0x10000 : 0x400000 + (c - 64) * 0x10000), c * 0x8000, (c + 1) * 0x8000);
rom.writeUInt32LE(0x0000FFFF, 0x40FFDC);                                        // the header's checksum, over the whole
const sum = rom.reduce((a, v) => (a + v) & 0xFFFF, 0);
rom.writeUInt16LE(sum ^ 0xFFFF, 0x40FFDC); rom.writeUInt16LE(sum, 0x40FFDE);
fs.writeFileSync(path.join(out, 'anaroch_game.sfc'), rom);
fs.writeFileSync(path.join(out, 'anaroch_game.sym.json'), JSON.stringify(syms, null, 1));
fs.rmSync(path.join(out, 'anaroch_game.bml'), { force: true });                 // (the old two-chip board must not be picked up)
const top = Math.max(...Object.entries(syms).filter(([k, v]) => v < 0x100 && /^[a-z]/.test(k) && k.length > 1).map(([, v]) => v));
console.log('wrote out/anaroch_game.sfc', rom.length, 'bytes; direct page used to $' + top.toString(16));
