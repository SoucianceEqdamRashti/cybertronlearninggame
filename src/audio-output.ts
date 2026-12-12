let audioContext: AudioContext | undefined;
const decoded = new Map<string, Promise<AudioBuffer>>();

function audioBuffer(context: AudioContext, url: string): Promise<AudioBuffer> {
  const cached = decoded.get(url);
  if (cached) return cached;
  const data = fetch(url).then(response => {
    if (!response.ok) throw new Error('Audio could not be loaded');
    return response.arrayBuffer();
  }).then(bytes => context.decodeAudioData(bytes)).catch(error => {
    decoded.delete(url);
    throw error;
  });
  decoded.set(url, data);
  if (decoded.size > 16) {
    const oldest = decoded.keys().next().value;
    if (oldest) decoded.delete(oldest);
  }
  return data;
}

export function createAudioOutput(media: HTMLAudioElement, changed = () => {}) {
  const initialVolume = media.volume;
  const probe = initialVolume === 1 ? 0.5 : 1;
  media.volume = probe;
  const nativeVolume = media.volume === probe;
  media.volume = initialVolume;

  let volume = initialVolume;
  let gain: GainNode | undefined;
  let source: AudioBufferSourceNode | undefined;
  let generation = 0;
  let requested = false;

  if (nativeVolume) {
    for (const event of ['play', 'pause', 'ended']) media.addEventListener(event, changed);
  }

  function setVolume(level: number) {
    volume = level;
    if (nativeVolume) media.volume = level;
    else if (gain) gain.gain.value = level;
  }

  async function play() {
    if (nativeVolume) return media.play();

    if (requested) return;
    const request = ++generation;
    requested = true;
    changed();
    try {
      // Some mobile browsers reserve the media element volume for hardware controls.
      const context = audioContext ??= new AudioContext();
      if (!gain) {
        gain = context.createGain();
        gain.gain.value = volume;
        gain.connect(context.destination);
      }
      // Request activation before starting the asynchronous download and decode.
      const resume = context.state === 'running' ? undefined : context.resume();
      const [buffer] = await Promise.all([audioBuffer(context, media.src), resume]);
      if (request !== generation) return;

      const playing = context.createBufferSource();
      playing.buffer = buffer;
      playing.loop = media.loop;
      playing.connect(gain);
      playing.addEventListener('ended', () => {
        playing.disconnect();
        if (source !== playing) return;
        source = undefined;
        requested = false;
        changed();
      }, { once: true });
      playing.start();
      source = playing;
    } catch (error) {
      if (request === generation) {
        requested = false;
        changed();
      }
      throw error;
    }
  }

  function stop(rewind = true) {
    if (nativeVolume) {
      media.pause();
      if (rewind) media.currentTime = 0;
      return;
    }
    generation += 1;
    requested = false;
    const playing = source;
    source = undefined;
    playing?.stop();
    changed();
  }

  return {
    setVolume, play, stop,
    get playing() { return nativeVolume ? !media.paused && !media.ended : requested; },
  };
}
