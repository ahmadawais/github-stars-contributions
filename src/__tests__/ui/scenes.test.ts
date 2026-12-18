import { describe, it, expect } from 'vitest';
import { createTestApp, type Frame } from 'tui';
import {
	BURST_MS,
	burstScene,
	drawBurst,
	drawIntro,
	drawShower,
	INTRO_MS,
	introLayout,
	introScene,
	mix,
	seeded,
	SHOWER_MS,
	WORDMARK,
	WORDMARK_WIDTH
} from '../../ui/scenes.js';
import { STAR_COLORS, STAR_LARGE, STAR_SMALL } from '../../ui/star-art.js';

const snapshot = (columns: number, rows: number, draw: (frame: Frame) => void) =>
	createTestApp({ columns, rows, view: draw }).screen();

const isAscii = (lines: string[]) => lines.every(line => /^[\x20-\x7e]*$/.test(line));

describe('intro', () => {
	it('is short: under 1.2 seconds', () => {
		expect(INTRO_MS).toBeLessThanOrEqual(1200);
		expect(BURST_MS).toBeLessThanOrEqual(1200);
		expect(SHOWER_MS).toBeLessThanOrEqual(1200);
	});

	it('settles on the GitHub Stars wordmark, a star and the tagline', () => {
		const screen = snapshot(80, 6, frame => drawIntro(frame, INTRO_MS, true));
		expect(screen[1]).toContain(WORDMARK[0]);
		expect(screen[2]).toContain(WORDMARK[1]);
		expect(screen[3]).toContain(WORDMARK[2]);
		expect(screen.join('\n')).toContain('★');
		expect(screen[5]).toContain('Contributions CLI · by Ahmad Awais');
	});

	it('reveals the wordmark from the left and types the tagline', () => {
		const early = snapshot(80, 6, frame => drawIntro(frame, 100, true));
		const later = snapshot(80, 6, frame => drawIntro(frame, 700, true));
		const letters = (lines: string[]) =>
			lines
				.slice(1, 4)
				.join('')
				.replace(/[^▄▖▘▗▌▙▛▜▚▐▀█]/g, '').length;
		expect(letters(early)).toBeLessThan(letters(later));
		expect(early[5] ?? '').not.toContain('Contributions CLI');
		expect(later[5]).toMatch(/Contrib/);
	});

	it('draws the same frame for the same moment (deterministic sky)', () => {
		const a = snapshot(80, 6, frame => drawIntro(frame, 333, true));
		const b = snapshot(80, 6, frame => drawIntro(frame, 333, true));
		expect(a).toEqual(b);
	});

	it('uses a one-line title on narrow terminals', () => {
		expect(introLayout(WORDMARK_WIDTH + 10, true)).toMatchObject({ kind: 'text', rows: 3 });
		expect(introLayout(80, true)).toMatchObject({ kind: 'classic', rows: 6 });
		const screen = snapshot(30, 3, frame => drawIntro(frame, INTRO_MS, true));
		expect(screen[1]).toContain('★ GitHub Stars');
	});

	it('falls back to plain ASCII without Unicode', () => {
		expect(introLayout(120, false, 'truecolor').kind).toBe('text');
		for (const time of [0, 200, 500, INTRO_MS]) {
			const screen = snapshot(80, 3, frame => drawIntro(frame, time, false));
			expect(isAscii(screen)).toBe(true);
		}
		expect(snapshot(80, 3, frame => drawIntro(frame, INTRO_MS, false))[1]).toContain('* GitHub Stars');
	});

	it('lets Ctrl+C exit during the intro', () => {
		expect(introScene(80, true)).toMatchObject({ rows: 6, duration: INTRO_MS, interruptExits: true });
	});
});

describe('intro with the GitHub Stars logo', () => {
	const ink = (app: ReturnType<typeof createTestApp>, x: number, y: number) => {
		const cell = app.cell(x, y);
		return /[▀▄]/.test(cell.text) ? cell : null;
	};

	it('picks a layout for the width and colour depth', () => {
		expect(introLayout(100, true, 'truecolor')).toMatchObject({
			kind: 'large',
			rows: STAR_LARGE.rows,
			art: STAR_LARGE
		});
		expect(introLayout(60, true, '256')).toMatchObject({ kind: 'large' });
		expect(introLayout(50, true, 'truecolor')).toMatchObject({
			kind: 'beside',
			rows: STAR_SMALL.rows,
			art: STAR_SMALL
		});
		expect(introLayout(34, true, 'truecolor')).toMatchObject({ kind: 'under', rows: STAR_SMALL.rows + 7 });
		expect(introLayout(20, true, 'truecolor')).toMatchObject({ kind: 'text', art: null });
		// No logo in 16 colours (plain): the wordmark with a ★.
		expect(introLayout(100, true, 'plain')).toMatchObject({ kind: 'classic', art: null });
	});

	it('settles on the logo with the wordmark and tagline beside it', () => {
		const app = createTestApp({
			columns: 90,
			rows: 13,
			view: frame => drawIntro(frame, INTRO_MS, true, 'truecolor')
		});
		const screen = app.screen();
		const x = 2 + STAR_LARGE.columns + 4;
		expect(screen[4].slice(x)).toContain(WORDMARK[0]);
		expect(screen[6].slice(x)).toContain(WORDMARK[2]);
		expect(screen[8]).toContain('Contributions CLI · by Ahmad Awais');
		// The logo is half blocks in the logo's gold and amber, nothing else.
		const colors = new Set<string>();
		for (let y = 0; y < 13; y++) {
			for (let cx = 0; cx < 2 + STAR_LARGE.columns; cx++) {
				const cell = ink(app, cx, y);
				if (cell) [cell.fg, cell.bg].filter(c => c !== 'default').forEach(c => colors.add(String(c)));
			}
		}
		expect([...colors].sort()).toEqual([STAR_COLORS.fill, STAR_COLORS.border].sort());
	});

	it('draws the outline first, then the fill, then the Octocat, then a shine', () => {
		const colorsAt = (time: number) => {
			const app = createTestApp({
				columns: 90,
				rows: 13,
				view: frame => drawIntro(frame, time, true, 'truecolor')
			});
			app.screen();
			const seen = new Set<string>();
			for (let y = 0; y < 13; y++) {
				for (let x = 0; x < 2 + STAR_LARGE.columns; x++) {
					const cell = ink(app, x, y);
					if (cell) [cell.fg, cell.bg].filter(c => c !== 'default').forEach(c => seen.add(String(c)));
				}
			}
			return seen;
		};
		expect([...colorsAt(60)]).toEqual([STAR_COLORS.border]);
		expect(colorsAt(400).has(STAR_COLORS.fill)).toBe(true);
		// The shine lightens some cells past the logo's two colours.
		const shining = colorsAt(720);
		expect([...shining].some(c => c !== STAR_COLORS.fill && c !== STAR_COLORS.border)).toBe(true);
	});

	it('draws the logo with 256-colour indexes when the terminal has no truecolor', () => {
		const app = createTestApp({ columns: 90, rows: 13, view: frame => drawIntro(frame, INTRO_MS, true, '256') });
		app.screen();
		const cell = ink(app, 2 + Math.floor(STAR_LARGE.columns / 2), 6)!;
		expect(typeof cell.fg).toBe('number');
	});

	it('puts the wordmark under the logo on narrow terminals', () => {
		const screen = snapshot(34, STAR_SMALL.rows + 7, frame => drawIntro(frame, INTRO_MS, true, 'truecolor'));
		expect(screen[STAR_SMALL.rows + 1]).toContain(WORDMARK[0]);
		expect(screen[STAR_SMALL.rows + 5]).toContain('Contributions CLI');
		expect(screen[STAR_SMALL.rows + 6]).toContain('by Ahmad Awais');
	});
});

describe('celebrations', () => {
	it('a burst settles on the success message', () => {
		const screen = snapshot(70, 3, frame =>
			drawBurst(frame, BURST_MS, 'Added to your GitHub Stars profile!', true)
		);
		expect(screen[1]).toContain('★ ✔ Added to your GitHub Stars profile!');
		// Mid-burst there are stars around the message.
		const mid = snapshot(70, 3, frame => drawBurst(frame, 400, 'Added!', true)).join('');
		expect(mid).toMatch(/[✦✧✶✷⋆·★]/);
	});

	it('a burst shows the small logo next to the message when colour allows', () => {
		expect(burstScene('Saved!', true, 'truecolor', 80).rows).toBe(STAR_SMALL.rows);
		expect(burstScene('Saved!', true, 'plain', 80).rows).toBe(3);
		expect(burstScene('Saved!', false, 'truecolor', 80).rows).toBe(3);
		const screen = snapshot(80, STAR_SMALL.rows, frame => drawBurst(frame, BURST_MS, 'Saved!', true, 'truecolor'));
		expect(screen[3]).toMatch(/[▀▄].*✔ Saved!/);
	});

	it('a shower settles into a row of stars above the message', () => {
		const screen = snapshot(70, 3, frame => drawShower(frame, SHOWER_MS, 'All 3 saved!', true));
		expect(screen[1]).toMatch(/★/);
		expect(screen[2]).toContain('✔ All 3 saved!');
	});

	it('celebrations have ASCII fallbacks', () => {
		for (const time of [0, 300, 700, 2000]) {
			expect(isAscii(snapshot(70, 3, frame => drawBurst(frame, time, 'Saved', false)))).toBe(true);
			expect(isAscii(snapshot(70, 3, frame => drawShower(frame, time, 'Saved', false)))).toBe(true);
		}
	});

	it('never draws outside a small terminal', () => {
		expect(() => snapshot(12, 3, frame => drawBurst(frame, 300, 'A long success message', true))).not.toThrow();
		expect(() => snapshot(12, 3, frame => drawShower(frame, 300, 'A long success message', true))).not.toThrow();
	});
});

describe('helpers', () => {
	it('mixes GitHub colours', () => {
		expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
		expect(mix('#4d21fc', '#58a6ff', 0)).toBe('#4d21fc');
		expect(mix('#4d21fc', '#58a6ff', 2)).toBe('#58a6ff');
	});

	it('seeded randomness repeats', () => {
		const a = seeded(1);
		const b = seeded(1);
		expect([a(), a(), a()]).toEqual([b(), b(), b()]);
	});
});
