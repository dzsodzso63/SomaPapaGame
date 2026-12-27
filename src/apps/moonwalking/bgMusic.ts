/**
 * Háttérzene lejátszó és sima átfedéses (crossfade) loopoló a Moonwalking játékhoz.
 * A `/Micheal_Jackson_-_Bad_(mp3.pm).mp3` szám ~2. mp és ~17. mp közötti részét
 * játssza végtelenítve, 0,25 másodperces lágy átúsztatással az illesztéseknél.
 */

const BASE = import.meta.env.BASE_URL;
const MUSIC_URL = `${BASE}Micheal_Jackson_-_Bad_(mp3.pm).mp3`;
const HEE_HEE_URL = `${BASE}hee-hee.mp3`;
const AOW_URL = `${BASE}aow.mp3`;
const OH_YEAH_URL = `${BASE}oh-yeah.mp3`;
const LOOP_START_SEC = 2.0;
const LOOP_END_SEC = 17.0;
const SEGMENT_DURATION = LOOP_END_SEC - LOOP_START_SEC; // 15.0 mp
const CROSSFADE_SEC = 0.25;
const STEP_INTERVAL_SEC = SEGMENT_DURATION - CROSSFADE_SEC; // 14.75 mp

export class MoonwalkMusicPlayer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private buffer: AudioBuffer | null = null;
  private loadingPromise: Promise<AudioBuffer | null> | null = null;
  private heeHeeBuffer: AudioBuffer | null = null;
  private heeHeeLoading: Promise<AudioBuffer | null> | null = null;
  private aowBuffer: AudioBuffer | null = null;
  private aowLoading: Promise<AudioBuffer | null> | null = null;
  private ohYeahBuffer: AudioBuffer | null = null;
  private ohYeahLoading: Promise<AudioBuffer | null> | null = null;
  private activeSources = new Set<AudioBufferSourceNode>();
  private schedulerId: number | null = null;
  private nextStartTime = 0;
  private isPlaying = false;
  private isMuted = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isMuted ? 0 : 0.65;
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  private async loadBuffer(): Promise<AudioBuffer | null> {
    if (this.buffer) return this.buffer;
    if (this.loadingPromise) return this.loadingPromise;

    const ctx = this.ensureContext();
    if (!ctx) return null;

    this.loadingPromise = fetch(MUSIC_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        this.buffer = decoded;
        return decoded;
      })
      .catch(() => null);

    return this.loadingPromise;
  }

  private async loadHeeHeeBuffer(): Promise<AudioBuffer | null> {
    if (this.heeHeeBuffer) return this.heeHeeBuffer;
    if (this.heeHeeLoading) return this.heeHeeLoading;

    const ctx = this.ensureContext();
    if (!ctx) return null;

    this.heeHeeLoading = fetch(HEE_HEE_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        this.heeHeeBuffer = decoded;
        return decoded;
      })
      .catch(() => null);

    return this.heeHeeLoading;
  }

  private async loadAowBuffer(): Promise<AudioBuffer | null> {
    if (this.aowBuffer) return this.aowBuffer;
    if (this.aowLoading) return this.aowLoading;

    const ctx = this.ensureContext();
    if (!ctx) return null;

    this.aowLoading = fetch(AOW_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        this.aowBuffer = decoded;
        return decoded;
      })
      .catch(() => null);

    return this.aowLoading;
  }

  /** Lejátssza a Jacko-féle "Aow!" felkiáltást eleséskor / ütközéskor */
  playAow(): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const trigger = (buf: AudioBuffer | null) => {
      if (!buf || !this.ctx || this.isMuted) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const sfxGain = this.ctx.createGain();
      sfxGain.gain.value = 1.0;
      src.connect(sfxGain);
      sfxGain.connect(this.ctx.destination);
      src.onended = () => {
        src.disconnect();
        sfxGain.disconnect();
      };
      src.start();
    };

    if (this.aowBuffer) {
      trigger(this.aowBuffer);
    } else {
      void this.loadAowBuffer().then(trigger);
    }
  }

  private async loadOhYeahBuffer(): Promise<AudioBuffer | null> {
    if (this.ohYeahBuffer) return this.ohYeahBuffer;
    if (this.ohYeahLoading) return this.ohYeahLoading;

    const ctx = this.ensureContext();
    if (!ctx) return null;

    this.ohYeahLoading = fetch(OH_YEAH_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        this.ohYeahBuffer = decoded;
        return decoded;
      })
      .catch(() => null);

    return this.ohYeahLoading;
  }

  /** Lejátssza a Jacko-féle "Oh yeah!" hanghatást előredőléskor */
  playOhYeah(): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const trigger = (buf: AudioBuffer | null) => {
      if (!buf || !this.ctx || this.isMuted) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = 2.0;
      const sfxGain = this.ctx.createGain();
      sfxGain.gain.value = 1.0;
      src.connect(sfxGain);
      sfxGain.connect(this.ctx.destination);
      src.onended = () => {
        src.disconnect();
        sfxGain.disconnect();
      };
      src.start();
    };

    if (this.ohYeahBuffer) {
      trigger(this.ohYeahBuffer);
    } else {
      void this.loadOhYeahBuffer().then(trigger);
    }
  }

  /** Lejátssza a Jacko-féle "Hee-Hee!" hanghatást (pl. dupla ugráskor) */
  playHeeHee(): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const trigger = (buf: AudioBuffer | null) => {
      if (!buf || !this.ctx || this.isMuted) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const sfxGain = this.ctx.createGain();
      sfxGain.gain.value = 0.95;
      src.connect(sfxGain);
      sfxGain.connect(this.ctx.destination);
      src.onended = () => {
        src.disconnect();
        sfxGain.disconnect();
      };
      src.start();
    };

    if (this.heeHeeBuffer) {
      trigger(this.heeHeeBuffer);
    } else {
      void this.loadHeeHeeBuffer().then(trigger);
    }
  }

  private scheduleSegment(startTime: number, fadeIn: boolean): void {
    if (!this.ctx || !this.masterGain || !this.buffer) return;

    const src = this.ctx.createBufferSource();
    src.buffer = this.buffer;

    const segGain = this.ctx.createGain();
    const fadeInDur = fadeIn ? CROSSFADE_SEC : 0.04;

    segGain.gain.setValueAtTime(0, startTime);
    segGain.gain.linearRampToValueAtTime(1, startTime + fadeInDur);
    segGain.gain.setValueAtTime(1, startTime + STEP_INTERVAL_SEC);
    segGain.gain.linearRampToValueAtTime(0, startTime + SEGMENT_DURATION);

    src.connect(segGain);
    segGain.connect(this.masterGain);

    src.onended = () => {
      this.activeSources.delete(src);
      src.disconnect();
      segGain.disconnect();
    };

    this.activeSources.add(src);
    src.start(startTime, LOOP_START_SEC, SEGMENT_DURATION);
  }

  private pumpScheduler = (): void => {
    if (!this.isPlaying || !this.ctx || !this.buffer) return;

    // Előre ütemezzük a következő szakaszt, mielőtt az aktuális véget ér
    while (this.nextStartTime < this.ctx.currentTime + 1.5) {
      this.scheduleSegment(this.nextStartTime, true);
      this.nextStartTime += STEP_INTERVAL_SEC;
    }
  };

  async start(): Promise<void> {
    if (this.isPlaying) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }

    this.isPlaying = true;
    void this.loadHeeHeeBuffer();
    void this.loadAowBuffer();
    void this.loadOhYeahBuffer();
    const buf = await this.loadBuffer();
    if (!this.isPlaying || !buf || !this.ctx) return;

    const now = this.ctx.currentTime + 0.04;
    this.scheduleSegment(now, false);
    this.nextStartTime = now + STEP_INTERVAL_SEC;

    if (this.schedulerId === null) {
      this.schedulerId = window.setInterval(this.pumpScheduler, 250);
    }
  }

  stop(): void {
    this.isPlaying = false;
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {
        // Már leállt
      }
      src.disconnect();
    }
    this.activeSources.clear();
  }

  setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : 0.65,
        this.ctx.currentTime,
        0.04,
      );
    }
  }
}
