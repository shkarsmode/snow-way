/**
 * A map drawn piece by piece, for levels too big to write as rows of text. Later pieces cover
 * the earlier ones.
 */
export class Sheet {
    private readonly _rows: string[][];

    constructor(
        public readonly cols: number,
        public readonly rows = 22,
    ) {
        this._rows = Array.from({ length: rows }, (): string[] => new Array<string>(cols).fill('.'));
    }

    /** A rectangle of one character, both corners included. */
    public fill(c0: number, r0: number, c1: number, r1: number, ch: string): this {
        if (c0 < 0 || r0 < 0 || c1 >= this.cols || r1 >= this.rows || c0 > c1 || r0 > r1) throw new Error(`fill ${c0},${r0} ${c1},${r1} is not on the sheet`);
        for (let r = r0; r <= r1; r++) this._rows[r].fill(ch, c0, c1 + 1);

        return this;
    }

    /** Ground from row `r` down to the bottom, with another top if asked for. */
    public ground(c0: number, c1: number, r = 16, top = '#'): this {
        this.fill(c0, r, c1, this.rows - 1, '#');

        return top === '#' ? this : this.fill(c0, r, c1, r, top);
    }

    /** A pit `deep` rows deep with spikes on its floor. */
    public pit(c0: number, c1: number, r = 16, deep = 5): this {
        this.fill(c0, r, c1, this.rows - 1, '#').fill(c0, r, c1, r + deep - 1, '.');

        return this.fill(c0, r + deep - 1, c1, r + deep - 1, '^');
    }

    /** Writes along a row, starting at column `c`; a space leaves what is there. */
    public put(c: number, r: number, text: string): this {
        [...text].forEach((ch: string, i: number): void => {
            if (ch !== ' ') this.fill(c + i, r, c + i, r, ch);
        });

        return this;
    }

    public map(): string[] {
        return this._rows.map((row: string[]): string => row.join(''));
    }
}
