import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { AppOptions, Key } from 'tui';

// A fake runApp: records the options and exposes stop/exit, the way tui gives the terminal back.
const apps: {
	options: AppOptions;
	stop: ReturnType<typeof vi.fn>;
	exit: ReturnType<typeof vi.fn>;
	redraw: ReturnType<typeof vi.fn>;
}[] = [];
let failToStart = false;

vi.mock('tui', async importOriginal => {
	const actual = await importOriginal<typeof import('tui')>();
	return {
		...actual,
		runApp: vi.fn((options: AppOptions) => {
			if (failToStart) throw new Error('no terminal');
			const app = { options, stop: vi.fn(), exit: vi.fn(), redraw: vi.fn() };
			apps.push(app);
			return app;
		})
	};
});

const { play } = await import('../../ui/play.js');

const key = (name: string, extra: Partial<Key> = {}) =>
	({ name, text: '', base: '', ctrl: false, alt: false, shift: false, alone: true, event: 'press', ...extra }) as Key;

describe('play', () => {
	beforeEach(() => {
		apps.length = 0;
		failToStart = false;
		vi.useFakeTimers();
	});
	afterEach(() => {
		vi.useRealTimers();
	});

	it('runs inline and stops on its own after the duration', async () => {
		const draw = vi.fn();
		const done = play({ rows: 3, duration: 800, draw });
		expect(apps[0].options.rows).toBe(3);
		expect(apps[0].stop).not.toHaveBeenCalled();
		vi.advanceTimersByTime(800);
		await done;
		expect(apps[0].stop).toHaveBeenCalledTimes(1);
	});

	it('any key skips to the last frame', async () => {
		const draw = vi.fn();
		const done = play({ rows: 3, duration: 5000, draw });
		apps[0].options.keys!(key('char', { text: 'x' }), {} as never);
		await done;
		expect(apps[0].stop).toHaveBeenCalledTimes(1);
		// The frame drawn after skipping is the final one.
		apps[0].options.view({ time: 10 } as never);
		expect(draw).toHaveBeenLastCalledWith(expect.anything(), 5000);
	});

	it('Ctrl+C exits 130 through tui (which restores the terminal) when the scene allows it', () => {
		play({ rows: 3, duration: 1000, draw: vi.fn(), interruptExits: true });
		apps[0].options.keys!(key('char', { text: 'c', ctrl: true }), {} as never);
		expect(apps[0].exit).toHaveBeenCalledWith(130);
	});

	it('Ctrl+C just skips a celebration', async () => {
		const done = play({ rows: 3, duration: 1000, draw: vi.fn() });
		apps[0].options.keys!(key('char', { text: 'c', ctrl: true }), {} as never);
		await done;
		expect(apps[0].exit).not.toHaveBeenCalled();
		expect(apps[0].stop).toHaveBeenCalled();
	});

	it('never breaks the command when the terminal cannot start', async () => {
		failToStart = true;
		await expect(play({ rows: 3, duration: 1000, draw: vi.fn() })).resolves.toBeUndefined();
	});

	it('draws frames clamped to the duration', () => {
		const draw = vi.fn();
		play({ rows: 3, duration: 1000, draw });
		apps[0].options.view({ time: 400 } as never);
		apps[0].options.view({ time: 4000 } as never);
		expect(draw.mock.calls.map(call => call[1])).toEqual([400, 1000]);
	});
});
