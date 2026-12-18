import { describe, it, expect } from 'vitest';
import { createTestApp, widthOf } from 'tui';
import { createProgress, drawProgress, WINDOW } from '../../ui/batch-progress.js';
import type { BatchItem } from '../../commands/batch.js';

const items = (count: number): BatchItem[] =>
	Array.from({ length: count }, (_, i) => ({
		index: i + 1,
		clientId: i % 2 === 0 ? `talk-${i + 1}` : undefined,
		payload: {
			type: 'SPEAKING',
			title: `Talk ${i + 1}`,
			description: 'd',
			url: 'https://x.com',
			date: '2026-01-01T00:00:00.000Z'
		}
	}));

const screenOf = (progress: ReturnType<typeof createProgress>, columns = 100) =>
	createTestApp({
		columns,
		rows: 1 + Math.min(progress.rows.length, WINDOW),
		view: frame => drawProgress(frame, progress, true)
	}).screen();

describe('batch progress', () => {
	it('tracks queued, sending and finished rows', () => {
		let now = 0;
		const progress = createProgress(items(3), () => now);
		progress.apply({ kind: 'sending', indices: [1] });
		expect(progress.rows.map(r => r.status)).toEqual(['sending', 'queued', 'queued']);
		now = 1000;
		progress.apply({
			kind: 'result',
			result: { index: 1, title: 'Talk 1', status: 'created', method: 'PUT', id: 'srv-1' }
		});
		expect(progress.done()).toBe(1);
		expect(progress.eta()).toBe(2000);
		progress.apply({ kind: 'sending', indices: [2, 3] });
		progress.apply({
			kind: 'result',
			result: { index: 2, title: 'Talk 2', status: 'failed', method: 'POST', error: 'Bad request' }
		});
		progress.apply({
			kind: 'result',
			result: { index: 3, title: 'Talk 3', status: 'updated', method: 'PUT', id: 'srv-3' }
		});
		now = 1500;
		progress.finish();
		expect(progress.failed()).toBe(1);
		expect(progress.eta()).toBeNull();
		expect(progress.elapsed()).toBe(1500);
	});

	it('draws the bar, spinner rows and results', () => {
		const progress = createProgress(items(3), () => 0);
		progress.apply({ kind: 'sending', indices: [1] });
		let screen = screenOf(progress);
		expect(screen[0]).toContain('Saving 3 contributions');
		expect(screen[0]).toContain('0% 0/3');
		expect(screen[1]).toContain('#1');
		expect(screen[1]).toContain('PUT /talk-1');
		expect(screen[2]).toMatch(/· #2 +POST/);

		progress.apply({
			kind: 'result',
			result: { index: 1, title: 'Talk 1', status: 'created', method: 'PUT', id: 'srv-1' }
		});
		progress.apply({
			kind: 'result',
			result: { index: 2, title: 'Talk 2', status: 'failed', method: 'POST', error: 'Bad request (400)' }
		});
		progress.apply({
			kind: 'result',
			result: { index: 3, title: 'Talk 3', status: 'updated', method: 'PUT', id: 'srv-3' }
		});
		progress.finish();
		screen = screenOf(progress);
		expect(screen[0]).toContain('✖ Saved 2 of 3');
		expect(screen[0]).toContain('100% 3/3');
		expect(screen[1]).toContain('✔ #1');
		expect(screen[1]).toContain('(srv-1)');
		expect(screen[2]).toContain('✖ #2');
		expect(screen[2]).toContain('Bad request (400)');
	});

	it('shows a window that follows the work when there are many items', () => {
		const progress = createProgress(items(20), () => 0);
		for (let i = 1; i <= 10; i++) {
			progress.apply({
				kind: 'result',
				result: { index: i, title: `Talk ${i}`, status: 'created', method: 'POST' }
			});
		}
		progress.apply({ kind: 'sending', indices: [11] });
		const window = progress.window();
		expect(window).toHaveLength(WINDOW);
		expect(window[0].index).toBe(9);
		expect(window.some(row => row.index === 11)).toBe(true);
	});

	it('marks a run stopped by an error', () => {
		const progress = createProgress(items(2), () => 0);
		progress.apply({ kind: 'sending', indices: [1] });
		progress.stop();
		expect(screenOf(progress)[0]).toContain('✖ Stopped');
	});

	describe('rows at narrow widths', () => {
		const long = 'Building delightful command-line tools with TypeScript, 漢字, and a long title';
		const progressWithLongRows = () => {
			const progress = createProgress(
				items(3).map(item => ({
					...item,
					clientId: item.clientId && 'talk:delightful-command-line-tools-2026',
					payload: { ...item.payload, title: long }
				})),
				() => 0
			);
			progress.apply({ kind: 'sending', indices: [1] });
			progress.apply({
				kind: 'result',
				result: {
					index: 2,
					title: long,
					status: 'failed',
					method: 'POST',
					error: 'Bad request: description too long'
				}
			});
			return progress;
		};

		for (const columns of [40, 60, 100]) {
			it(`${columns} columns: every row fits and the title column starts at the same place`, () => {
				const screen = screenOf(progressWithLongRows(), columns);
				for (const line of screen) expect(widthOf(line), line).toBeLessThanOrEqual(columns);
				const starts = screen.slice(1).map(line => widthOf(line.slice(0, line.indexOf('Building'))));
				expect(new Set(starts).size).toBe(1);
				expect(screen.join('\n')).toContain('Bad request');
			});
		}

		it('under 60 columns keeps only the method, so the title has room', () => {
			const screen = screenOf(progressWithLongRows(), 40);
			expect(screen[1]).toMatch(/#1 +PUT +Building delightful/);
			expect(screen[1]).not.toContain('talk:');
		});
	});
});
