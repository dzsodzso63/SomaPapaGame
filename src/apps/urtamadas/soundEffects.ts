/**
 * Web Audio API alapú lövőhang ("csú-csú") az Űrtámadás játékhoz.
 */

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  return audioCtx;
}

/** Böngésző hang-feloldása első gombnyomásra / érintésre */
export function unlockSpaceAudio(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
}

/** Rövid "csú" lézer-lövés hang lejátszása */
export function playPewSound(isDouble = false): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
    return;
  }

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = isDouble ? 'sawtooth' : 'triangle';
  osc.frequency.setValueAtTime(isDouble ? 920 : 780, now);
  osc.frequency.exponentialRampToValueAtTime(175, now + 0.13);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(isDouble ? 0.09 : 0.11, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.15);
}
