import { deflateSync } from 'node:zlib';
import type { Surface } from '../../src/render/surface';

const TABLE = (() => {
    const t = new Uint32Array(256);

    for (let n = 0; n < 256; n++) {
        let c = n;

        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        t[n] = c >>> 0;
    }

    return t;
})();

function crc32(buf: Uint8Array): number {
    let c = 0xffffffff;

    for (const b of buf) c = TABLE[(c ^ b) & 0xff] ^ (c >>> 8);

    return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
    const len = Buffer.alloc(4);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);

    len.writeUInt32BE(data.length);
    crc.writeUInt32BE(crc32(body));

    return Buffer.concat([len, body, crc]);
}

/** The picture as a PNG, every pixel blown up to a `scale` x `scale` square. */
export function encodePng(s: Surface, scale = 1): Buffer {
    const w = s.w * scale;
    const h = s.h * scale;
    const raw = Buffer.alloc((w * 3 + 1) * h);

    for (let y = 0; y < h; y++) {
        const row = y * (w * 3 + 1);

        raw[row] = 0;
        for (let x = 0; x < w; x++) {
            const c = s.data[Math.floor(y / scale) * s.w + Math.floor(x / scale)];
            const o = row + 1 + x * 3;

            raw[o] = c & 0xff;
            raw[o + 1] = (c >> 8) & 0xff;
            raw[o + 2] = (c >> 16) & 0xff;
        }
    }

    const ihdr = Buffer.alloc(13);

    ihdr.writeUInt32BE(w, 0);
    ihdr.writeUInt32BE(h, 4);
    ihdr[8] = 8;
    ihdr[9] = 2;

    return Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        chunk('IHDR', ihdr),
        chunk('IDAT', deflateSync(raw, { level: 9 })),
        chunk('IEND', Buffer.alloc(0)),
    ]);
}
