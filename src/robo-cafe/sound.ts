export type CafeSound = 'pick' | 'chop' | 'sizzle' | 'ready' | 'serve' | 'hint' | 'low';

const tones = {
  pick: [490, 690, 0.09], chop: [180, 95, 0.13], sizzle: [420, 230, 0.42],
  ready: [420, 780, 0.22], serve: [580, 1120, 0.5], hint: [290, 215, 0.18],
  low: [480, 405, 0.22],
} as const;

export function createCafeSound() {
  let context: AudioContext | undefined;
  let output: GainNode | undefined;
  let generation = 0;
  let volume = 0;

  return {
    volume(level: number) {
      if (!level) generation++;
      volume = level;
      if (output && context) output.gain.setValueAtTime(level, context.currentTime);
    },
    async play(effect: CafeSound) {
      if (!volume) return;
      const request = generation;
      try {
        const audio = context ??= new AudioContext();
        if (!output) {
          output = audio.createGain();
          output.gain.value = volume;
          output.connect(audio.destination);
        }
        if (audio.state !== 'running') await audio.resume();
        if (!volume || generation !== request) return;
        const [from, to, duration] = tones[effect];
        const start = audio.currentTime;
        const envelope = audio.createGain();
        envelope.gain.setValueAtTime(0.001, start);
        envelope.gain.exponentialRampToValueAtTime(effect === 'sizzle' ? 0.24 : effect === 'low' ? 0.04 : 0.075, start + 0.016);
        envelope.gain.exponentialRampToValueAtTime(0.001, start + duration);
        envelope.connect(output);
        const voice = effect === 'sizzle' ? audio.createBufferSource() : audio.createOscillator();
        if ('buffer' in voice) {
          const buffer = audio.createBuffer(1, Math.ceil(duration * audio.sampleRate), audio.sampleRate);
          const samples = buffer.getChannelData(0);
          for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * (i % 19 === 0 ? 1 : 0.24);
          voice.buffer = buffer;
        } else {
          voice.type = effect === 'chop' ? 'triangle' : 'sine';
          voice.frequency.setValueAtTime(from, start);
          voice.frequency.exponentialRampToValueAtTime(to, start + duration);
        }
        voice.connect(envelope);
        voice.onended = () => { voice.disconnect(); envelope.disconnect(); };
        voice.start(start);
        voice.stop(start + duration);
      } catch { /* Silent play remains available. */ }
    },
  };
}
