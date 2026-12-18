/**
 * GitHub Stars animations: the intro wordmark, a star burst and a star shower.
 *
 * Each scene is a pure function of (frame, time), so tests can draw any moment with
 * tui's `createTestApp`. Text, Unicode and colour only: no logo images.
 */
import { easeOut, type Frame, text, widthOf } from 'tui';
import { GH, glyph, type Hex } from './palette.js';
import type { Scene } from './play.js';

/** The "GitHub Stars" wordmark, the same block letters as the static banner. */
export const WORDMARK = ['▄▖▘▗ ▖▖  ▌   ▄▖▗', '▌ ▌▜▘▙▌▌▌▛▌  ▚ ▜▘▀▌▛▘▛▘', '▙▌▌▐▖▌▌▙▌▙▌  ▄▌▐▖█▌▌ ▄▌'];
export const WORDMARK_WIDTH = Math.max(...WORDMARK.map(line => [...line].length));

export const TAGLINE = 'Contributions CLI';
export const BYLINE = 'by Ahmad Awais';

export const INTRO_MS = 1000;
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

const hex = (value: string) => [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16));

/** Mix two #rrggbb colours. */
export const mix = (from: string, to: string, amount: number): Hex => {
	const a = hex(from);
	const b = hex(to);
	const t = clamp(amount);
	return `#${a
		.map((v, i) =>
			Math.round(v + (b[i] - v) * t)
				.toString(16)
				.padStart(2, '0')
		)
		.join('')}`;
};

const STAR_COLORS: Hex[] = [GH.gold, GH.yellow, GH.purple, GH.blue, GH.green, GH.pink];

/** Wordmark colour at a column: GitHub Stars purple to GitHub blue. */
const wordmarkColor = (column: number, width: number) => mix(GH.starsLight, GH.blue, column / Math.max(1, width - 1));

// Intro

export interface IntroLayout {
	compact: boolean;
	rows: number;
}

/** The full wordmark needs ~34 columns and Unicode; otherwise a one-line title. */
export const introLayout = (columns: number, unicode: boolean): IntroLayout => {
	const compact = !unicode || columns < WORDMARK_WIDTH + 11;
	return { compact, rows: compact ? 3 : 6 };
};

/** A star that grows from a dot, then settles. */
const growingStar = (unicode: boolean, time: number, start: number) => {
	const g = glyph(unicode);
	if (time < start) return '';
	const steps = unicode ? ['·', '✧', '✦', '✶', '✷', '★'] : ['.', '+', '*'];
	const step = Math.floor((time - start) / 70);
	return steps[Math.min(step, steps.length - 1)] ?? g.star;
};

/** Draw the intro at `time` ms. At INTRO_MS it draws the frame that stays on screen. */
export const drawIntro = (frame: Frame, time: number, unicode: boolean) => {
	const layout = introLayout(frame.rect.columns, unicode);
	const done = time >= INTRO_MS;
	const g = glyph(unicode);
	const x0 = 2;

	if (layout.compact) {
		const title = 'GitHub Stars';
		const shown = done ? title.length : Math.ceil(clamp(time / 500) * title.length);
		const star = done ? g.star : growingStar(unicode, time, 150) || ' ';
		text(frame, x0, 1, star, { fg: GH.gold, bold: true });
		const band = (time / 600) * (title.length + 6) - 3;
		[...title.slice(0, shown)].forEach((char, i) => {
			const shine = !done && Math.abs(i - band) < 1.5;
			text(frame, x0 + 2 + i, 1, char, {
				fg: shine ? ('#ffffff' as Hex) : wordmarkColor(i, title.length),
				bold: true
			});
		});
		drawTagline(frame, x0 + 2 + title.length + 1, 1, time, done, unicode);
		return;
	}

	// Falling stars behind the wordmark.
	if (!done) {
		const random = seeded(7);
		const width = Math.min(frame.rect.columns, WORDMARK_WIDTH + 14);
		for (let i = 0; i < 9; i++) {
			const x = Math.floor(random() * width);
			const delay = random() * 450;
			const speed = 90 + random() * 70;
			const y = Math.floor((time - delay) / speed);
			if (time < delay || y > 4) continue;
			const char = y < 2 ? g.sparkles[1] : g.dot;
			text(frame, x, y, char, { fg: mix(GH.gold, GH.muted, y / 4) });
		}
	}

	// The wordmark sweeps in from the left with a shimmer band.
	const reveal = done ? 1 : easeOut(clamp(time / 550));
	const visible = Math.ceil(reveal * WORDMARK_WIDTH);
	const band = ((time - 150) / 600) * (WORDMARK_WIDTH + 8) - 4;
	WORDMARK.forEach((line, row) => {
		[...line].forEach((char, column) => {
			if (column >= visible || char === ' ') return;
			const shine = !done && Math.abs(column - band) < 1.5;
			text(frame, x0 + column, 1 + row, char, {
				fg: shine ? ('#ffffff' as Hex) : wordmarkColor(column, WORDMARK_WIDTH)
			});
		});
	});

	// A star twinkles in next to it.
	const sx = x0 + WORDMARK_WIDTH + 3;
	const star = done ? g.star : growingStar(unicode, time, 250);
	if (star) text(frame, sx, 2, star, { fg: GH.gold, bold: true });
	if (!done && time > 450) {
		const twinkle = Math.floor(time / 120) % 2 === 0;
		text(frame, twinkle ? sx - 2 : sx + 2, twinkle ? 1 : 3, g.sparkles[2], { fg: GH.yellow });
		text(frame, twinkle ? sx + 2 : sx - 2, twinkle ? 3 : 1, g.dot, { fg: GH.muted });
	}
	if (done) {
		text(frame, sx + 2, 1, g.sparkles[1], { fg: mix(GH.gold, GH.canvas, 0.35) });
		text(frame, sx - 2, 3, g.dot, { fg: GH.muted });
	}

	drawTagline(frame, x0, 5, time, done, unicode);
};

/** "Contributions CLI · by Ahmad Awais", typed out. */
const drawTagline = (frame: Frame, x: number, y: number, time: number, done: boolean, unicode: boolean) => {
	const full = `${TAGLINE} ${glyph(unicode).dot} ${BYLINE}`;
	const typed = done ? full.length : Math.floor(clamp((time - 400) / 450) * full.length);
	if (typed <= 0) return;
	const head = full.slice(0, Math.min(typed, TAGLINE.length));
	const tail = typed > TAGLINE.length ? full.slice(TAGLINE.length, typed) : '';
	let end = text(frame, x, y, head, { fg: GH.bright, bold: true });
	end = text(frame, end, y, tail, { fg: GH.muted });
	if (!done && typed < full.length) text(frame, end, y, unicode ? '▌' : '_', { fg: GH.blue });
};

export const introScene = (columns: number, unicode: boolean): Scene => ({
	rows: introLayout(columns, unicode).rows,
	duration: INTRO_MS,
	interruptExits: true,
	draw: (frame, time) => drawIntro(frame, time, unicode)
});

// Celebrations

const messageStart = 4;

/** A ring of stars bursting out of a success message. */
export const drawBurst = (frame: Frame, time: number, message: string, unicode: boolean) => {
	const g = glyph(unicode);
	const done = time >= BURST_MS;
	const width = widthOf(message) + 2;
	const cy = 1;

	if (!done) {
		const progress = easeOut(clamp(time / (BURST_MS * 0.8)));
		const cx = messageStart + width / 2;
		const reach = Math.max(6, Math.min(width / 2 + 10, (frame.rect.columns - cx - 1) / 1.1));
		const rays = 18;
		for (let i = 0; i < rays; i++) {
			const angle = (i / rays) * Math.PI * 2 + 0.2;
			const r = progress * reach;
			const x = Math.round(cx + Math.cos(angle) * r * 1.1);
			const y = Math.round(cy + Math.sin(angle) * Math.min(1, r / 3));
			if (x < 0 || x >= frame.rect.columns || y < 0 || y > 2) continue;
			if (y === cy && x >= messageStart - 2 && x < messageStart + width) continue;
			const phase = Math.min(g.sparkles.length - 1, Math.floor(progress * g.sparkles.length));
			const char = g.sparkles[g.sparkles.length - 1 - phase];
			text(frame, x, y, char, { fg: mix(STAR_COLORS[i % STAR_COLORS.length], GH.canvas, progress * 0.6) });
		}
	}

	const pop = done || time > 120;
	if (pop) {
		text(frame, messageStart - 2, cy, g.star, { fg: GH.gold, bold: true });
		const x = text(frame, messageStart, cy, `${g.check} `, { fg: GH.green, bold: true });
		text(frame, x, cy, message, { fg: GH.bright, bold: true });
	}
};

export const burstScene = (message: string, unicode: boolean): Scene => ({
	rows: 3,
	duration: BURST_MS,
	draw: (frame, time) => drawBurst(frame, time, message, unicode)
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
