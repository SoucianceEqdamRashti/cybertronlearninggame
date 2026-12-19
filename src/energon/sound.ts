const muteKey = 'cybertron-learning-quest.energon.muted';

const effects = {
  correct: { pitch: 520, finish: 955, seconds: 0.13, wave: 'square', volume: 0.042 },
  wrong: { pitch: 210, finish: 90, seconds: 0.18, wave: 'sine', volume: 0.17 },
  purr: { pitch: 108, finish: 87, seconds: 0.55, wave: 'triangle', volume: 0.055 },
} as const;

export function createRescueSound() {
  let muted = false;
  try { muted = localStorage.getItem(muteKey) === 'true'; } catch { /* Storage can be disabled. */ }
  let context: AudioContext | undefined;
  let output: GainNode | undefined;
  let muteRevision = 0;

  function setMuted(value: boolean) {
    muted = value;
    muteRevision++;
    if (output && context) output.gain.setValueAtTime(muted ? 0 : 1, context.currentTime);
    try { localStorage.setItem(muteKey, String(muted)); } catch { /* Keep the choice for this visit. */ }
  }

  async function play(guess: keyof typeof effects) {
    if (muted) return;
    const revision = muteRevision;
    try {
      const audio = context ??= new AudioContext();
      if (!output) {
        output = audio.createGain();
        output.connect(audio.destination);
      }
      if (audio.state !== 'running') await audio.resume();
      if (muted || revision !== muteRevision) return;

      const effect = effects[guess];
      const start = audio.currentTime;
      const end = start + effect.seconds;
      const voice = audio.createOscillator();
      const envelope = audio.createGain();
      voice.type = effect.wave;
      voice.frequency.setValueAtTime(effect.pitch, start);
      voice.frequency.exponentialRampToValueAtTime(effect.finish, end);
      envelope.gain.setValueAtTime(0.001, start);
      if (guess === 'purr') {
        for (let pulse = 0; pulse < 8; pulse++) {
          envelope.gain.linearRampToValueAtTime(effect.volume * (1 - pulse / 10), start + pulse * 0.065 + 0.026);
          envelope.gain.linearRampToValueAtTime(0.005, start + pulse * 0.065 + 0.059);
        }
      } else {
        envelope.gain.exponentialRampToValueAtTime(effect.volume, start + 0.014);
      }
      envelope.gain.exponentialRampToValueAtTime(0.001, end);
      voice.connect(envelope);
      envelope.connect(output);
      voice.onended = () => { voice.disconnect(); envelope.disconnect(); };
      voice.start(start);
      voice.stop(end);
    } catch { /* Unavailable or blocked audio must not interrupt a round. */ }
  }

  return { get muted() { return muted; }, setMuted, play };
}
