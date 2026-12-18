/**
 * When the rich terminal UI (animations, the list browser, progress views) may run.
 *
 * Every rich screen goes through `canAnimate`. When it says no, commands print exactly
 * what they printed before, so scripts, pipes and CI keep working byte for byte.
 */

type Env = Record<string, string | undefined>;

interface Stream {
	isTTY?: boolean;
	columns?: number;
}

export interface MotionContext {
	/** False with -x/--no-interactive. */
	interactive?: boolean;
	/** True with --json. */
	json?: boolean;
	/** False with --no-animation. */
	animation?: boolean;
	env?: Env;
	stdout?: Stream;
	stdin?: Stream;
}

/** An env flag that is set to something other than "", "0" or "false". */
export const isEnvOn = (value: string | undefined): boolean =>
	value !== undefined && value !== '' && value !== '0' && value.toLowerCase() !== 'false';

/** Why the rich UI is off, or null when it may run. Handy for tests and debugging. */
export const motionBlocker = (context: MotionContext = {}): string | null => {
	const env = context.env ?? process.env;
	const stdout = context.stdout ?? process.stdout;
	const stdin = context.stdin ?? process.stdin;

	if (context.interactive === false) return 'non-interactive';
	if (context.json) return 'json';
	if (context.animation === false) return '--no-animation';
	if (isEnvOn(env.GSC_NO_ANIMATION)) return 'GSC_NO_ANIMATION';
	if (isEnvOn(env.CI)) return 'CI';
	// https://no-color.org: any non-empty value turns colour off.
	if (env.NO_COLOR !== undefined && env.NO_COLOR !== '') return 'NO_COLOR';
	if ((env.TERM ?? '').toLowerCase() === 'dumb') return 'TERM=dumb';
	if (stdout.isTTY !== true) return 'stdout is not a TTY';
	if (stdin.isTTY !== true) return 'stdin is not a TTY';
	return null;
};

/** Whether the rich, animated UI may run. */
export const canAnimate = (context: MotionContext = {}): boolean => motionBlocker(context) === null;

/** Whether the terminal can be trusted with Unicode stars and box drawing. */
export const supportsUnicode = (env: Env = process.env, platform: string = process.platform): boolean => {
	if (isEnvOn(env.GSC_ASCII)) return false;
	if (platform !== 'win32') return (env.TERM ?? '') !== 'linux';
	return Boolean(
		env.WT_SESSION ||
			env.TERMINUS_SUBLIME ||
			env.ConEmuTask === '{cmd::Cmder}' ||
			env.TERM_PROGRAM === 'Terminus-Sublime' ||
			env.TERM_PROGRAM === 'vscode' ||
			env.TERM === 'xterm-256color' ||
			env.TERM === 'alacritty' ||
			env.TERMINAL_EMULATOR === 'JetBrains-JediTerm'
	);
};

/** Terminals narrower than this get compact layouts. */
export const NARROW_COLUMNS = 60;

export const isNarrow = (columns: number | undefined): boolean => (columns ?? 80) < NARROW_COLUMNS;
