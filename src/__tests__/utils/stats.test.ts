import { describe, it, expect } from 'vitest';
import { byNewest, computeStats, countsByType, countsByYear, monthlyCounts } from '../../utils/stats.js';
import type { Contribution } from '../../types.js';

const c = (date: string, type = 'SPEAKING', extra: Partial<Contribution> = {}): Contribution => ({
	id: date,
	type,
	title: `${type} ${date}`,
	description: '',
	date: `${date}T00:00:00.000Z`,
	...extra
});

const data = [
	c('2026-03-02'),
	c('2026-03-20', 'BLOGPOST', { private: true }),
	c('2026-11-05', 'OPEN_SOURCE_PROJECT', { externalId: 'oss' }),
	c('2025-12-31', 'VIDEO_PODCAST'),
	c('2024-01-15')
];

describe('stats', () => {
	it('sorts newest first', () => {
		expect(byNewest(data).map(x => x.id)).toEqual([
			'2026-11-05',
			'2026-03-20',
			'2026-03-02',
			'2025-12-31',
			'2024-01-15'
		]);
	});

	it('counts by type and by year', () => {
		expect(countsByType(data)[0]).toEqual({ type: 'SPEAKING', count: 2 });
		expect(countsByYear(data)).toEqual([
			{ year: 2026, count: 3 },
			{ year: 2025, count: 1 },
			{ year: 2024, count: 1 }
		]);
	});

	it('counts per month for a sparkline, oldest first, ending this month', () => {
		const months = monthlyCounts(data, new Date('2026-12-18T00:00:00Z'), 12);
		expect(months).toHaveLength(12);
		// Jan..Dec 2026 is the window; Dec 2025 is just outside it.
		expect(months).toEqual([0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 1, 0]);
		expect(monthlyCounts(data, new Date('2026-12-18T00:00:00Z'), 13)[0]).toBe(1);
	});

	it('reviews one year', () => {
		const stats = computeStats(data, 2026);
		expect(stats).toMatchObject({ total: 5, private: 1, withClientId: 1 });
		expect(stats.year.total).toBe(3);
		expect(stats.year.private).toBe(1);
		expect(stats.year.busiestMonth).toEqual({ month: 'Mar', count: 2 });
		expect(stats.year.latest?.id).toBe('2026-11-05');
		expect(stats.year.byMonth[2]).toBe(2);
	});

	it('handles a year with nothing in it', () => {
		const stats = computeStats(data, 2019);
		expect(stats.year).toMatchObject({ total: 0, busiestMonth: null, latest: null, byType: [] });
	});
});
