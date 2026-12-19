// Background music and sound effects. The effects are synthesised, so there are no sound files.

const MUSIC_VOLUME = 0.45;

export async function loadMusic() {
  try {
    const response = await fetch('/api/music');
    if (!response.ok) throw new Error(`status ${response.status}`);
    return await response.json();
  } catch (error) {
    console.warn('No music list, so sound effects only.', error);
    return { tracks: [], fallback: null };
  }
}

function shuffle(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function createAudio() {
  let ctx = null;
  let master;
  let music;
  let effects;
  let noise;
  let muted = false;

  // Must run inside a click: browsers block sound until then.
  function unlock() {
    if (ctx) return;
    try {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 1;
      master.connect(ctx.destination);
      music = ctx.createGain();
      music.gain.value = MUSIC_VOLUME;
      music.connect(master);
      effects = ctx.createGain();
      effects.gain.value = 0.5;
      effects.connect(master);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      ctx.resume();
    } catch (error) {
      console.warn('Sound is unavailable.', error);
      ctx = null;
    }
  }

  function playMusic({ tracks, fallback }) {
    if (!ctx) return;
    let playlist = shuffle(tracks);
    if (playlist.length === 0 && fallback) playlist = [fallback];
    if (playlist.length === 0) return;

    const player = new Audio();
    ctx.createMediaElementSource(player).connect(music);
    let index = 0;

    const playCurrent = () => {
      player.src = playlist[index].url;
      player.play().catch(() => {}); // load failures arrive as 'error' below
    };
    player.addEventListener('ended', () => {
      index = (index + 1) % playlist.length;
      playCurrent();
    });
    player.addEventListener('error', () => {
      const [broken] = playlist.splice(index, 1);
      console.warn(`Skipping a song that would not play: ${broken.title}`);
      if (playlist.length === 0) {
        if (!fallback || broken === fallback) return;
        playlist = [fallback];
      }
      index %= playlist.length;
      playCurrent();
    });
    playCurrent();
  }

  function envelope(start, length, volume) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    gain.connect(effects);
    return gain;
  }

  function tone({ freq, to = freq, at = 0, length = 0.2, volume = 0.3, type = 'sine' }) {
    const start = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + length);
    osc.connect(envelope(start, length, volume));
    osc.start(start);
    osc.stop(start + length);
  }

  function burst({ freq, length, volume, type = 'bandpass' }) {
    const start = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    source.connect(filter).connect(envelope(start, length, volume));
    source.start(start);
    source.stop(start + length);
  }

  const sounds = {
    go() {
      for (const [freq, volume] of [[880, 0.4], [2217, 0.16], [3520, 0.08]]) tone({ freq, length: 0.9, volume });
    },
    hit() {
      burst({ freq: 3200, length: 0.12, volume: 0.9 });
      tone({ freq: 523, to: 494, length: 0.28, volume: 0.2, type: 'square' });
      tone({ freq: 787, to: 740, length: 0.2, volume: 0.14, type: 'square' });
    },
    tumble() {
      burst({ freq: 4200, length: 0.08, volume: 0.45 });
      tone({ freq: 932, to: 880, length: 0.16, volume: 0.09, type: 'square' });
    },
    miss() {
      burst({ freq: 260, length: 0.14, volume: 0.6, type: 'lowpass' });
      tone({ freq: 130, to: 70, length: 0.16, volume: 0.4 });
    },
    gold() {
      [784, 988, 1175, 1568].forEach((freq, i) => {
        tone({ freq, at: i * 0.07, length: 0.3, volume: 0.28, type: 'triangle' });
      });
    },
    clown() {
      tone({ freq: 1400, to: 260, length: 0.7, volume: 0.35 });
    },
    cleared() {
      const now = ctx.currentTime;
      music.gain.setTargetAtTime(MUSIC_VOLUME * 0.2, now, 0.05);
      music.gain.setTargetAtTime(MUSIC_VOLUME, now + 2.5, 0.4);
      [523, 659, 784, 659, 784, 1047].forEach((freq, i) => {
        const length = i === 5 ? 1.1 : 0.24;
        tone({ freq, at: i * 0.2, length, volume: 0.16, type: 'square' });
        tone({ freq: freq * 1.005, at: i * 0.2, length, volume: 0.3, type: 'triangle' });
      });
    },
  };

  return {
    unlock,
    playMusic,
    play(name) {
      if (ctx) sounds[name]();
    },
    toggleMute() {
      muted = !muted;
      if (ctx) master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.02);
      return muted;
    },
  };
}
