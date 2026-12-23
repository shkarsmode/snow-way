export interface MountOptions {
    /** There is somewhere to go back to: the menus get an EXIT, and Escape on the title does the same. */
    readonly onExit?: () => void;
    /** What F and the settings do. Without it the whole page goes full screen. */
    readonly onFullscreen?: () => void;
    /** Goes past the title, straight into the first level that is not cleared yet. */
    readonly skipTitle?: boolean;
}

export interface Mounted {
    focus(): void;
    /** Stops the game, the sound included, and takes its canvas away. */
    dispose(): void;
}

/** The size of the picture. A host whose size is a whole multiple of it shows square pixels, edge to edge. */
export const PICTURE: { readonly width: number; readonly height: number };

/**
 * Puts the game into an element of any page and fills it. While it is there the keys it knows
 * are its own: the page around it does not hear them.
 */
export function mount(host: HTMLElement, options?: MountOptions): Mounted;
