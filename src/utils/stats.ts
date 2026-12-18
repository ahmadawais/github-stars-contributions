import type { Contribution } from '../types.js';

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** YYYY-MM-DD of a contribution's date, or '' when it has none. */
export const dayOf = (contribution: Pick<Contribution, 'date'>): string => String(contribution.date ?? '').slice(0, 10);

const yearOf = (contribution: Pick<Contribution, 'date'>): number => Number(dayOf(contribution).slice(0, 4)) || 0;

const monthOf = (contribution: Pick<Contribution, 'date'>): number => Number(dayOf(contribution).slice(5, 7)) || 0;

/** Newest first, by date. */
export const byNewest = <T extends Pick<Contribution, 'date'>>(contributions: T[]): T[] =>
	[...contributions].sort((a, b) => dayOf(b).localeCompare(dayOf(a)));

/** Count per key, largest first, then by key. */
const tally = <K extends string | number>(keys: K[]): { key: K; count: number }[] => {
	const counts = new Map<K, number>();
	for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
	return [...counts.entries()]
		.map(([key, count]) => ({ key, count }))
		.sort((a, b) => b.count - a.count || String(a.key).localeCompare(String(b.key)));
};

export const countsByType = (contributions: Contribution[]) =>
	tally(contributions.map(c => String(c.type ?? ''))).map(({ key, count }) => ({ type: key, count }));

/** Count per year, newest year first. */
export const countsByYear = (contributions: Contribution[]) =>
	tally(contributions.map(yearOf).filter(Boolean))
		.map(({ key, count }) => ({ year: key, count }))
		.sort((a, b) => b.year - a.year);

/**
 * Contributions per month for the `months` months ending with `now`'s month, oldest first:
 * one value per sparkline column.
 */
export const monthlyCounts = (contributions: Contribution[], now: Date, months = 12): number[] => {
	const counts = new Array<number>(months).fill(0);
	const end = now.getUTCFullYear() * 12 + now.getUTCMonth();
	for (const contribution of contributions) {
		const year = yearOf(contribution);
		const month = monthOf(contribution);
		if (!year || !month) continue;
		const index = months - 1 - (end - (year * 12 + month - 1));
		if (index >= 0 && index < months) counts[index] += 1;
	}
	return counts;
};

export interface YearStats {
	year: number;
	total: number;
	private: number;
	byType: { type: string; count: number }[];
	/** Twelve counts, January first. */
	byMonth: number[];
	busiestMonth: { month: string; count: number } | null;
	latest: Contribution | null;
}

export interface Stats {
	total: number;
	private: number;
	withClientId: number;
	byType: { type: string; count: number }[];
	byYear: { year: number; count: number }[];
	year: YearStats;
}

/** Everything `gsc stats` shows, for one year plus all time. */
export const computeStats = (contributions: Contribution[], year: number): Stats => {
	const inYear = contributions.filter(c => yearOf(c) === year);
	const byMonth = new Array<number>(12).fill(0);
	for (const contribution of inYear) {
		const month = monthOf(contribution);
		if (month) byMonth[month - 1] += 1;
	}
	const peak = Math.max(0, ...byMonth);

	return {
		total: contributions.length,
		private: contributions.filter(c => c.private).length,
		withClientId: contributions.filter(c => c.externalId).length,
		byType: countsByType(contributions),
		byYear: countsByYear(contributions),
		year: {
			year,
			total: inYear.length,
			private: inYear.filter(c => c.private).length,
			byType: countsByType(inYear),
			byMonth,
			busiestMonth: peak > 0 ? { month: MONTHS[byMonth.indexOf(peak)], count: peak } : null,
			latest: byNewest(inYear)[0] ?? null
		}
	};
};
