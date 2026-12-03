// node tools/build_game.mjs -> out/anaroch_game.sfc: the remake, a plain 4 MB LoROM cartridge with battery memory (needs build_assets.py, build_world.py and build_audio.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assemble } from './asm816.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const out = path.join(root, 'out');
const spc = JSON.parse(fs.readFileSync(path.join(out, 'audio', 'spc.json'), 'utf8'));          // (tools/build_audio.mjs)
const { rom, syms } = assemble(path.join(root, 'src', 'game.asm'), { banks: 128, defines: { MODE7: 0, SPC_SIZE: spc.size, SPC_ENTRY: spc.entry } });
const places = fs.readFileSync(path.join(out, 'game', 'world_rom.bin'));       // (tools/build_world.py): banks 64 on
if (rom.subarray(0x200000).some((v) => v)) throw new Error('code or pictures reach into the places half of the cartridge');
places.copy(rom, 0x200000);
rom.writeUInt32LE(0x0000FFFF, 0x7FDC);                                          // the header's checksum, over the whole
const sum = rom.reduce((a, v) => (a + v) & 0xFFFF, 0);
rom.writeUInt16LE(sum ^ 0xFFFF, 0x7FDC); rom.writeUInt16LE(sum, 0x7FDE);
fs.writeFileSync(path.join(out, 'anaroch_game.sfc'), rom);
fs.writeFileSync(path.join(out, 'anaroch_game.sym.json'), JSON.stringify(syms, null, 1));
fs.rmSync(path.join(out, 'anaroch_game.bml'), { force: true });                 // (the old two-chip board must not be picked up)
const top = Math.max(...Object.entries(syms).filter(([k, v]) => v < 0x100 && /^[a-z]/.test(k) && k.length > 1).map(([, v]) => v));
console.log('wrote out/anaroch_game.sfc', rom.length, 'bytes; direct page used to $' + top.toString(16));
