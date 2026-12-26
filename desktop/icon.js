import { nativeImage } from 'electron';

// A tiny building: b brick, d dark brick, y lit window, s stone
const ART = [
  '................',
  '......ssssss....',
  '......bbbddd....',
  '......bybdyd....',
  '......bbbddd....',
  '....ssssssssss..',
  '....bbbbbddddd..',
  '....bybybdydyd..',
  '....bbbbbddddd..',
  '....bybybdydyd..',
  '....bbbbbddddd..',
  '....bybybdydyd..',
  '....bbbbbddddd..',
  '....byyybdyydd..',
  '....byyybdyydd..',
  '..ssssssssssssss',
].map((row) => row.slice(1).padEnd(16, '.'));
const COLORS = { b: [0xc9, 0x6c, 0x55], d: [0x8b, 0x45, 0x44], y: [0xff, 0xd3, 0x6b], s: [0xec, 0xd3, 0xae] };

export function buildingIcon(scale = 2) {
  const side = 16 * scale;
  const pixels = Buffer.alloc(side * side * 4);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const color = COLORS[ART[Math.floor(y / scale)][Math.floor(x / scale)]];
    if (color) pixels.set([color[2], color[1], color[0], 255], (y * side + x) * 4);
  }
  return nativeImage.createFromBitmap(pixels, { width: side, height: side, scaleFactor: 1 });
}
