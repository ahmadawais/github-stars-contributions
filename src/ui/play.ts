import { type Frame, matchesShortcut, runApp } from 'tui';
import { theme } from './palette.js';
import { terminalInput } from './stdin.js';

export interface Scene {
	/** Rows drawn inline below the cursor. */
	rows: number;
	/** Milliseconds the scene runs before it settles on its last frame. */
	duration: number;
	/** Draw the scene at `time` ms (0..duration). At `duration` it draws the frame that stays on screen. */
	draw: (frame: Frame, time: number) => void;
	/** Ctrl+C exits the process with 130 (the terminal is restored first). Otherwise it just skips. */
	interruptExits?: boolean;
}

/**
 * Play a short inline animation on stdout. Any key skips to the last frame. The promise always
 * resolves (an animation must never break the command), and tui restores the cursor and the
 * terminal on stop, Ctrl+C, a crash, or a signal.
 */
export const play = (scene: Scene): Promise<void> =>
	new Promise(resolve => {
		let finished = false;
		let timer: ReturnType<typeof setTimeout> | undefined;
		let app: ReturnType<typeof runApp> | undefined;

		const finish = () => {
			if (finished) return;
			finished = true;
			if (timer) clearTimeout(timer);
			try {
				app?.redraw();
				app?.stop();
			} catch {
				// Never let a drawing problem stop the real work.
			}
			resolve();
		};

		try {
			app = runApp({
				rows: scene.rows,
				fps: 30,
				theme,
				output: process.stdout,
				input: terminalInput(),
				view: frame => scene.draw(frame, finished ? scene.duration : Math.min(frame.time, scene.duration)),
				keys: key => {
					if (scene.interruptExits && matchesShortcut(key, 'ctrl+c')) {
						finished = true;
						if (timer) clearTimeout(timer);
						app?.exit(130);
						return true;
					}
					finish();
					return true;
				}
			});
			timer = setTimeout(finish, scene.duration);
		} catch {
			finish();
		}
	});
