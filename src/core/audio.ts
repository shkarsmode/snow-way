/**
 * Every sound is made here from oscillators and noise, nothing is loaded. Small, quick sounds,
 * one for each thing that happens, and a quiet chiptune loop per world.
 */
type Wave = OscillatorType;

interface Note {
    readonly bass: readonly number[];
    readonly arp: readonly number[];
    readonly hat: readonly number[];
}

const CHORDS: Readonly<Record<string, readonly number[]>> = {
    Am: [57, 60, 64],
    F: [53, 57, 60],
    C: [48, 52, 55],
    G: [55, 59, 62],
    Dm: [50, 53, 57],
    Bb: [46, 50, 53],
    Gm: [55, 58, 62],
    A: [57, 61, 64],
    Em: [52, 55, 59],
    D: [50, 54, 57],
    Em2: [52, 55, 59],
};

interface Song {
    readonly bpm: number;
    readonly chords: readonly string[];
    readonly arpWave: Wave;
    readonly arpGain: number;
    readonly echo: number;
    readonly hats: boolean;
    readonly drive: boolean;
}

const SONGS: readonly Song[] = [
    { bpm: 96, chords: ['Am', 'F', 'C', 'G'], arpWave: 'triangle', arpGain: 0.07, echo: 0.18, hats: true, drive: false },
    { bpm: 84, chords: ['Dm', 'Bb', 'Gm', 'A'], arpWave: 'sine', arpGain: 0.09, echo: 0.4, hats: false, drive: false },
    { bpm: 112, chords: ['Em', 'C', 'G', 'D'], arpWave: 'square', arpGain: 0.035, echo: 0.22, hats: true, drive: true },
    { bpm: 88, chords: ['C', 'Am', 'F', 'G'], arpWave: 'triangle', arpGain: 0.06, echo: 0.3, hats: false, drive: false },
];

function pattern(song: Song): Note {
    const bass: number[] = [];
    const arp: number[] = [];
    const hat: number[] = [];
    const shape = [0, 1, 2, 1, 0, 2, 1, 2];

    for (const name of song.chords) {
        const chord = CHORDS[name];

        for (let i = 0; i < 16; i++) {
            const root = chord[0] - 12;

            bass.push(song.drive ? (i % 2 === 0 ? (i % 8 === 6 ? root + 12 : root) : 0) : i === 0 || i === 8 ? root : i === 6 || i === 14 ? root + 12 : 0);
            arp.push(i % 2 === 0 ? chord[shape[(i / 2) % 8]] + 12 + (i >= 8 && i % 4 === 0 ? 12 : 0) : 0);
            hat.push(song.hats ? (i % 4 === 2 ? 1 : song.drive && i % 2 === 1 ? 0.4 : 0) : 0);
        }
    }

    return { bass, arp, hat };
}

const freq = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

export class Audio {
    private _ctx: AudioContext | null = null;
    private _sfx: GainNode | null = null;
    private _music: GainNode | null = null;
    private _echo: DelayNode | null = null;
    private _echoGain: GainNode | null = null;
    private _noise: AudioBuffer | null = null;
    private _song = -1;
    private _step = 0;
    private _next = 0;
    private _timer = 0;
    private _notes: Note | null = null;
    public sfxOn = true;
    public musicOn = true;

    /** Browsers start sound only after the first click or key. */
    public unlock(): void {
        if (this._ctx) {
            if (this._ctx.state === 'suspended') void this._ctx.resume();

            return;
        }

        const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

        if (!Ctx) return;

        const ctx = new Ctx();
        const master = ctx.createGain();

        master.gain.value = 0.8;
        master.connect(ctx.destination);
        this._sfx = ctx.createGain();
        this._sfx.gain.value = this.sfxOn ? 0.55 : 0;
        this._sfx.connect(master);
        this._music = ctx.createGain();
        this._music.gain.value = this.musicOn ? 0.5 : 0;
        this._music.connect(master);
        this._echo = ctx.createDelay(1);
        this._echo.delayTime.value = 0.28;
        this._echoGain = ctx.createGain();
        this._echoGain.gain.value = 0.2;
        this._echo.connect(this._echoGain);
        this._echoGain.connect(this._echo);
        this._echoGain.connect(this._music);

        const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const data = noise.getChannelData(0);

        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        this._noise = noise;
        this._ctx = ctx;
        this._timer = window.setInterval((): void => this._schedule(), 25);
        if (this._song >= 0) {
            const song = this._song;

            this._song = -1;
            this.play(song);
        }
    }

    public suspend(hidden: boolean): void {
        if (!this._ctx) return;
        if (hidden) void this._ctx.suspend();
        else void this._ctx.resume();
    }

    public setSfx(on: boolean): void {
        this.sfxOn = on;
        if (this._sfx) this._sfx.gain.value = on ? 0.55 : 0;
    }

    public setMusic(on: boolean): void {
        this.musicOn = on;
        if (this._music && this._ctx) this._music.gain.setTargetAtTime(on ? 0.5 : 0, this._ctx.currentTime, 0.1);
    }

    /** Starts a world's loop; the same one again changes nothing. */
    public play(song: number): void {
        if (song === this._song) return;
        this._song = song;
        if (!this._ctx) return;

        const s = SONGS[song] ?? SONGS[0];

        this._notes = pattern(s);
        this._step = 0;
        this._next = this._ctx.currentTime + 0.1;
        if (this._echoGain) this._echoGain.gain.value = s.echo;
    }

    public dispose(): void {
        window.clearInterval(this._timer);
        void this._ctx?.close();
    }

    private _schedule(): void {
        const ctx = this._ctx;
        const notes = this._notes;

        if (!ctx || !notes || this._song < 0 || ctx.state !== 'running') return;

        const song = SONGS[this._song] ?? SONGS[0];
        const sixteenth = 60 / song.bpm / 4;

        while (this._next < ctx.currentTime + 0.15) {
            const i = this._step % notes.bass.length;
            const t = this._next;

            if (notes.bass[i]) this._voice(t, freq(notes.bass[i]), 'triangle', 0.16, sixteenth * (song.drive ? 1.6 : 3.2), this._music, false);
            if (notes.arp[i]) this._voice(t, freq(notes.arp[i]), song.arpWave, song.arpGain, sixteenth * 1.5, this._music, true);
            if (notes.hat[i]) this._hiss(t, 0.035 * notes.hat[i], 0.03, 7000, this._music);
            this._step++;
            this._next += sixteenth;
        }
    }

    private _voice(t: number, f: number, wave: Wave, gain: number, length: number, out: GainNode | null, echo: boolean): void {
        const ctx = this._ctx;

        if (!ctx || !out) return;

        const osc = ctx.createOscillator();
        const g = ctx.createGain();

        osc.type = wave;
        osc.frequency.value = f;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(gain, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0005, t + length);
        osc.connect(g);
        g.connect(out);
        if (echo && this._echo) g.connect(this._echo);
        osc.start(t);
        osc.stop(t + length + 0.05);
    }

    private _hiss(t: number, gain: number, length: number, cutoff: number, out: GainNode | null, type: BiquadFilterType = 'highpass'): void {
        const ctx = this._ctx;

        if (!ctx || !out || !this._noise) return;

        const src = ctx.createBufferSource();
        const filter = ctx.createBiquadFilter();
        const g = ctx.createGain();

        src.buffer = this._noise;
        filter.type = type;
        filter.frequency.value = cutoff;
        g.gain.setValueAtTime(gain, t);
        g.gain.exponentialRampToValueAtTime(0.0005, t + length);
        src.connect(filter);
        filter.connect(g);
        g.connect(out);
        src.start(t, Math.random() * 0.5);
        src.stop(t + length + 0.02);
    }

    /** A pitch sweep: the building block of most effects. */
    private _sweep(f0: number, f1: number, length: number, wave: Wave, gain: number, delay = 0): void {
        const ctx = this._ctx;

        if (!ctx || !this._sfx) return;

        const t = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();

        osc.type = wave;
        osc.frequency.setValueAtTime(f0, t);
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + length);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(gain, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0005, t + length);
        osc.connect(g);
        g.connect(this._sfx);
        osc.start(t);
        osc.stop(t + length + 0.05);
    }

    private _noiseFx(length: number, gain: number, cutoff: number, type: BiquadFilterType = 'lowpass', delay = 0): void {
        if (!this._ctx) return;
        this._hiss(this._ctx.currentTime + delay, gain, length, cutoff, this._sfx, type);
    }

    public fx(name: string, power = 1): void {
        if (!this._ctx || !this.sfxOn) return;
        switch (name) {
            case 'jump':
                this._sweep(330, 720, 0.1, 'square', 0.06);
                break;
            case 'land':
                this._noiseFx(0.07, 0.12 * Math.min(1.5, power), 500);
                break;
            case 'bump':
                this._sweep(180, 90, 0.07, 'square', 0.07);
                break;
            case 'spring':
                this._sweep(180, 900, 0.22, 'triangle', 0.16);
                this._sweep(240, 1100, 0.18, 'sine', 0.06, 0.03);
                break;
            case 'death':
                this._noiseFx(0.3, 0.22, 1600, 'bandpass');
                this._sweep(520, 70, 0.34, 'square', 0.09);
                break;
            case 'crumble':
                this._noiseFx(0.2, 0.12, 900);
                break;
            case 'spikes':
                this._sweep(1500, 700, 0.06, 'square', 0.05);
                this._noiseFx(0.05, 0.06, 3000, 'highpass');
                break;
            case 'mover':
                this._sweep(90, 50, 0.32, 'triangle', 0.2);
                this._noiseFx(0.25, 0.08, 300);
                break;
            case 'flee':
                this._sweep(600, 1050, 0.12, 'sine', 0.1);
                this._sweep(1050, 700, 0.14, 'sine', 0.1, 0.12);
                break;
            case 'flip':
                this._sweep(power > 0 ? 300 : 900, power > 0 ? 900 : 300, 0.22, 'sine', 0.13);
                break;
            case 'invert':
                for (let i = 0; i < 4; i++) this._sweep(i % 2 ? 554 : 440, i % 2 ? 554 : 440, 0.06, 'square', 0.05, i * 0.06);
                break;
            case 'mirror':
                this._sweep(1400, 500, 0.35, 'sine', 0.1);
                this._sweep(1700, 600, 0.35, 'sine', 0.05, 0.02);
                break;
            case 'reveal':
                this._sweep(1800, 1800, 0.07, 'sine', 0.08);
                this._sweep(2400, 2400, 0.09, 'sine', 0.06, 0.05);
                break;
            case 'fake':
                this._noiseFx(0.14, 0.07, 1200, 'bandpass');
                break;
            case 'flake':
                [880, 1175, 1568, 2093].forEach((f: number, i: number): void => this._sweep(f, f, 0.09, 'sine', 0.09, i * 0.05));
                break;
            case 'win':
            case 'fakeclear':
                [523, 659, 784, 1047, 1319].forEach((f: number, i: number): void => this._sweep(f, f, 0.14, 'square', 0.05, i * 0.07));
                break;
            case 'say':
                this._sweep(700, 760, 0.04, 'square', 0.04);
                this._sweep(900, 860, 0.05, 'square', 0.04, 0.07);
                break;
            case 'chaser':
            case 'rise':
                this._sweep(60, 110, 0.9, 'sawtooth', 0.07);
                this._noiseFx(0.9, 0.08, 250);
                break;
            case 'toss':
                this._noiseFx(0.2, 0.06, 2000, 'bandpass');
                break;
            case 'pop':
                this._sweep(500, 1200, 0.08, 'sine', 0.12);
                break;
            case 'move':
                this._sweep(660, 660, 0.03, 'square', 0.035);
                break;
            case 'select':
                this._sweep(880, 1320, 0.07, 'square', 0.05);
                break;
            case 'back':
                this._sweep(500, 330, 0.07, 'square', 0.05);
                break;
            case 'achievement':
                [784, 988, 1175, 1568].forEach((f: number, i: number): void => this._sweep(f, f, 0.16, 'triangle', 0.12, i * 0.08));
                break;
            case 'tick':
                this._sweep(1200, 1200, 0.02, 'square', 0.02);
                break;
            default:
                break;
        }
    }
}
