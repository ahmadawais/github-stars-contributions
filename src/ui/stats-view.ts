/**
 * `gsc stats`: a year-in-review panel. The same rows are printed plainly, or drawn with tui and
 * revealed with bars that grow and numbers that count up.
 */
import chalk from 'chalk';
import { drawBox, easeOut, type Frame, text, truncate, widthOf } from 'tui';
import { dayOf, MONTHS, type Stats } from '../utils/stats.js';
import { GH, glyph, type Hex, typeMeta } from './palette.js';
import type { Scene } from './play.js';
import { STAR_SMALL } from './star-art.js';
import { drawStar, STAR_DONE, type StarDepth, starLook } from './star.js';

export interface Segment {
	text?: string;
	/** A number that counts up during the reveal. */
	count?: number;
	/** A bar that grows during the reveal. */
	bar?: { value: number; max: number; width: number };
	/** Monthly counts drawn as a sparkline. */
	spark?: number[];
	color?: Hex;
	bold?: boolean;
	/** Pad the segment to this many columns. */
	pad?: number;
}

export type Row = Segment[];

export const BAR_WIDTH = 20;
export const STATS_MS = 900;

const SPARK = ['▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'];
const SPARK_ASCII = ['_', '.', '-', '=', '#'];

/** A sparkline as text, one character per value. */
export const sparkline = (values: number[], unicode: boolean): string => {
	const ticks = unicode ? SPARK : SPARK_ASCII;
	const peak = Math.max(0, ...values);
	return values
		.map(value => (peak === 0 ? ticks[0] : ticks[Math.round((value / peak) * (ticks.length - 1))]))
		.join('');
};

const barText = (bar: NonNullable<Segment['bar']>, progress: number, unicode: boolean) => {
	const full = bar.max > 0 ? Math.max(bar.value > 0 ? 1 : 0, Math.round((bar.value / bar.max) * bar.width)) : 0;
	return glyph(unicode).bar.repeat(Math.round(full * progress));
};

/** The panel's rows (no border). */
/** Columns before the bar on a type or year row: icon or indent, label, count. */
export const barOffset = (unicode: boolean) => (unicode ? 31 : 34);

/** The panel's rows (no border). Bars are `barWidth` long, so a narrow panel shrinks them. */
export const statsRows = (stats: Stats, unicode: boolean, barWidth = BAR_WIDTH): Row[] => {
	const g = glyph(unicode);
	const { year } = stats;
	const rows: Row[] = [];
	const label = (value: string, pad = 22): Segment => ({ text: value, pad, color: GH.fg });

	rows.push([
		{ count: year.total, color: GH.bright, bold: true },
		{ text: ` contribution${year.total === 1 ? '' : 's'} in ${year.year}`, color: GH.bright, bold: true },
		{ text: ` ${g.dot} ${stats.total} all time ${g.dot} ${stats.private} private`, color: GH.muted }
	]);
	rows.push([]);

	if (year.busiestMonth) {
		rows.push([
			{ text: 'Busiest month', pad: 16, color: GH.muted },
			{ text: `${year.busiestMonth.month} (${year.busiestMonth.count})`, color: GH.green, bold: true }
		]);
	}
	if (year.latest) {
		const meta = typeMeta(String(year.latest.type));
		rows.push([
			{ text: 'Latest', pad: 16, color: GH.muted },
			{ text: `${dayOf(year.latest)}  `, color: GH.green },
			{ text: `${unicode ? meta.icon : `[${meta.ascii}]`} `, color: meta.color },
			{ text: year.latest.title, color: GH.bright, bold: true }
		]);
	}
	if (year.busiestMonth || year.latest) rows.push([]);

	if (year.byType.length > 0) {
		rows.push([{ text: `By type in ${year.year}`, color: GH.blue, bold: true }]);
		const peak = Math.max(...year.byType.map(t => t.count));
		for (const { type, count } of year.byType) {
			const meta = typeMeta(type);
			rows.push([
				{ text: `  ${unicode ? meta.icon : `[${meta.ascii}]`} `, color: meta.color },
				label(type),
				{ count, pad: 4, color: GH.bright, bold: true },
				{ bar: { value: count, max: peak, width: barWidth }, color: meta.color }
			]);
		}
		rows.push([]);
	}

	if (stats.byYear.length > 0) {
		rows.push([{ text: 'By year', color: GH.blue, bold: true }]);
		const peak = Math.max(...stats.byYear.map(y => y.count));
		for (const { year: y, count } of stats.byYear.slice(0, 6)) {
			rows.push([
				{ text: '  ', pad: 2 },
				label(String(y), unicode ? 25 : 28),
				{ count, pad: 4, color: GH.bright, bold: true },
				{ bar: { value: count, max: peak, width: barWidth }, color: y === year.year ? GH.gold : GH.purple }
			]);
		}
		rows.push([]);
	}

	rows.push([
		{ text: `Per month in ${year.year}  `, color: GH.blue, bold: true },
		{ spark: year.byMonth, color: GH.green },
		{ text: `  ${MONTHS[0]}${unicode ? '–' : '-'}${MONTHS[11]}`, color: GH.muted }
	]);

	return rows;
};

const segmentText = (segment: Segment, progress: number, unicode: boolean): string => {
	let value = segment.text ?? '';
	if (segment.count !== undefined) value = String(Math.round(segment.count * progress));
	if (segment.bar) value = barText(segment.bar, progress, unicode);
	if (segment.spark) {
		const spark = sparkline(segment.spark, unicode);
		value = spark.slice(0, Math.ceil(spark.length * progress));
	}
	if (segment.pad) value = value + ' '.repeat(Math.max(0, segment.pad - widthOf(value)));
	return value;
};

/** The plain panel: what `gsc stats` prints without the rich UI. */
export const statsLines = (stats: Stats, unicode: boolean): string[] => {
	const g = glyph(unicode);
	return [
		`${chalk.hex(GH.gold)(g.star)} ${chalk.bold(`GitHub Stars ${g.dot} Year in review ${stats.year.year}`)}`,
		'',
		...statsRows(stats, unicode).map(row => {
			const line = row
				.map(segment => {
					const value = segmentText(segment, 1, unicode);
					const styled = segment.color ? chalk.hex(segment.color)(value) : value;
					return segment.bold ? chalk.bold(styled) : styled;
				})
				.join('');
			return line ? `  ${line}` : '';
		})
	];
};

/** Rows the rich panel needs, border included. */
export const statsHeight = (stats: Stats, unicode: boolean) => statsRows(stats, unicode).length + 4;

/** The panel shows the small logo in its top-right corner when it is this wide. */
export const STATS_LOGO_WIDTH = 80;

/** Draw the panel with the reveal at `progress` (0..1). */
export const drawStats = (frame: Frame, stats: Stats, time: number, unicode: boolean, depth: StarDepth = 'plain') => {
	const g = glyph(unicode);
	const progress = easeOut(Math.min(1, time / STATS_MS));
	const logo =
		unicode &&
		depth !== 'plain' &&
		frame.rect.columns >= STATS_LOGO_WIDTH &&
		frame.rect.rows >= STAR_SMALL.rows + 2;
	const width = Math.min(frame.rect.columns, logo ? STATS_LOGO_WIDTH : 72);
	const title = `${g.star} GitHub Stars ${g.dot} ${stats.year.year} in review`;
	const inner = drawBox(
		frame.cells,
		{ x: 0, y: 0, columns: width, rows: frame.rect.rows },
		{
			border: unicode ? 'rounded' : 'ascii',
			title,
			style: frame.styles.style({ fg: GH.border }),
			titleStyle: frame.styles.style({ fg: GH.gold, bold: true })
		}
	);
	// The star in the title twinkles while the panel fills in.
	if (time < STATS_MS) {
		const twinkle = g.sparkles[Math.floor(time / 90) % g.sparkles.length];
		text(frame, 2, 0, twinkle, { fg: GH.gold, bold: true });
	}

	// The logo sits in the top-right corner; rows beside it stop short of it.
	const logoX = inner.x + inner.columns - STAR_SMALL.columns - 1;
	if (logo)
		drawStar(
			frame,
			logoX,
			inner.y,
			STAR_SMALL,
			time >= STATS_MS ? STAR_DONE : starLook(time, 0, STATS_MS * 0.8),
			depth
		);
	// Bars shrink to the panel rather than being cut. Two columns of padding each side.
	const barWidth = Math.max(3, Math.min(BAR_WIDTH, inner.columns - 4 - barOffset(unicode)));
	const rows = statsRows(stats, unicode, barWidth);
	// Rows arrive one after another; every row is complete when the reveal ends.
	const stagger = Math.min(0.5 / Math.max(1, rows.length), 0.04);
	const spread = stagger * rows.length;
	rows.forEach((row, i) => {
		const rowProgress = Math.max(0, Math.min(1, (progress - i * stagger) / (1 - spread)));
		if (rowProgress <= 0) return;
		let x = inner.x + 2;
		const y = inner.y + 1 + i;
		// One column of padding before the border, and a gap before the logo beside the top rows.
		const end = logo && y < inner.y + STAR_SMALL.rows ? logoX - 1 : inner.x + inner.columns - 1;
		for (const segment of row) {
			const value = truncate(segmentText(segment, rowProgress, unicode), Math.max(0, end - x));
			x = text(frame, x, y, value, { fg: segment.color, bold: segment.bold });
		}
	});
};

export const statsScene = (stats: Stats, unicode: boolean, depth: StarDepth = 'plain'): Scene => ({
	rows: statsHeight(stats, unicode),
	duration: STATS_MS,
	draw: (frame, time) => drawStats(frame, stats, time, unicode, depth)
});
