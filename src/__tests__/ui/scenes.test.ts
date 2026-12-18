import { describe, it, expect } from 'vitest';
import { createTestApp, type Frame } from 'tui';
import {
	BURST_MS,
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
		expect(introLayout(WORDMARK_WIDTH + 10, true)).toEqual({ compact: true, rows: 3 });
		expect(introLayout(80, true)).toEqual({ compact: false, rows: 6 });
		const screen = snapshot(30, 3, frame => drawIntro(frame, INTRO_MS, true));
		expect(screen[1]).toContain('★ GitHub Stars');
	});

	it('falls back to plain ASCII without Unicode', () => {
		expect(introLayout(120, false).compact).toBe(true);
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
