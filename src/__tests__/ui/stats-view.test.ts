import { describe, it, expect } from 'vitest';
import { createTestApp, widthOf } from 'tui';
import { expectBoxesAligned } from './boxes.js';
import { drawStats, sparkline, STATS_MS, statsHeight, statsLines } from '../../ui/stats-view.js';
import { computeStats } from '../../utils/stats.js';
import type { Contribution } from '../../types.js';

const strip = (value: string) => value.replace(/\x1b\[[0-9;]*m/g, '');

const data: Contribution[] = [
	{ id: '1', type: 'SPEAKING', title: 'Keynote', description: '', date: '2026-05-10T00:00:00.000Z' },
	{ id: '2', type: 'SPEAKING', title: 'Meetup', description: '', date: '2026-05-20T00:00:00.000Z' },
	{ id: '3', type: 'BLOGPOST', title: 'Post', description: '', date: '2026-09-01T00:00:00.000Z', private: true },
	{ id: '4', type: 'VIDEO', title: 'Old', description: '', date: '2025-02-01T00:00:00.000Z' }
];
const stats = computeStats(data, 2026);

describe('stats view', () => {
	it('prints a plain year in review', () => {
		const text = statsLines(stats, true).map(strip).join('\n');
		expect(text).toContain('★ GitHub Stars · Year in review 2026');
		expect(text).toContain('3 contributions in 2026 · 4 all time · 1 private');
		expect(text).toContain('Busiest month   May (2)');
		expect(text).toContain('Latest          2026-09-01  📝 Post');
		expect(text).toMatch(/🎤 SPEAKING +2 +█{20}/);
		expect(text).toMatch(/2025 +1 +█{7}/);
		expect(text).toContain('Per month in 2026');
	});

	it('the animated panel ends with every row complete', () => {
		const rows = statsHeight(stats, true);
		const screen = createTestApp({
			columns: 80,
			rows,
			view: frame => drawStats(frame, stats, STATS_MS, true)
		}).screen();
		const text = screen.join('\n');
		expect(screen[0]).toContain('★ GitHub Stars · 2026 in review');
		expect(text).toContain('3 contributions in 2026');
		expect(text).toMatch(/SPEAKING +2 +█{20}/);
		expect(text).toContain('Per month in 2026');
		expect(screen[rows - 1]).toMatch(/^╰─+╯$/);
	});

	it('counts up and grows the bars during the reveal', () => {
		const rows = statsHeight(stats, true);
		const early = createTestApp({ columns: 80, rows, view: frame => drawStats(frame, stats, 60, true) })
			.screen()
			.join('\n');
		expect(early).not.toMatch(/█{20}/);
	});

	it('has an ASCII fallback', () => {
		const text = statsLines(stats, false).map(strip).join('\n');
		expect(/^[\x0a\x20-\x7e]*$/.test(text)).toBe(true);
		expect(text).toContain('[SPK] SPEAKING');
	});

	it('draws a sparkline per month', () => {
		expect(sparkline([0, 1, 2, 4], true)).toBe('▁▃▅█');
		expect(sparkline([0, 0], true)).toBe('▁▁');
		expect(sparkline([0, 4], false)).toBe('_#');
	});

	describe('panel fits its width', () => {
		const long = computeStats(
			[
				...data,
				{
					id: '5',
					type: 'OPEN_SOURCE_PROJECT',
					title: 'A very long project title with 漢字 and more words than any panel can hold 🎉',
					description: '',
					date: '2026-11-01T00:00:00.000Z'
				}
			],
			2026
		);
		for (const [columns, depth] of [
			[40, 'plain'],
			[60, 'plain'],
			[80, 'truecolor'],
			[100, 'truecolor']
		] as const) {
			it(`${columns} columns (${depth}): right border lines up, bars shrink instead of being cut`, () => {
				const rows = statsHeight(long, true);
				const screen = createTestApp({
					columns,
					rows,
					view: frame => drawStats(frame, long, STATS_MS, true, depth)
				}).screen();
				for (const line of screen) expect(widthOf(line)).toBeLessThanOrEqual(columns);
				expect(expectBoxesAligned(screen)).toBe(1);
				const bars = screen.filter(line => line.includes('█') && !line.includes('▀'));
				expect(bars.length).toBeGreaterThan(0);
				for (const line of bars) expect(line).not.toMatch(/█…/);
				// The rows beside the corner logo stop before it.
				if (columns >= 80) expect(screen[2]).toMatch(/contributions in 2026[^▀▄]*\s{2,}[▀▄ ]/);
			});
		}

		it('the plain panel keeps full-width bars', () => {
			const text = statsLines(long, true).map(strip).join('\n');
			expect(text).toMatch(/█{20}/);
		});
	});
});
