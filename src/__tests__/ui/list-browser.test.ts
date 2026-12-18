import { describe, it, expect, vi } from 'vitest';
import { createTestApp, widthOf } from 'tui';
import { browserApp, matchesQuery } from '../../ui/list-browser.js';
import { expectBoxesAligned } from './boxes.js';
import type { Contribution } from '../../types.js';

const data: Contribution[] = [
	{
		id: 'a1',
		type: 'SPEAKING',
		title: 'Node.js CLIs at Some Conf',
		description: 'A talk',
		date: '2026-05-10T00:00:00.000Z',
		url: 'https://example.com/talk',
		externalId: 'talk:conf'
	},
	{
		id: 'a2',
		type: 'BLOGPOST',
		title: 'My Blog Post',
		description: 'Words',
		date: '2026-06-01T00:00:00.000Z',
		url: 'https://example.com/post',
		private: true
	},
	{
		id: 'a3',
		type: 'VIDEO_PODCAST',
		title: 'Old video',
		description: 'Legacy',
		date: '2024-02-01T00:00:00.000Z',
		url: 'https://example.com/v'
	},
	{
		id: 'a4',
		type: 'SPEAKING',
		title: 'Another talk',
		description: 'Talk two',
		date: '2025-11-01T00:00:00.000Z',
		url: 'https://example.com/t2'
	}
];

const open = (columns = 110, rows = 24) => {
	const openUrl = vi.fn();
	const onQuit = vi.fn();
	const { app, state } = browserApp(data, { now: new Date('2026-12-18T00:00:00Z'), unicode: true, openUrl, onQuit });
	const test = createTestApp({ columns, rows, ...app });
	test.advance(1000); // past the row reveal
	return { test, state, openUrl, onQuit };
};

const rowWith = (screen: string[], marker: string) => screen.find(line => line.includes(marker)) ?? '';

describe('list browser', () => {
	it('shows a header, per-month sparkline, type counts and the newest first', () => {
		const { test } = open();
		const screen = test.screen();
		expect(screen[0]).toContain('★ GitHub Stars · contributions');
		expect(screen[0]).toContain('4 total · 1 private');
		expect(screen.join('\n')).toContain('Last 24 months');
		expect(screen.join('\n')).toContain('🎤 2');
		expect(rowWith(screen, '›')).toContain('My Blog Post');
		expect(rowWith(screen, 'My Blog Post')).toContain('🔒');
		expect(rowWith(screen, 'Node.js CLIs')).toContain('client:talk:conf');
		expect(rowWith(screen, 'Old video')).toContain('VIDEO_PODCAST*');
	});

	it('moves with arrows and j/k', () => {
		const { test, state } = open();
		test.press('down');
		test.press('j');
		expect(state.index).toBe(2);
		test.press('k');
		expect(state.index).toBe(1);
		expect(rowWith(test.screen(), '›')).toContain('Node.js CLIs');
		test.press('end');
		expect(state.index).toBe(3);
		test.press('home');
		expect(state.index).toBe(0);
	});

	it('switches type with tab, shift+tab and the side arrows', () => {
		const { test, state } = open();
		test.press('tab');
		expect(state.tab).toBe(1);
		expect(test.screen().join('\n')).toContain('2 shown'); // SPEAKING
		test.press('shift+tab');
		expect(state.tab).toBe(0);
		test.press('left');
		expect(state.tab).toBe(3); // wraps around
		test.press('right');
		expect(state.tab).toBe(0);
	});

	it('filters with / and keeps the filter on Enter, clears it on Escape', () => {
		const { test, state } = open();
		test.press('/');
		expect(state.filtering).toBe(true);
		test.type('blog');
		expect(state.query).toBe('blog');
		expect(test.screen().join('\n')).toContain('1 shown');
		test.press('enter');
		expect(state.filtering).toBe(false);
		expect(state.query).toBe('blog');
		test.press('escape');
		expect(state.query).toBe('');
		expect(test.screen().join('\n')).toContain('4 shown');
	});

	it('typing in the filter never triggers list keys', () => {
		const { test, state, onQuit, openUrl } = open();
		test.press('/');
		test.type('jkqo');
		expect(state.index).toBe(0);
		expect(onQuit).not.toHaveBeenCalled();
		expect(openUrl).not.toHaveBeenCalled();
	});

	it('opens details on Enter, opens the URL with o, closes with Escape', () => {
		const { test, state, openUrl } = open();
		test.press('enter');
		expect(state.detail?.id).toBe('a2');
		const screen = test.screen().join('\n');
		expect(screen).toContain('📝 BLOGPOST');
		expect(screen).toContain('private (hidden on your profile)');
		expect(screen).toContain('https://example.com/post');
		test.press('o');
		expect(openUrl).toHaveBeenCalledWith('https://example.com/post');
		test.press('escape');
		expect(state.detail).toBeNull();
	});

	describe('details box at narrow widths', () => {
		const long: Contribution = {
			id: 'server-id-0123456789abcdef',
			type: 'SPEAKING',
			title: 'Building delightful command-line tools with TypeScript, 漢字のタイトル, and a long title 🎉',
			description: 'A talk about terminals. '.repeat(30),
			date: '2026-05-10T00:00:00.000Z',
			url: 'https://example.com/talks/building-delightful-command-line-tools-with-typescript',
			externalId: 'talk:delightful-command-line-tools-2026',
			private: true
		};
		for (const columns of [40, 60, 100]) {
			it(`${columns} columns: wraps to the box, cuts with …, borders line up`, () => {
				const { app } = browserApp([long], {
					now: new Date('2026-12-18T00:00:00Z'),
					unicode: true,
					openUrl: vi.fn(),
					onQuit: vi.fn()
				});
				const test = createTestApp({ columns, rows: 24, ...app });
				test.advance(1000);
				test.press('enter');
				const screen = test.screen();
				for (const line of screen) expect(widthOf(line), line).toBeLessThanOrEqual(columns);
				expect(expectBoxesAligned(screen, '🎤 SPEAKING')).toBe(1);
				const all = screen.join('\n');
				expect(all).toContain('esc close');
				expect(screen.some(line => line.includes('A talk') && /…\s*│/.test(line))).toBe(true);
				if (columns < 60) {
					// Short labels, and the URL keeps two lines instead of one cut short.
					expect(all).toContain('Client ');
					expect(all).toMatch(/URL {4}https:\/\/example\.com/);
				} else expect(all).toContain('Visibility private (hidden on your profile)');
			});
		}
	});

	it('o opens the highlighted URL from the list', () => {
		const { test, openUrl } = open();
		test.press('down');
		test.press('o');
		expect(openUrl).toHaveBeenCalledWith('https://example.com/talk');
		expect(test.screen().join('\n')).toContain('Opening https://example.com/talk');
	});

	it('quits with q, Escape and Ctrl+C', () => {
		for (const key of ['q', 'escape', 'ctrl+c']) {
			const { test, onQuit } = open();
			test.press(key);
			expect(onQuit).toHaveBeenCalledTimes(1);
		}
	});

	it('fits a narrow terminal: short dates, icons only, no summary rows', () => {
		const { test } = open(50, 14);
		const screen = test.screen();
		expect(screen.join('\n')).not.toContain('Last 24 months');
		expect(rowWith(screen, 'My Blog Post')).toContain('26-06-01');
		expect(rowWith(screen, 'My Blog Post')).not.toContain('BLOGPOST');
		expect(screen.every(line => line.length <= 50)).toBe(true);
	});

	it('draws ASCII badges without Unicode', () => {
		const { app } = browserApp(data, { unicode: false, now: new Date('2026-12-18') });
		const test = createTestApp({ columns: 110, rows: 24, ...app });
		test.advance(1000);
		const screen = test.screen();
		expect(screen.join('\n')).toContain('[BLG]');
		expect(screen.every(line => /^[\x20-\x7e]*$/.test(line))).toBe(true);
		test.press('enter');
		expect(test.screen().every(line => /^[\x20-\x7e]*$/.test(line))).toBe(true);
	});
});

describe('matchesQuery', () => {
	it('matches title, type, date, URL and client ID, ignoring case', () => {
		expect(matchesQuery(data[0], 'node.JS')).toBe(true);
		expect(matchesQuery(data[0], 'speaking')).toBe(true);
		expect(matchesQuery(data[0], '2026-05')).toBe(true);
		expect(matchesQuery(data[0], 'example.com/talk')).toBe(true);
		expect(matchesQuery(data[0], 'talk:conf')).toBe(true);
		expect(matchesQuery(data[0], 'nope')).toBe(false);
		expect(matchesQuery(data[0], '   ')).toBe(true);
	});
});
