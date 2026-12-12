import { writeFile } from 'node:fs/promises';

const rate = 22050;
const beat = 0.48;
const pattern = [60, 67, 72, 67, 63, 70, 75, 70, 65, 72, 77, 72, 58, 65, 70, 65];
const count = Math.round(rate * beat * pattern.length);
const wav = Buffer.alloc(44 + count * 2);
wav.write('RIFF', 0);
wav.writeUInt32LE(wav.length - 8, 4);
wav.write('WAVEfmt ', 8);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20);
wav.writeUInt16LE(1, 22);
wav.writeUInt32LE(rate, 24);
wav.writeUInt32LE(rate * 2, 28);
wav.writeUInt16LE(2, 32);
wav.writeUInt16LE(16, 34);
wav.write('data', 36);
wav.writeUInt32LE(count * 2, 40);
const note = (pitch, time) => Math.sin(2 * Math.PI * 440 * 2 ** ((pitch - 69) / 12) * time);
for (let index = 0; index < count; index += 1) {
  const time = index / rate;
  const slot = Math.min(pattern.length - 1, Math.floor(time / beat));
  const local = time - slot * beat;
  const chord = Math.floor(slot / 4) * 4;
  const envelope = Math.sin(Math.PI * local / beat) ** 2;
  const bassTime = time - chord * beat;
  const bassEnvelope = Math.sin(Math.PI * bassTime / (4 * beat)) ** 2;
  const sample = 0.095 * envelope * note(pattern[slot], local) + 0.04 * bassEnvelope * note(pattern[chord]-12,bassTime);
  wav.writeInt16LE(Math.round(32767 * sample), 44 + index * 2);
}
await writeFile('src/sounds/neon-loop.wav', wav);

for (const [file, melody, volume] of [
  ['pickup', [72, 79, 84], 0.13],
  ['patrol-bump', [55, 48], 0.11],
]) {
  const toneMs = 0.075;
  const tones = Math.round(toneMs * rate);
  const effect = Buffer.alloc(44 + tones * melody.length * 2);
  wav.copy(effect, 0, 0, 44);
  effect.writeUInt32LE(effect.length - 8, 4);
  effect.writeUInt32LE(effect.length - 44, 40);
  for (const [slot, pitch] of melody.entries()) {
    for (let index = 0; index < tones; index += 1) {
      const envelope = Math.sin(Math.PI * index / tones) ** 2;
      effect.writeInt16LE(Math.round(32767 * volume * envelope * note(pitch, index / rate)), 44 + (slot * tones + index) * 2);
    }
  }
  await writeFile(`src/sounds/${file}.wav`, effect);
}
