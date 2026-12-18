/**
 * Draws the GitHub Stars logo (see star-art.ts) with half blocks, and animates it: the outline
 * draws itself around the star, the amber fill sweeps down, the Octocat fades in, and a shine
 * passes over it diagonally.
 */
import { colorDepthOf, type Frame, text } from 'tui';
import { type StarArt, STAR_COLORS } from './star-art.js';
import { mix } from './palette.js';

type Env = Record<string, string | undefined>;

/** How the logo can be drawn: in 24-bit colour, in the 256-colour palette, or not at all. */
export type StarDepth = 'truecolor' | '256' | 'plain';

/**
 * Truecolor when COLORTERM says so, 256 colours when TERM does, otherwise (16 colours, no
 * colour, no Unicode) the logo is not drawn and a plain ★ stands in.
 */
export const starDepth = (env: Env = process.env, unicode = true): StarDepth => {
	if (!unicode) return 'plain';
	const depth = colorDepthOf(env);
	return depth === 'truecolor' ? 'truecolor' : depth === '256' ? '256' : 'plain';
};

const CUBE = [0, 95, 135, 175, 215, 255];

/** The nearest xterm-256 palette index for a #rrggbb colour (6×6×6 cube or grey ramp). */
export const to256 = (hex: string): number => {
	const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
	const near = (v: number) =>
		CUBE.reduce((best, level, i) => (Math.abs(level - v) < Math.abs(CUBE[best] - v) ? i : best), 0);
	const [ri, gi, bi] = [near(r), near(g), near(b)];
	const cube = 16 + 36 * ri + 6 * gi + bi;
	const cubeError = (CUBE[ri] - r) ** 2 + (CUBE[gi] - g) ** 2 + (CUBE[bi] - b) ** 2;
	const grey = Math.max(0, Math.min(23, Math.round(((r + g + b) / 3 - 8) / 10)));
	const level = 8 + grey * 10;
	const greyError = (level - r) ** 2 + (level - g) ** 2 + (level - b) ** 2;
	return greyError < cubeError ? 232 + grey : cube;
};

/** Where an animation is: each part from 0 (not drawn) to 1 (done). */
export interface StarLook {
	/** The share of the outline drawn, sweeping clockwise from the top. */
	outline: number;
	/** The share of the fill swept in, from the top down. */
	fill: number;
	/** The Octocat's fade from amber to gold. */
	octocat: number;
	/** The shine's diagonal position from 0 (top left) to 1 (bottom right), or null for none. */
	shine: number | null;
}

export const STAR_DONE: StarLook = { outline: 1, fill: 1, octocat: 1, shine: null };

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** The look at `time` ms into an animation that starts at `start` and runs for `span` ms. */
export const starLook = (time: number, start = 0, span = 900): StarLook => {
	const t = (time - start) / span;
	if (t >= 1) return STAR_DONE;
	const ease = (from: number, to: number) => {
		const p = clamp((t - from) / (to - from));
		return 1 - (1 - p) ** 3;
	};
	const shine = t >= 0.72 && t < 0.98 ? (t - 0.72) / 0.26 : null;
	return { outline: ease(0, 0.35), fill: ease(0.25, 0.6), octocat: ease(0.5, 0.8), shine };
};

/** The pixel kind at (x, y): 0 transparent, 1 border, 2 fill, 3 Octocat. */
export const pixelAt = (art: StarArt, x: number, y: number): number => Number(art.pixels[y]?.[x] ?? 0);

/** A pixel's colour at a look, or null when it is not drawn (yet). */
export const pixelColor = (art: StarArt, x: number, y: number, look: StarLook): string | null => {
	const kind = pixelAt(art, x, y);
	if (kind === 0) return null;
	const width = art.columns;
	const height = art.pixels.length;
	let color: string;
	if (kind === 1) {
		// Clockwise from 12 o'clock around the centre.
		const angle = (Math.atan2(x - (width - 1) / 2, -(y - (height - 1) / 2)) + 2 * Math.PI) % (2 * Math.PI);
		if (angle / (2 * Math.PI) > look.outline) return null;
		color = STAR_COLORS.border;
	} else {
		if ((y + 1) / height > look.fill) return null;
		color = kind === 3 ? mix(STAR_COLORS.fill, STAR_COLORS.octocat, look.octocat) : STAR_COLORS.fill;
	}
	if (look.shine !== null) {
		// A soft band, two pixels wide, at 45° across the star.
		const along = (x / width + y / height) / 2;
		const glow = 1 - Math.abs(along - (look.shine * 1.3 - 0.15)) * 12;
		if (glow > 0) color = mix(color, '#fff8dc', Math.min(0.85, glow));
	}
	return color;
};

/**
 * Draw the logo with its top-left cell at (x, y): two pixels per cell with ▀/▄ and a
 * foreground and background colour each.
 */
export const drawStar = (
	frame: Frame,
	x: number,
	y: number,
	art: StarArt,
	look: StarLook,
	depth: StarDepth,
	/** The colour behind the star, for half-filled cells on a painted surface. */
	bg?: `#${string}`
) => {
	if (depth === 'plain') return;
	const paint = (color: string) => (depth === '256' ? to256(color) : (color as `#${string}`));
	for (let row = 0; row < art.rows; row++) {
		for (let column = 0; column < art.columns; column++) {
			const cx = x + column;
			const cy = y + row;
			if (cx < 0 || cy < 0 || cx >= frame.rect.columns || cy >= frame.rect.rows) continue;
			const top = pixelColor(art, column, row * 2, look);
			const bottom = pixelColor(art, column, row * 2 + 1, look);
			if (top && bottom) text(frame, cx, cy, '▀', { fg: paint(top), bg: paint(bottom) });
			else if (top) text(frame, cx, cy, '▀', { fg: paint(top), ...(bg ? { bg: paint(bg) } : {}) });
			else if (bottom) text(frame, cx, cy, '▄', { fg: paint(bottom), ...(bg ? { bg: paint(bg) } : {}) });
		}
	}
};
