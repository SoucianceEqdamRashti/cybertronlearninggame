import type { Cue } from './physics';

const effects: Record<Cue, number[]> = {
  jump: [260, 440], gem: [740, 1120], pulse: [480, 190], transform: [220, 330, 660],
  discovery: [440, 554, 660, 880], rescue: [523, 784, 1047], failure: [420, 330, 226],
  victory: [392, 523, 659, 784, 1047], hit: [180, 95],
  warning: [310, 390, 510], hostile: [280, 190], stun: [680, 420, 290], deflect: [820, 530],
};

export function createLostWorldSound() {
  let context: AudioContext | undefined;
  let output: GainNode | undefined;
  return {
    unlock() {
      if (!context && typeof AudioContext !== 'undefined') {
        context = new AudioContext();
        output = context.createGain();
        output.connect(context.destination);
      }
      if (context?.state === 'suspended') void context.resume().catch(() => undefined);
    },
    volume(amount: number) {
      if (context && output) output.gain.setTargetAtTime(amount, context.currentTime, 0.015);
    },
    play(cue: Cue) {
      if (!context || !output || context.state !== 'running') return;
      const audio = context;
      const destination = output;
      effects[cue].forEach((frequency, index) => {
        const at = audio.currentTime + index * 0.064;
        const oscillator = audio.createOscillator();
        const volume = audio.createGain();
        oscillator.type = cue === 'pulse' || cue === 'hit' ? 'square' : 'triangle';
        oscillator.frequency.setValueAtTime(frequency, at);
        oscillator.frequency.exponentialRampToValueAtTime(frequency * (cue === 'pulse' ? 0.38 : 0.9), at + 0.08);
        volume.gain.setValueAtTime(0.001, at);
        volume.gain.exponentialRampToValueAtTime(0.11, at + 0.009);
        volume.gain.exponentialRampToValueAtTime(0.001, at + 0.11);
        oscillator.connect(volume).connect(destination);
        oscillator.start(at);
        oscillator.stop(at + 0.12);
      });
    },
  };
}
