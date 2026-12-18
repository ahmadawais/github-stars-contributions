/**
 * `gsc batch` in a terminal: per-item rows whose star spinner turns into ✔ or ✖, an overall
 * progress bar and an ETA, drawn inline with tui while the requests run.
 */
import { drawMeter, type Frame, matchesShortcut, runApp, text, truncate, widthOf } from 'tui';
import type { BatchItem, BatchProgress, BatchResult } from '../commands/batch.js';
import { GH, glyph, theme } from './palette.js';
import { terminalInput } from './stdin.js';

export type RowStatus = 'queued' | 'sending' | BatchResult['status'];

export interface ProgressRow {
	index: number;
	title: string;
	target: string;
	status: RowStatus;
	id?: string;
	error?: string;
}

/** Item rows shown at once. */
export const WINDOW = 8;

const finished = (status: RowStatus) => status !== 'queued' && status !== 'sending';

/** The progress state, kept apart from drawing so tests can feed it events. */
export const createProgress = (items: BatchItem[], clock: () => number = Date.now) => {
	const rows: ProgressRow[] = items.map(item => ({
		index: item.index,
		title: item.payload.title,
		target: item.clientId ? `PUT /${item.clientId}` : 'POST',
		status: 'queued'
	}));
	const byIndex = new Map(rows.map(row => [row.index, row]));
	let startedAt: number | null = null;
	let endedAt: number | null = null;
	let stopped = false;

	return {
		rows,
		apply(event: BatchProgress) {
			if (startedAt === null) startedAt = clock();
			if (event.kind === 'sending') {
				for (const index of event.indices) {
					const row = byIndex.get(index);
					if (row) row.status = 'sending';
				}
				return;
			}
			const row = byIndex.get(event.result.index);
			if (!row) return;
			row.status = event.result.status;
			row.id = event.result.id;
			row.error = event.result.error;
		},
		finish() {
			endedAt = clock();
		},
		/** The run stopped early (for example on a 401). */
		stop() {
			stopped = true;
			endedAt = clock();
		},
		get stopped() {
			return stopped;
		},
		done: () => rows.filter(row => finished(row.status)).length,
		failed: () => rows.filter(row => row.status === 'failed').length,
		/** Milliseconds since the first request, frozen once finished. */
		elapsed: () => (startedAt === null ? 0 : (endedAt ?? clock()) - startedAt),
		/** Estimated milliseconds left, or null before anything has finished. */
		eta() {
			const done = this.done();
			if (done === 0 || endedAt !== null) return null;
			return (this.elapsed() / done) * (rows.length - done);
		},
		get ended() {
			return endedAt !== null;
		},
		/** The rows in view: all of them when they fit, else a window that follows the work. */
		window(size = WINDOW): ProgressRow[] {
			if (rows.length <= size) return rows;
			const active = rows.findIndex(row => !finished(row.status));
			const anchor = active === -1 ? rows.length - size : active - 2;
			const start = Math.max(0, Math.min(rows.length - size, anchor));
			return rows.slice(start, start + size);
		}
	};
};

export type Progress = ReturnType<typeof createProgress>;

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

/** Draw the progress view: a header with the bar, then the item rows. */
export const drawProgress = (frame: Frame, progress: Progress, unicode: boolean) => {
	const g = glyph(unicode);
	const { columns } = frame.rect;
	const total = progress.rows.length;
	const done = progress.done();
	const failed = progress.failed();
	const spin = g.spinner[Math.floor(frame.time / 110) % g.spinner.length];

	// Header: mark, message, bar, numbers.
	let x: number;
	if (!progress.ended) {
		x = text(frame, 0, 0, spin, { fg: GH.gold, bold: true });
		x = text(frame, x + 1, 0, `Saving ${total} contribution${total === 1 ? '' : 's'}`, { bold: true });
	} else if (progress.stopped) {
		x = text(frame, 0, 0, g.cross, theme.destructive);
		x = text(frame, x + 1, 0, 'Stopped', { bold: true });
	} else {
		const ok = failed === 0;
		x = text(frame, 0, 0, ok ? g.check : g.cross, ok ? theme.success : theme.destructive);
		x = text(frame, x + 1, 0, `Saved ${done - failed} of ${total} in ${seconds(progress.elapsed())}`, {
			bold: true
		});
	}
	const share = total === 0 ? 1 : done / total;
	const barWidth = Math.max(0, Math.min(24, columns - x - 26));
	if (barWidth >= 6) {
		drawMeter(frame, { x: x + 2, y: 0, columns: barWidth, rows: 1 }, share, {
			style: { fg: failed > 0 ? GH.red : GH.green },
			track: { fg: GH.border }
		});
		x += barWidth + 2;
	}
	const eta = progress.eta();
	const numbers = `${Math.floor(share * 100)}% ${done}/${total}${eta !== null ? ` ${g.dot} ETA ${Math.ceil(eta / 1000)}s` : ''}`;
	text(frame, x + 1, 0, truncate(numbers, Math.max(0, columns - x - 1)), { fg: GH.muted });

	// Item rows.
	progress.window().forEach((row, i) => {
		const y = 1 + i;
		const mark =
			row.status === 'queued'
				? { char: g.dot, style: { fg: GH.muted } }
				: row.status === 'sending'
					? { char: spin, style: { fg: GH.gold, bold: true } }
					: row.status === 'failed'
						? { char: g.cross, style: { fg: GH.red, bold: true } }
						: { char: g.check, style: { fg: GH.green, bold: true } };
		let rx = text(frame, 2, y, mark.char, mark.style);
		rx = text(frame, rx + 1, y, `#${String(row.index).padEnd(3)}`, { fg: GH.muted });
		// The target column narrows with the terminal; under 60 columns only the method is left.
		const targetWidth = columns >= 80 ? 22 : columns >= 60 ? 14 : 4;
		const target = truncate(columns >= 60 ? row.target : row.target.split(' ')[0], targetWidth);
		rx = text(frame, rx + 1, y, target + ' '.repeat(Math.max(0, targetWidth - widthOf(target))), {
			fg: GH.muted
		});
		const detail = row.error ? ` ${row.error}` : row.id ? ` (${row.id})` : '';
		const room = Math.max(0, columns - rx - 1);
		const titleRoom = Math.max(4, room - Math.min(widthOf(detail), Math.floor(room / 2)));
		rx = text(frame, rx + 1, y, truncate(row.title, titleRoom), {
			fg: row.status === 'queued' ? GH.muted : GH.bright
		});
		if (detail)
			text(frame, rx, y, truncate(detail, Math.max(0, columns - rx)), { fg: row.error ? GH.red : GH.muted });
	});
};

/**
 * Run the batch with the progress view drawn below the cursor. The view's last frame stays on
 * screen. Returns what `run` returns, and rethrows what it throws after the terminal is restored.
 */
export const withBatchProgress = async (
	items: BatchItem[],
	unicode: boolean,
	run: (onProgress: (event: BatchProgress) => void) => Promise<BatchResult[]>
): Promise<{ results: BatchResult[]; progress: Progress }> => {
	const progress = createProgress(items);
	let app: ReturnType<typeof runApp> | null = null;
	try {
		app = runApp({
			rows: 1 + Math.min(items.length, WINDOW),
			fps: 12,
			theme,
			output: process.stdout,
			input: terminalInput(),
			view: frame => drawProgress(frame, progress, unicode),
			keys: key => {
				if (matchesShortcut(key, 'ctrl+c')) app?.exit(130);
				return true;
			}
		});
	} catch {
		app = null;
	}

	const settle = () => {
		try {
			app?.redraw();
			app?.stop();
		} catch {
			// The work matters more than the view.
		}
	};

	try {
		const results = await run(event => {
			progress.apply(event);
			app?.redraw();
		});
		progress.finish();
		settle();
		return { results, progress };
	} catch (error) {
		progress.stop();
		settle();
		throw error;
	}
};
