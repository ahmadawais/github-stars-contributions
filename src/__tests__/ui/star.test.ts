import { describe, it, expect } from 'vitest';
import { createTestApp } from 'tui';
import { STAR_COLORS, STAR_LARGE, STAR_SMALL, type StarArt } from '../../ui/star-art.js';
import { drawStar, pixelAt, pixelColor, STAR_DONE, starDepth, starLook, to256 } from '../../ui/star.js';

const count = (art: StarArt, kind: string) => art.pixels.join('').split(kind).length - 1;

describe('generated star art', () => {
	it.each([
		['STAR_LARGE', STAR_LARGE, 28, 13],
		['STAR_SMALL', STAR_SMALL, 14, 7]
	])('%s is %i×%i cells, two pixel rows per cell', (_, art, columns, rows) => {
		expect(art.columns).toBe(columns);
		expect(art.rows).toBe(rows);
		expect(art.pixels).toHaveLength(rows * 2);
		for (const line of art.pixels) expect(line).toMatch(new RegExp(`^[0-3]{${columns}}$`));
	});

	it('has a border, a fill and an Octocat, with the Octocat inside the star', () => {
		for (const art of [STAR_LARGE, STAR_SMALL]) {
			expect(count(art, '1')).toBeGreaterThan(0);
			expect(count(art, '2')).toBeGreaterThan(0);
			expect(count(art, '3')).toBeGreaterThan(0);
			// No Octocat pixel touches the outside or the edge of the art.
			art.pixels.forEach((line, y) =>
				[...line].forEach((kind, x) => {
					if (kind !== '3') return;
					for (const [dx, dy] of [
						[1, 0],
						[-1, 0],
						[0, 1],
						[0, -1]
					]) {
						expect(pixelAt(art, x + dx, y + dy)).not.toBe(0);
					}
				})
			);
		}
	});

	it('starts at the tip of the star and uses the whole width', () => {
		expect(STAR_LARGE.pixels[0]).toMatch(/^0+[1-3]+0+$/);
		expect(STAR_LARGE.pixels.some(line => line.startsWith('1') || line.endsWith('1'))).toBe(true);
	});

	it('uses the logo palette: light-gold border and Octocat, amber fill', () => {
		expect(STAR_COLORS).toEqual({ border: '#ebcb4e', fill: '#cf9633', octocat: '#ebcb4e' });
	});
});

describe('colour depth', () => {
	it('draws in truecolor, 256 colours, or not at all', () => {
		expect(starDepth({ COLORTERM: 'truecolor' })).toBe('truecolor');
		expect(starDepth({ COLORTERM: '24bit', TERM: 'xterm' })).toBe('truecolor');
		expect(starDepth({ TERM: 'xterm-256color' })).toBe('256');
		expect(starDepth({ TERM: 'xterm' })).toBe('plain');
		expect(starDepth({ COLORTERM: 'truecolor', NO_COLOR: '1' })).toBe('plain');
		expect(starDepth({ COLORTERM: 'truecolor' }, false)).toBe('plain');
	});

	it('maps colours to the nearest xterm-256 index', () => {
		expect(to256('#000000')).toBe(16);
		expect(to256('#ffffff')).toBe(231);
		expect(to256('#808080')).toBe(244);
		expect(to256(STAR_COLORS.border)).toBe(185); // #d7d75f
		expect(to256(STAR_COLORS.fill)).toBe(173); // #d7875f
	});

	const draw = (depth: 'truecolor' | '256' | 'plain') => {
		const app = createTestApp({
			columns: 30,
			rows: 14,
			view: frame => drawStar(frame, 0, 0, STAR_LARGE, STAR_DONE, depth)
		});
		app.screen();
		return app;
	};

	it('half-filled cells take the surface colour when one is given', () => {
		const app = createTestApp({
			columns: 30,
			rows: 14,
			view: frame => drawStar(frame, 0, 0, STAR_LARGE, STAR_DONE, 'truecolor', '#21262d')
		});
		app.screen();
		for (let y = 0; y < STAR_LARGE.rows; y++) {
			for (let x = 0; x < STAR_LARGE.columns; x++) {
				if (pixelAt(STAR_LARGE, x, y * 2) !== 0 && pixelAt(STAR_LARGE, x, y * 2 + 1) === 0) {
					expect(app.cell(x, y)).toMatchObject({ text: '▀', fg: STAR_COLORS.border, bg: '#21262d' });
					expect(draw('truecolor').cell(x, y).bg).not.toBe('#21262d');
					return;
				}
			}
		}
		throw new Error('no half-filled cell found');
	});

	it('truecolor cells carry the hex colours of their two pixels', () => {
		const app = draw('truecolor');
		// Find a cell whose top pixel is fill and bottom is the Octocat.
		for (let y = 0; y < STAR_LARGE.rows; y++) {
			for (let x = 0; x < STAR_LARGE.columns; x++) {
				if (pixelAt(STAR_LARGE, x, y * 2) === 2 && pixelAt(STAR_LARGE, x, y * 2 + 1) === 3) {
					expect(app.cell(x, y)).toMatchObject({ text: '▀', fg: STAR_COLORS.fill, bg: STAR_COLORS.octocat });
					return;
				}
			}
		}
		throw new Error('no fill-over-Octocat cell found');
	});

	it('256-colour cells carry palette indexes', () => {
		const app = draw('256');
		const cell = app.cell(14, 6);
		expect(typeof cell.fg).toBe('number');
	});

	it('draws nothing in plain mode', () => {
		expect(draw('plain').screen().join('')).toBe('');
	});

	it('transparent pixels stay the terminal background (half blocks with no bg)', () => {
		const app = draw('truecolor');
		const top = STAR_LARGE.pixels[0];
		const x = top.indexOf('1');
		// The tip's cell: pixel above is the tip, below it is star too or empty.
		expect(app.cell(0, 0).text.trim()).toBe('');
		expect(app.cell(x, 0).text).toMatch(/[▀▄]/);
	});
});

describe('animation', () => {
	it('builds up: outline, then fill, then Octocat, then a shine', () => {
		expect(starLook(0)).toMatchObject({ outline: 0, fill: 0, octocat: 0, shine: null });
		const early = starLook(150, 0, 900);
		expect(early.outline).toBeGreaterThan(0);
		expect(early.fill).toBe(0);
		const middle = starLook(500, 0, 900);
		expect(middle.fill).toBeGreaterThan(0.5);
		expect(middle.octocat).toBeGreaterThan(0);
		expect(starLook(750, 0, 900).shine).not.toBeNull();
		expect(starLook(900, 0, 900)).toEqual(STAR_DONE);
	});

	it('hides what is not drawn yet', () => {
		const look = { outline: 0, fill: 0, octocat: 0, shine: null };
		for (let y = 0; y < STAR_LARGE.pixels.length; y++) {
			for (let x = 0; x < STAR_LARGE.columns; x++) expect(pixelColor(STAR_LARGE, x, y, look)).toBeNull();
		}
	});

	it('fades the Octocat from amber to gold', () => {
		const y = STAR_LARGE.pixels.findIndex(line => line.includes('3'));
		const x = STAR_LARGE.pixels[y].indexOf('3');
		expect(pixelColor(STAR_LARGE, x, y, { outline: 1, fill: 1, octocat: 0, shine: null })).toBe(STAR_COLORS.fill);
		expect(pixelColor(STAR_LARGE, x, y, STAR_DONE)).toBe(STAR_COLORS.octocat);
	});
});
