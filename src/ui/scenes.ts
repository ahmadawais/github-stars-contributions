/**
 * GitHub Stars animations: the intro (the GitHub Stars logo and wordmark), a star burst and a
 * star shower.
 *
 * Each scene is a pure function of (frame, time), so tests can draw any moment with tui's
 * `createTestApp`. The logo is precomputed terminal art (star-art.ts); no image ships.
 */
import { easeOut, type Frame, text, widthOf } from 'tui';
import { GH, glyph, type Hex, mix } from './palette.js';
import type { Scene } from './play.js';
import { STAR_LARGE, STAR_SMALL, type StarArt } from './star-art.js';
import { drawStar, STAR_DONE, type StarDepth, starLook } from './star.js';

export { mix };

/** The "GitHub Stars" wordmark, the same block letters as the static banner. */
export const WORDMARK = ['▄▖▘▗ ▖▖  ▌   ▄▖▗', '▌ ▌▜▘▙▌▌▌▛▌  ▚ ▜▘▀▌▛▘▛▘', '▙▌▌▐▖▌▌▙▌▙▌  ▄▌▐▖█▌▌ ▄▌'];
export const WORDMARK_WIDTH = Math.max(...WORDMARK.map(line => [...line].length));

export const TAGLINE = 'Contributions CLI';
export const BYLINE = 'by Ahmad Awais';

export const INTRO_MS = 1100;
export const BURST_MS = 900;
export const SHOWER_MS = 1100;

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

/** Deterministic randomness so every run (and every test) draws the same sky. */
export const seeded = (seed: number) => () => {
	seed = (seed + 0x6d2b79f5) | 0;
	let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const STAR_COLORS: Hex[] = [GH.gold, GH.yellow, GH.purple, GH.blue, GH.green, GH.pink];

/** Wordmark colour at a column: GitHub Stars purple to GitHub blue. */
const wordmarkColor = (column: number, width: number) => mix(GH.starsLight, GH.blue, column / Math.max(1, width - 1));

// Intro

/**
 * - `large`: the 28×13 logo with the wordmark beside it (60+ columns).
 * - `beside`: the 14×7 logo with the wordmark beside it (42–59 columns).
 * - `under`: the 14×7 logo with the wordmark under it (26–41 columns).
 * - `classic`: the wordmark and a ★ (no 256-colour or truecolor support).
 * - `text`: one line, "★ GitHub Stars" (no Unicode, or very narrow).
 */
export type IntroKind = 'large' | 'beside' | 'under' | 'classic' | 'text';

export interface IntroLayout {
	kind: IntroKind;
	rows: number;
	/** The logo drawn, if any. */
	art: StarArt | null;
	/** Where the wordmark's top-left cell goes, and the tagline's row. */
	wordmark: { x: number; y: number } | null;
	tagline: { x: number; y: number; split: boolean };
}

export const introLayout = (columns: number, unicode: boolean, depth: StarDepth = 'plain'): IntroLayout => {
	const art = depth === 'plain' || !unicode ? null : columns >= 60 ? STAR_LARGE : columns >= 26 ? STAR_SMALL : null;
	if (art === STAR_LARGE) {
		const x = 2 + art.columns + 4;
		return { kind: 'large', rows: art.rows, art, wordmark: { x, y: 4 }, tagline: { x, y: 8, split: false } };
	}
	if (art && columns >= 2 + STAR_SMALL.columns + 3 + WORDMARK_WIDTH) {
		const x = 2 + art.columns + 3;
		return { kind: 'beside', rows: art.rows, art, wordmark: { x, y: 0 }, tagline: { x, y: 4, split: true } };
	}
	if (art) {
		return {
			kind: 'under',
			rows: art.rows + 7,
			art,
			wordmark: { x: 2, y: art.rows + 1 },
			tagline: { x: 2, y: art.rows + 5, split: true }
		};
	}
	if (unicode && columns >= WORDMARK_WIDTH + 11) {
		return { kind: 'classic', rows: 6, art: null, wordmark: { x: 2, y: 1 }, tagline: { x: 2, y: 5, split: false } };
	}
	return { kind: 'text', rows: 3, art: null, wordmark: null, tagline: { x: 17, y: 1, split: false } };
};

/** A star that grows from a dot, then settles. */
const growingStar = (unicode: boolean, time: number, start: number) => {
	const g = glyph(unicode);
	if (time < start) return '';
	const steps = unicode ? ['·', '✧', '✦', '✶', '✷', '★'] : ['.', '+', '*'];
	const step = Math.floor((time - start) / 70);
	return steps[Math.min(step, steps.length - 1)] ?? g.star;
};

/** The wordmark sweeping in from the left, with a shimmer band while it moves. */
const drawWordmark = (frame: Frame, x0: number, y0: number, time: number, start: number, done: boolean) => {
	const reveal = done ? 1 : easeOut(clamp((time - start) / 450));
	const visible = Math.ceil(reveal * WORDMARK_WIDTH);
	const band = ((time - start - 100) / 550) * (WORDMARK_WIDTH + 8) - 4;
	WORDMARK.forEach((line, row) => {
		[...line].forEach((char, column) => {
			if (column >= visible || char === ' ') return;
			const shine = !done && Math.abs(column - band) < 1.5;
			text(frame, x0 + column, y0 + row, char, {
				fg: shine ? ('#ffffff' as Hex) : wordmarkColor(column, WORDMARK_WIDTH)
			});
		});
	});
};

/** "Contributions CLI · by Ahmad Awais", typed out (on two lines when `split`). */
const drawTagline = (
	frame: Frame,
	at: { x: number; y: number; split: boolean },
	time: number,
	start: number,
	done: boolean,
	unicode: boolean
) => {
	const tail = at.split ? BYLINE : ` ${glyph(unicode).dot} ${BYLINE}`;
	const full = TAGLINE + tail;
	const typed = done ? full.length : Math.floor(clamp((time - start) / 400) * full.length);
	if (typed <= 0) return;
	const head = full.slice(0, Math.min(typed, TAGLINE.length));
	const rest = typed > TAGLINE.length ? full.slice(TAGLINE.length, typed) : '';
	let end = text(frame, at.x, at.y, head, { fg: GH.bright, bold: true });
	if (at.split && rest) end = text(frame, at.x, at.y + 1, rest, { fg: GH.muted });
	else end = text(frame, end, at.y, rest, { fg: GH.muted });
	if (!done && typed < full.length) {
		text(frame, end, at.split && rest ? at.y + 1 : at.y, unicode ? '▌' : '_', { fg: GH.blue });
	}
};

/** Small ✦ · twinkles around a box, alternating while `time` moves; a quiet pair when done. */
const drawTwinkles = (
	frame: Frame,
	box: { x: number; y: number; columns: number; rows: number },
	time: number,
	start: number,
	done: boolean,
	unicode: boolean
) => {
	const g = glyph(unicode);
	const spots = [
		[box.x + box.columns, box.y + 1],
		[box.x - 1, box.y + Math.floor(box.rows * 0.35)],
		[box.x + box.columns + 1, box.y + box.rows - 3],
		[box.x + Math.floor(box.columns * 0.2), box.y],
		[box.x + Math.floor(box.columns * 0.85), box.y + box.rows - 1]
	];
	if (done) {
		text(frame, spots[0][0], spots[0][1], g.sparkles[1], { fg: mix(GH.gold, GH.canvas, 0.3) });
		text(frame, spots[2][0], spots[2][1], g.dot, { fg: GH.muted });
		return;
	}
	if (time < start) return;
	spots.forEach(([x, y], i) => {
		const phase = Math.floor((time - start) / 110 + i * 1.7) % 4;
		if (phase === 3 || x < 0 || x >= frame.rect.columns) return;
		const char = phase === 1 ? g.sparkles[1] : phase === 2 ? g.sparkles[2] : g.dot;
		text(frame, x, y, char, { fg: phase === 1 ? GH.gold : GH.yellow });
	});
};

/** Draw the intro at `time` ms. At INTRO_MS it draws the frame that stays on screen. */
export const drawIntro = (frame: Frame, time: number, unicode: boolean, depth: StarDepth = 'plain') => {
	const layout = introLayout(frame.rect.columns, unicode, depth);
	const done = time >= INTRO_MS;
	const g = glyph(unicode);

	if (layout.art) {
		// The logo: outline, fill, Octocat, shine (0–850 ms), with twinkles around it.
		const look = done ? STAR_DONE : starLook(time, 0, 850);
		drawStar(frame, 2, 0, layout.art, look, depth);
		drawTwinkles(
			frame,
			{ x: 2, y: 0, columns: layout.art.columns, rows: layout.art.rows },
			time,
			350,
			done,
			unicode
		);
		drawWordmark(frame, layout.wordmark!.x, layout.wordmark!.y, time, 300, done);
		drawTagline(frame, layout.tagline, time, 600, done, unicode);
		return;
	}

	if (layout.kind === 'classic') {
		const x0 = 2;
		drawWordmark(frame, x0, 1, time, 0, done);
		const sx = x0 + WORDMARK_WIDTH + 3;
		const star = done ? g.star : growingStar(unicode, time, 250);
		if (star) text(frame, sx, 2, star, { fg: GH.gold, bold: true });
		drawTwinkles(frame, { x: sx - 1, y: 1, columns: 3, rows: 3 }, time, 450, done, unicode);
		drawTagline(frame, layout.tagline, time, 450, done, unicode);
		return;
	}

	// One line: ★ GitHub Stars, then the tagline.
	const title = 'GitHub Stars';
	const shown = done ? title.length : Math.ceil(clamp(time / 500) * title.length);
	const star = done ? g.star : growingStar(unicode, time, 150) || ' ';
	text(frame, 2, 1, star, { fg: GH.gold, bold: true });
	const band = (time / 600) * (title.length + 6) - 3;
	[...title.slice(0, shown)].forEach((char, i) => {
		const shine = !done && Math.abs(i - band) < 1.5;
		text(frame, 4 + i, 1, char, { fg: shine ? ('#ffffff' as Hex) : wordmarkColor(i, title.length), bold: true });
	});
	drawTagline(frame, { x: 4 + title.length + 1, y: 1, split: false }, time, 400, done, unicode);
};

export const introScene = (columns: number, unicode: boolean, depth: StarDepth = 'plain'): Scene => ({
	rows: introLayout(columns, unicode, depth).rows,
	duration: INTRO_MS,
	interruptExits: true,
	draw: (frame, time) => drawIntro(frame, time, unicode, depth)
});

// Celebrations

/** Whether the burst can show the small logo next to the message. */
const burstWithLogo = (columns: number, message: string, unicode: boolean, depth: StarDepth) =>
	unicode && depth !== 'plain' && columns >= 2 + STAR_SMALL.columns + 3 + Math.min(widthOf(message) + 2, 30);

/** A ring of stars bursting out of the logo (or a ★) next to a success message. */
export const drawBurst = (
	frame: Frame,
	time: number,
	message: string,
	unicode: boolean,
	depth: StarDepth = 'plain'
) => {
	const g = glyph(unicode);
	const done = time >= BURST_MS;
	const logo = burstWithLogo(frame.rect.columns, message, unicode, depth);
	const rows = logo ? STAR_SMALL.rows : 3;
	const cy = Math.floor(rows / 2);
	const messageStart = logo ? 2 + STAR_SMALL.columns + 3 : 4;
	const width = widthOf(message) + 2;

	if (logo) drawStar(frame, 2, 0, STAR_SMALL, done ? STAR_DONE : starLook(time, 0, 550), depth);

	if (!done) {
		const progress = easeOut(clamp(time / (BURST_MS * 0.8)));
		// From the middle of the logo, or of the message.
		const cx = logo ? 2 + STAR_SMALL.columns / 2 : messageStart + width / 2;
		const reach = Math.max(6, Math.min(logo ? 22 : width / 2 + 10, (frame.rect.columns - cx - 1) / 1.1));
		const rays = 18;
		for (let i = 0; i < rays; i++) {
			const angle = (i / rays) * Math.PI * 2 + 0.2;
			const r = (logo ? 8 : 0) + progress * reach;
			const x = Math.round(cx + Math.cos(angle) * r * 1.1);
			const y = Math.round(cy + Math.sin(angle) * Math.min(cy, r / 3));
			if (x < 0 || x >= frame.rect.columns || y < 0 || y >= rows) continue;
			if (logo && x >= 1 && x < 3 + STAR_SMALL.columns) continue;
			if (y === cy && x >= messageStart - 2 && x < messageStart + width) continue;
			const phase = Math.min(g.sparkles.length - 1, Math.floor(progress * g.sparkles.length));
			const char = g.sparkles[g.sparkles.length - 1 - phase];
			text(frame, x, y, char, { fg: mix(STAR_COLORS[i % STAR_COLORS.length], GH.canvas, progress * 0.6) });
		}
	}

	if (done || time > 120) {
		if (!logo) text(frame, messageStart - 2, cy, g.star, { fg: GH.gold, bold: true });
		const x = text(frame, messageStart, cy, `${g.check} `, { fg: GH.green, bold: true });
		text(frame, x, cy, message, { fg: GH.bright, bold: true });
	}
};

export const burstScene = (message: string, unicode: boolean, depth: StarDepth = 'plain', columns = 80): Scene => ({
	rows: burstWithLogo(columns, message, unicode, depth) ? STAR_SMALL.rows : 3,
	duration: BURST_MS,
	draw: (frame, time) => drawBurst(frame, time, message, unicode, depth)
});

/** Stars rain down, then settle into a row above the message. */
export const drawShower = (frame: Frame, time: number, message: string, unicode: boolean) => {
	const g = glyph(unicode);
	const done = time >= SHOWER_MS;
	const width = Math.min(frame.rect.columns, Math.max(30, widthOf(message) + 8));
	const settled = (x: number) => (x % 4 === 0 ? g.star : x % 4 === 2 ? g.sparkles[1] : '');

	if (!done) {
		const random = seeded(42);
		for (let i = 0; i < 26; i++) {
			const x = Math.floor(random() * width);
			const delay = random() * 600;
			const speed = 70 + random() * 60;
			const y = Math.floor((time - delay) / speed);
			if (time < delay || y > 1) continue;
			text(frame, x, y, y === 0 ? g.dot : g.sparkles[i % 3 === 0 ? 4 : 1], {
				fg: STAR_COLORS[i % STAR_COLORS.length]
			});
		}
	}

	// The row of settled stars fills in from the left.
	const fill = done ? width : Math.floor(clamp((time - 300) / 700) * width);
	for (let x = 2; x < fill - 1; x++) {
		const char = settled(x);
		if (char) text(frame, x, 1, char, { fg: mix(GH.gold, GH.purple, x / width) });
	}

	if (done || time > 250) {
		const x = text(frame, 2, 2, `${g.check} `, { fg: GH.green, bold: true });
		text(frame, x, 2, message, { fg: GH.bright, bold: true });
	}
};

export const showerScene = (message: string, unicode: boolean): Scene => ({
	rows: 3,
	duration: SHOWER_MS,
	draw: (frame, time) => drawShower(frame, time, message, unicode)
});
