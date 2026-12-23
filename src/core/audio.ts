/**
 * Every sound is made here from oscillators and noise, nothing is loaded. Small, quick sounds,
 * one for each thing that happens, and a quiet chiptune loop per world.
 */
type Wave = OscillatorType;

/** What each voice plays at every sixteenth of the loop: midi notes, or loudness for the drums. */
interface Score {
    readonly bass: readonly number[];
    readonly arp: readonly number[];
    readonly lead: readonly number[];
    readonly hat: readonly number[];
    readonly kick: readonly number[];
    readonly snare: readonly number[];
}

const CHORDS: Readonly<Record<string, readonly [number, number, number]>> = {
    Am: [57, 60, 64],
    F: [53, 57, 60],
    C: [48, 52, 55],
    G: [55, 59, 62],
    Dm: [50, 53, 57],
    Bb: [46, 50, 53],
    Gm: [55, 58, 62],
    A: [57, 61, 64],
    Em: [52, 55, 59],
    E: [52, 56, 59],
    D: [50, 54, 57],
    Bm: [47, 50, 54],
};

interface Voice {
    readonly wave: Wave;
    readonly gain: number;
    /** Length of a note, in sixteenths. */
    readonly length: number;
}

interface Song {
    readonly bpm: number;
    /** One chord a bar. */
    readonly chords: readonly string[];
    readonly bass: Voice;
    /** Sixteen letters: r the root, o an octave above it, 5 the fifth, a dot is a rest. */
    readonly bassLine: string;
    readonly arp: Voice;
    /** Sixteen letters: which note of the chord, 3 to 5 are the same an octave up. */
    readonly arpLine: string;
    readonly lead?: Voice;
    /** The tune in eighths, by name, a dot is a rest and a dash holds. It comes in every second time round. */
    readonly tune?: string;
    readonly hats?: string;
    readonly kicks?: string;
    readonly snares?: string;
    readonly echo: number;
    /** Seconds between repeats of the echo. */
    readonly delay?: number;
}

const SONGS: readonly Song[] = [
    // The snowfield.
    {
        bpm: 96,
        chords: ['Am', 'F', 'C', 'G'],
        bass: { wave: 'triangle', gain: 0.16, length: 3.2 },
        bassLine: 'r.....o.r.....o.',
        arp: { wave: 'triangle', gain: 0.07, length: 1.5 },
        arpLine: '0.1.2.1.3.2.4.2.',
        hats: '..x...x...x...x.',
        echo: 0.18,
    },
    // The ice cave.
    {
        bpm: 84,
        chords: ['Dm', 'Bb', 'Gm', 'A'],
        bass: { wave: 'triangle', gain: 0.16, length: 3.2 },
        bassLine: 'r.....o.r.....o.',
        arp: { wave: 'sine', gain: 0.09, length: 1.5 },
        arpLine: '0.1.2.1.3.2.4.2.',
        echo: 0.4,
    },
    // The peak.
    {
        bpm: 112,
        chords: ['Em', 'C', 'G', 'D'],
        bass: { wave: 'triangle', gain: 0.16, length: 1.6 },
        bassLine: 'r.r.r.o.r.r.r.o.',
        arp: { wave: 'square', gain: 0.035, length: 1.5 },
        arpLine: '0.1.2.1.3.2.4.2.',
        hats: '.-x-.-x-.-x-.-x-',
        echo: 0.22,
    },
    // The title.
    {
        bpm: 88,
        chords: ['C', 'Am', 'F', 'G'],
        bass: { wave: 'triangle', gain: 0.16, length: 3.2 },
        bassLine: 'r.....o.r.....o.',
        arp: { wave: 'triangle', gain: 0.06, length: 1.5 },
        arpLine: '0.1.2.1.3.2.4.2.',
        echo: 0.3,
    },
    // The lift: machinery that has been running for too long.
    {
        bpm: 106,
        chords: ['Am', 'Am', 'F', 'G', 'Am', 'Am', 'Dm', 'E'],
        bass: { wave: 'triangle', gain: 0.17, length: 1.7 },
        bassLine: 'r..r..r.o..r..5.',
        arp: { wave: 'square', gain: 0.022, length: 0.8 },
        arpLine: '0.2.1.2.0.2.1.2.',
        lead: { wave: 'square', gain: 0.028, length: 1.8 },
        tune: 'A4.C5.E5.D5C5 A4...G4.A4. A4.C5.F5.E5C5 B4.D5.G4... A4.C5.E5.D5C5 E5..D5C5.A4. D5.F5.A5.G5F5 E5...B4...',
        hats: '..-...-...-...-.',
        kicks: 'x.......x.......',
        snares: '....x.......x..-',
        echo: 0.16,
        delay: 0.21,
    },
    // The depths: a few lights, far apart.
    {
        bpm: 70,
        chords: ['Em', 'C', 'G', 'D', 'Em', 'C', 'Am', 'Bm'],
        bass: { wave: 'sine', gain: 0.2, length: 14 },
        bassLine: 'r...............',
        arp: { wave: 'sine', gain: 0.07, length: 3 },
        arpLine: '3...5...4.....2.',
        lead: { wave: 'sine', gain: 0.045, length: 5 },
        tune: 'E6.....B5. ....G5... D6.....B5. ....A5... G6.....E6. ....D6... E6...C6... B5.......',
        echo: 0.52,
        delay: 0.43,
    },
    // The blizzard: run.
    {
        bpm: 138,
        chords: ['Dm', 'Dm', 'Bb', 'Bb', 'Gm', 'Gm', 'A', 'A'],
        bass: { wave: 'triangle', gain: 0.17, length: 1.2 },
        bassLine: 'rr.rr.rr.rr.r.o.',
        arp: { wave: 'square', gain: 0.018, length: 0.9 },
        arpLine: '0121012101210121',
        lead: { wave: 'square', gain: 0.027, length: 1.9 },
        tune: 'D5..F5..A5. G5F5E5F5D5... D5..F5..A#5. A5G5F5G5F5.D5. G5..A#5..D6. C6A#5A5A#5G5... A5..C#6..E6. E6.C#6.A5...',
        hats: '..x...x...x...x.',
        kicks: 'x...x...x...x...',
        snares: '....x.......x...',
        echo: 0.14,
        delay: 0.19,
    },
    // The summit: the way home.
    {
        bpm: 100,
        chords: ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'G'],
        bass: { wave: 'triangle', gain: 0.17, length: 5 },
        bassLine: 'r.....r.5.....o.',
        arp: { wave: 'triangle', gain: 0.055, length: 1.5 },
        arpLine: '0.2.3.4.5.4.3.2.',
        lead: { wave: 'triangle', gain: 0.085, length: 2.4 },
        tune: 'E5..D5C5.G4. B4..C5D5... C5..B4A4.E4. A4..G4F4.A4. G4..C5E5.D5C5 D5...B4.G4. A4.C5.F5.E5D5 D5.......',
        hats: '....-.......-...',
        kicks: 'x.........x.....',
        echo: 0.3,
        delay: 0.3,
    },
];

/** A heart under the music, for when something is right behind him. */
const HEART = 'x..x....x..x....';

const NAMES: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

const loud = (line: string | undefined, i: number): number => (line?.[i] === 'x' ? 1 : line?.[i] === '-' ? 0.4 : 0);

function score(song: Song): Score {
    const bass: number[] = [];
    const arp: number[] = [];
    const lead: number[] = [];
    const hat: number[] = [];
    const kick: number[] = [];
    const snare: number[] = [];

    for (const name of song.chords) {
        const chord = CHORDS[name];

        for (let i = 0; i < 16; i++) {
            const b = song.bassLine[i];
            const a = song.arpLine[i];

            bass.push(b === 'r' ? chord[0] - 12 : b === 'o' ? chord[0] : b === '5' ? chord[2] - 12 : 0);
            arp.push(a === '.' ? 0 : chord[Number(a) % 3] + 12 + (Number(a) > 2 ? 12 : 0));
            hat.push(loud(song.hats, i));
            kick.push(loud(song.kicks, i));
            snare.push(loud(song.snares, i));
        }
    }
    for (const m of (song.tune ?? '').matchAll(/([A-G])(#?)(\d)|\./g)) {
        lead.push(m[1] ? NAMES[m[1]] + (m[2] ? 1 : 0) + (Number(m[3]) + 1) * 12 : 0, 0);
    }
    if (lead.length && lead.length !== bass.length) throw new Error(`a tune of ${lead.length} sixteenths over ${bass.length}`);

    return { bass, arp, lead, hat, kick, snare };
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
    private _notes: Score | null = null;
    private _loop = 0;
    /** 0 to 1: how close whatever is after the hero has come. */
    public pressure = 0;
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

        this._notes = score(s);
        this._step = 0;
        this._loop = 0;
        this._next = this._ctx.currentTime + 0.1;
        if (this._echoGain) this._echoGain.gain.value = s.echo;
        if (this._echo) this._echo.delayTime.value = s.delay ?? 0.28;
    }

    public dispose(): void {
        window.clearInterval(this._timer);
        void this._ctx?.close();
        this._ctx = null;
    }

    private _schedule(): void {
        const ctx = this._ctx;
        const notes = this._notes;

        if (!ctx || !notes || this._song < 0 || ctx.state !== 'running') return;

        const song = SONGS[this._song] ?? SONGS[0];
        const sixteenth = 60 / song.bpm / 4;

        // After a pause (a hidden tab) it goes on from now, it does not catch up.
        if (this._next < ctx.currentTime - 0.3) this._next = ctx.currentTime + 0.05;
        while (this._next < ctx.currentTime + 0.15) {
            const i = this._step % notes.bass.length;
            const t = this._next;
            const { bass, arp, lead } = song;

            if (notes.bass[i]) this._voice(t, freq(notes.bass[i]), bass.wave, bass.gain, sixteenth * bass.length, this._music, false);
            if (notes.arp[i]) this._voice(t, freq(notes.arp[i]), arp.wave, arp.gain, sixteenth * arp.length, this._music, true);
            if (lead && notes.lead[i] && this._loop % 2 === 1) this._voice(t, freq(notes.lead[i]), lead.wave, lead.gain, sixteenth * lead.length, this._music, true);
            if (notes.hat[i]) this._hiss(t, 0.035 * notes.hat[i], 0.03, 7000, this._music);
            if (notes.snare[i]) this._hiss(t, 0.05 * notes.snare[i], 0.11, 1800, this._music, 'bandpass');
            if (notes.kick[i]) this._thump(t, 0.2 * notes.kick[i]);
            if (this.pressure > 0.05 && HEART[i % 16] === 'x') this._thump(t, 0.3 * this.pressure);
            this._step++;
            if (this._step % notes.bass.length === 0) this._loop++;
            this._next += sixteenth;
        }
    }

    /** A soft drum: a low note that drops at once. */
    private _thump(t: number, gain: number): void {
        const ctx = this._ctx;

        if (!ctx || !this._music) return;

        const osc = ctx.createOscillator();
        const g = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(130, t);
        osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
        g.gain.setValueAtTime(gain, t);
        g.gain.exponentialRampToValueAtTime(0.0005, t + 0.2);
        osc.connect(g);
        g.connect(this._music);
        osc.start(t);
        osc.stop(t + 0.25);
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
                this._sweep(1500, 1400, 0.025, 'square', 0.035);
                break;
            case 'switch':
                this._sweep(power > 0 ? 392 : 523, power > 0 ? 392 : 523, 0.05, 'triangle', 0.09);
                this._sweep(power > 0 ? 523 : 392, power > 0 ? 523 : 392, 0.07, 'triangle', 0.09, 0.045);
                break;
            case 'throw':
                this._noiseFx(0.12, 0.09, 1400, 'bandpass');
                this._sweep(380, 760, 0.09, 'sine', 0.08);
                break;
            case 'splat':
                this._noiseFx(0.1, 0.16, 900);
                this._sweep(220, 90, 0.08, 'sine', 0.08);
                break;
            case 'bell':
                this._sweep(1319, 1319, 0.9, 'sine', 0.11);
                this._sweep(1976, 1970, 0.6, 'sine', 0.06);
                this._sweep(3322, 3310, 0.25, 'sine', 0.03);
                break;
            case 'lever':
                this._sweep(320, 200, 0.03, 'square', 0.08);
                this._sweep(480, 420, 0.04, 'square', 0.06, 0.05);
                break;
            case 'plate':
                this._sweep(power > 0 ? 240 : 190, power > 0 ? 170 : 260, 0.05, 'square', 0.06);
                break;
            case 'door':
                this._noiseFx(0.2, 0.09, 420, 'bandpass');
                this._sweep(power > 0 ? 90 : 150, power > 0 ? 150 : 80, 0.2, 'triangle', 0.13);
                break;
            case 'cannon':
                this._sweep(190, 55, 0.13, 'triangle', 0.18);
                this._noiseFx(0.08, 0.1, 800);
                break;
            case 'jam':
                this._sweep(140, 70, 0.16, 'square', 0.09);
                this._noiseFx(0.12, 0.12, 700);
                break;
            case 'shatter':
                this._noiseFx(0.06, 0.05, 3000, 'highpass');
                this._sweep(2300, 1500, 0.05, 'sine', 0.035);
                break;
            case 'stun':
                [1240, 1050, 880, 740].forEach((f: number, i: number): void => this._sweep(f, f * 0.9, 0.07, 'square', 0.05, i * 0.06));
                break;
            case 'bonk':
                this._sweep(340, 170, 0.12, 'square', 0.1);
                this._sweep(900, 620, 0.06, 'sine', 0.07, 0.02);
                break;
            case 'echo':
                this._sweep(233, 104, 0.7, 'sine', 0.12);
                this._sweep(247, 110, 0.7, 'sine', 0.1, 0.03);
                break;
            case 'wall':
                this._sweep(48, 82, 1.4, 'sawtooth', 0.09);
                this._noiseFx(1.4, 0.18, 240);
                this._noiseFx(0.8, 0.07, 900, 'bandpass', 0.2);
                break;
            case 'portal':
                this._sweep(320, 1500, 0.13, 'sine', 0.11);
                this._sweep(1500, 520, 0.2, 'sine', 0.06, 0.08);
                break;
            case 'lantern':
                [523, 784, 1047].forEach((f: number, i: number): void => this._sweep(f, f, 0.32, 'triangle', 0.1, i * 0.06));
                break;
            default:
                break;
        }
    }
}
