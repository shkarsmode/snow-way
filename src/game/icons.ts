import { stamp } from '../render/art';
import { INK } from '../render/palette';
import type { Surface } from '../render/surface';

/** The pictures on the badges, eleven pixels wide, each letter a colour. */
const COLOURS: Readonly<Record<string, number>> = {
    y: INK.gold,
    Y: INK.goldLight,
    g: INK.hero,
    G: INK.heroShade,
    w: INK.ball,
    W: INK.ballShade,
    p: INK.spike,
    P: INK.spikeDark,
    v: INK.setB,
    V: INK.setBDark,
    b: 0x8fd6f4,
    B: 0x3d8fb0,
    k: INK.eye,
    s: INK.steelLight,
    S: INK.steel,
    o: INK.setA,
    O: INK.carrot,
    r: 0x4d4284,
    R: 0x6a5ca3,
};

const ICONS = {
    skull: ['..wwwwwww..', '.wwwwwwwww.', '.wkkwwwkkw.', '.wkkwwwkkw.', '.wwwwkwwwW.', '..wwwwwwW..', '..wkwkwkW..', '..wwwwwwW..'],
    flag: ['..ooooo....', '..oooooooo.', '..oooooooo.', '..ooooo....', '..s........', '..s........', '..s........', '.wwwwwwwww.', 'WWWWWWWWWWW'],
    pit: ['.....p.....', '.....p.....', '...ppppp...', '....ppp....', '.....p.....', 'www.....www', 'RRr.....RRr', 'Rrr.....Rrr', 'Rrr.....Rrr'],
    pins: ['.....p.....', '.....p.....', '.p...p...p.', '.p..ppp..p.', '.p..ppp..p.', 'ppp.ppp.ppp', 'ppp.ppp.ppp', 'ppppppppppp', 'PPPPPPPPPPP'],
    pancake: ['RRRRRRRRRRR', 'RrrrrrrrrrR', 'RrrrrrrrrrR', 'RRRRRRRRRRR', '..s..s..s..', 'ggkggggkggg', 'GGGGGGGGGGG', 'wwwwwwwwwww'],
    bite: ['..wwwwwww..', '.wwwwwwwww.', '.wwkwwwkwww', '.wwwwwwwwww', '.kpkpkpkpk.', '.kkkkkkkkk.', '.kwkwkwkwk.', '.wwwwwwwwW.', '..WWWWWWW..'],
    upside: ['wwwwwwwwwww', 'RRRRRRRRRRR', '..GG..GG...', '..GGGGGG...', '.ooooooog..', '.gggkgkgg..', '.gggkgkgg..', '..gggggg...', '....ww.....'],
    heart: ['..pp...pp..', '.pppp.pppp.', '.pwpppppppp', '.pppppppppp', '..pppppppp.', '...pppppp..', '....pppp...', '.....pp....'],
    bolt: ['.....yyyy..', '....yyyy...', '...yyyy....', '..yyyyyyy..', '.....yyy...', '....yyy....', '...yy......', '..yy.......', '..y........'],
    wall: ['......RRRRR', '.ggg..rrrrr', 'ggggg......', 'ggkgkyRR.RR', 'gggggyrr.rr', 'ooooo......', 'ggggg.RRRRR', '.G.G..rrrrr'],
    hundred: ['.w...w...w.', 'ww..w.w.w.w', '.w..w.w.w.w', '.w..w.w.w.w', '.w..w.w.w.w', 'www..w...w.', '...........', 'ppppppppppp'],
    fire: ['.....p.....', '....pp..p..', '..p.ppp.p..', '.pp.pppppp.', '.pppoopppp.', 'pppoooopppp', 'ppooyyooppp', '.poyyyyopp.', '..oyyyyop..'],
    icicles: ['wwwwwwwwwww', 'BBBBBBBBBBB', 'bbb.bbb.bbb', '.b..bbb..b.', '.b...b...b.', '.....b.....', '...........', '..b.....b..', '.bbb...bbb.'],
    peak: ['.....w.....', '....www....', '...wwwww...', '...wRwRW...', '..RRRRrrr..', '..RRRRrrrr.', '.RRRRRrrrr.', 'RRRRRRrrrrr'],
    snowman: ['...VVVVV...', '...ooooo...', '..VVVVVVV..', '...wwwww...', '...wkwkOOO.', '...wwwww...', '..wwwwwww..', '.wwwwkwwwW.', '.wwwwkwwwW.', '..WWWWWWW..'],
    crystals: ['.....v.....', '....vvv....', '.b..vvV..v.', 'bbB.vvV.vvV', 'bbB.vvV.vvV', 'bbB.vvV.vvV', 'bbBbvvVvvvV', 'BBBBVVVVVVV'],
    storm: ['....www....', '..wwwwwww..', '.wwwwwwwwww', '.WWWWWWWWWW', '...........', '..bb.bb.bb.', '.bb.bb.bb..', '...........', '..bb.bb.bb.'],
    sunrise: ['.....y.....', '..y..y..y..', '...yyyyy...', '..yyYYYyy..', 'y.yYYYYYy.y', '..yYYYYYy..', 'wwwwwwwwwww', '.WWWWWWWWW.', '...wwwww...'],
    ball: ['..wwwww....', '.wwwwwww...', 'wwwwwwwWw..', 'wwwwwwwww..', 'wwWwwwwwW..', 'wwwwwwwWWg.', '.wwwwwWW.gg', '..WWWWW..gg', 'RRRRRRRRRRR'],
    wave: ['www........', 'wwwww......', 'WwwwwWw....', 'WWwwwwww...', 'WwwwwWwww..', 'WWwwwwwww.g', 'WwwwWwwww.g', 'WWwwwwwww.g', 'RRRRRRRRRRR'],
    heap: ['....oo.....', '....o..o...', '...gg..g...', '..wwwwwww..', '.wwwwwwwwww', '.wwwwwwwwwW', 'wwwwwwwwwWW', 'WWWWWWWWWWW'],
    saw: ['..p..p..p..', '...sssss...', 'p.ssssssS.p', '..ssswSSS..', '..sswpwSS..', 'p.ssSwSSS.p', '..sSSSSSS..', '...SSSSS...', '..p..p..p..'],
    target: ['...ppppp...', '..pwwwwwp..', '.pwpppppwp.', '.pwpwwwpwp.', '.pwpwpwpwp.', '.pwpwwwpwp.', '.pwpppppwp.', '..pwwwwwp..', '...ppppp...'],
    ghost: ['...vvvvv...', '..vVVVVVv..', '.vVVpVpVVv.', '.vVVpVpVVv.', '.vVVVVVVVv.', '.vVVVVVVVv.', '.vVVVVVVVv.', '.vVvVVVvVv.', '..v.vvv.v..'],
    twins: ['...gggg....', '..gggkgk...', '..gggggg...', '..G...G....', 'bbbbbbbbbbb', '..B...B....', '..BBBBBB...', '..BBBkBk...', '...BBBB....'],
    hit: ['y....y....y', '.y...y...y.', '....www....', '...wwwww...', 'yy.wwwwW.yy', '...wwwWW...', '....WWW....', '.y...y...y.', 'y....y....y'],
    tooth: ['..www.www..', '.wwwwwwwww.', '.wwwwwwwwW.', '.wwwwwwwwW.', '..wwwwwwW..', '..wwwwwwW..', '..www.wwW..', '...ww.wW...', '...w...W...'],
    lamp: ['....sss....', '...s...s...', '..sssssss..', '...syyys...', '...yYYYy...', '...yYYYy...', '...yYYYy...', '...syyys...', '..sssssss..', '.....S.....'],
    portal: ['...bbbbb...', '..bB...Bb..', '..b.....b..', '..b.www.b..', '..b.www.b..', '..o.www.o..', '..o.....o..', '..oO...Oo..', '...ooooo...'],
    key: ['...........', '..yyy......', '.yy.yy.....', '.y...yyyyyy', '.yy.yy.y.yy', '..yyy..y..y', '...........'],
    crown: ['y....y....y', 'yy..yyy..yy', 'yyyyyyyyyyy', 'yyyyyyyyyyy', 'ypyybbbyypy', 'yyyyyyyyyyy', 'OOOOOOOOOOO'],
    flake: ['.....y.....', '...y.y.y...', '....yyy....', '..y..y..y..', '.y.yyYyy.y.', '..y..y..y..', '....yyy....', '...y.y.y...', '.....y.....'],
    flakes: ['..y........', '.yyy...y...', '..y...yyy..', '.....yyYyy.', '..y...yyy..', '.yyy...y...', 'yyYyy......', '.yyy....y..', '..y....yyy.', '........y..'],
    chest: ['...y.y.y...', '....yyy....', '..y.yYy.y..', '.OOOOOOOOO.', '.OooooooOO.', '.OOOyyyOOO.', '.OooyyyooO.', '.OoooooooO.', '.OOOOOOOOO.'],
    watch: ['....sss....', '.....s.....', '...wwwww...', '..wwwkwww..', '.wwwwkwwww.', '.wwwwkkkww.', '.wwwwwwwwW.', '..wwwwwwW..', '...WWWWW...'],
    cup: ['..yyyyyyy..', '.yyYyyyyyy.', 'y.yYyyyyy.y', 'y.yYyyyyy.y', '.yyYyyyyyy.', '...yyyyy...', '....yyy....', '.....y.....', '...OOOOO...', '..OOOOOOO..'],
} as const satisfies Readonly<Record<string, readonly string[]>>;

export type Icon = keyof typeof ICONS;

/** Draws an icon round its centre. */
export function drawIcon(s: Surface, icon: Icon, cx: number, cy: number): void {
    const rows: readonly string[] = ICONS[icon];

    stamp(s, rows, Math.round(cx - rows[0].length / 2), Math.round(cy - rows.length / 2), COLOURS);
}
