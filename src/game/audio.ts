// Web Audio API sound effects synthesizer
let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext {
  if (!audioCtx) audioCtx = new AudioContext();
  return audioCtx;
}

function playTone(freq: number, duration: number, type: OscillatorType = 'square', volume = 0.1) {
  try {
    const ctx = getCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch { /* ignore audio errors */ }
}

function playNoise(duration: number, volume = 0.05) {
  try {
    const ctx = getCtx();
    const bufferSize = ctx.sampleRate * duration;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    source.connect(gain);
    gain.connect(ctx.destination);
    source.start();
  } catch { /* ignore */ }
}

export const SFX = {
  paddleHit: () => playTone(440, 0.1, 'triangle', 0.08),
  brickBreak: () => { playTone(600, 0.08, 'square', 0.06); playNoise(0.05, 0.03); },
  brickHit: () => playTone(300, 0.05, 'square', 0.05),
  powerUp: () => { playTone(800, 0.1, 'sine', 0.08); playTone(1200, 0.15, 'sine', 0.06); },
  laserFire: () => playNoise(0.08, 0.04),
  bossDamage: () => { playTone(150, 0.2, 'sawtooth', 0.08); playNoise(0.1, 0.05); },
  explosion: () => { playNoise(0.3, 0.1); playTone(80, 0.3, 'sawtooth', 0.06); },
  gameOver: () => { playTone(400, 0.3, 'sawtooth', 0.1); setTimeout(() => playTone(200, 0.5, 'sawtooth', 0.08), 300); },
  extraLife: () => { playTone(600, 0.1, 'sine', 0.08); playTone(900, 0.1, 'sine', 0.08); playTone(1200, 0.2, 'sine', 0.06); },
  levelComplete: () => {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => playTone(f, 0.2, 'sine', 0.08), i * 100));
  },
  menuSelect: () => playTone(1000, 0.05, 'square', 0.04),
  loseLife: () => {
    const audio = new Audio('/src/game/freesound_community-game-over-arcade-6435.mp3');
    audio.volume = 0.2;
    audio.play().catch(() => { /* ignore autoplay blocks */ });
  },
  collect: () => {
    const audio = new Audio('/src/game/dragon-studio-arcade-sound-431473.mp3');
    audio.volume = 0.15;
    audio.play().catch(() => { /* ignore autoplay blocks */ });
  },
};

// Simple background music loop using oscillators
let musicNodes: { stop: () => void } | null = null;

export function startMusic() {
  if (musicNodes) {
    const ctx = getCtx();
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    const ctx = getCtx();
    if (ctx.state === 'suspended') ctx.resume();
    const gain = ctx.createGain();
    gain.gain.value = 0.03;
    gain.connect(ctx.destination);

    const notes = [130.81, 146.83, 164.81, 174.61, 196, 174.61, 164.81, 146.83];
    let noteIndex = 0;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = notes[0];
    osc.connect(gain);
    osc.start();

    const interval = setInterval(() => {
      if (ctx.state === 'suspended') return;
      noteIndex = (noteIndex + 1) % notes.length;
      osc.frequency.setValueAtTime(notes[noteIndex], ctx.currentTime);
    }, 400);

    musicNodes = {
      stop: () => {
        clearInterval(interval);
        try { osc.stop(); } catch { /* */ }
        musicNodes = null;
      }
    };
  } catch { /* */ }
}

export function pauseMusic() {
  const ctx = getCtx();
  if (ctx.state === 'running') {
    ctx.suspend();
  }
}

export function resumeMusic() {
  const ctx = getCtx();
  if (ctx.state === 'suspended') {
    ctx.resume();
  }
}

let bossMusicNode: AudioBufferSourceNode | null = null;

export function startBossMusic() {
  if (bossMusicNode) return;
  try {
    const ctx = getCtx();
    const audio = new Audio('/src/game/freesound_community-arcade-70780.mp3');
    audio.loop = true;
    audio.volume = 0.3;
    audio.play().catch(() => { /* ignore autoplay blocks */ });
  } catch { /* */ }
}

export function stopBossMusic() {
  if (bossMusicNode) {
    bossMusicNode.stop();
    bossMusicNode = null;
  }
}

export function stopMusic() {
  musicNodes?.stop();
  const ctx = getCtx();
  if (ctx.state === 'suspended') ctx.resume();
}
