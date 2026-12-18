/**
 * The CLI's prompts and status lines, built on tui (https://github.com/vercel-labs/tui).
 *
 * - In a terminal, prompts are small inline tui apps drawn below the cursor.
 * - When stdin is not a terminal, tui's prompts read one answer per line, so a pipe works.
 * - Every prompt resolves with its answer, or null when canceled with Ctrl+C or Escape.
 */
import chalk from 'chalk';
import {
	type AppOptions,
	type Frame,
	Input,
	matchesShortcut,
	runApp,
	text as draw,
	type TerminalOutput,
	truncate,
	widthOf,
	wrap
} from 'tui';
import * as prompt from 'tui/prompt';
import { glyph, theme } from './palette.js';
import { supportsUnicode } from './motion.js';
import { terminalInput } from './stdin.js';

export type Validate = (value: string) => string | undefined | void;

type Status = 'asking' | 'done' | 'canceled';

const unicode = () => supportsUnicode();

/** Ctrl+C and Escape cancel a prompt. */
const cancels = (key: { name: string; ctrl: boolean; text: string }) =>
	matchesShortcut(key as never, 'ctrl+c') || key.name === 'escape';

/** A prompt's first line, its mark and question, as tui's own prompts draw it. Returns the answer column. */
const heading = (frame: Frame, status: Status, message: string): number => {
	const g = glyph(unicode());
	const mark = status === 'asking' ? '?' : status === 'done' ? g.check : g.cross;
	const style =
		status === 'asking' ? frame.theme.primary : status === 'done' ? frame.theme.success : frame.theme.destructive;
	const x = draw(frame, 0, 0, mark, style);
	return draw(frame, x + 1, 0, message, { bold: true }) + 1;
};

export interface TextOptions {
	message: string;
	placeholder?: string;
	/** Text the field starts with, editable (like a prefilled form field). */
	initialValue?: string;
	validate?: Validate;
}

/** The inline app behind `text` in a terminal. Exported for tests. */
export const textApp = (options: TextOptions, done: (value: string | null) => void): AppOptions => {
	let status: Status = 'asking';
	let value = options.initialValue ?? '';
	let problem = '';

	return {
		rows: 2,
		theme,
		view: frame => {
			const x = heading(frame, status, options.message);
			if (status !== 'asking') {
				if (status === 'done') draw(frame, x, 0, value, frame.theme.muted);
				return;
			}
			Input.Root(
				frame,
				{
					id: 'answer',
					label: options.message,
					value,
					placeholder: options.placeholder ?? '',
					onValueChange: next => {
						value = next;
						problem = '';
					},
					onSubmit: next => {
						problem = options.validate?.(next) || '';
						if (problem) {
							frame.redraw();
							return;
						}
						status = 'done';
						value = next;
						done(next);
					}
				},
				root => Input.Field(root, { x, y: 0, columns: Math.max(1, frame.rect.columns - x), rows: 1 })
			);
			if (problem) draw(frame, 2, 1, problem, frame.theme.destructive);
		},
		keys: key => {
			if (!cancels(key)) return false;
			status = 'canceled';
			done(null);
			return true;
		}
	};
};

/** The inline app behind `password`: like `textApp`, but every character shows as a dot. */
export const passwordApp = (
	options: { message: string; validate?: Validate },
	done: (value: string | null) => void
): AppOptions => {
	let status: Status = 'asking';
	let value = '';
	let problem = '';
	const mask = unicode() ? '•' : '*';

	return {
		rows: 2,
		theme,
		view: frame => {
			const x = heading(frame, status, options.message);
			const shown = mask.repeat(Math.min(value.length, Math.max(0, frame.rect.columns - x - 1)));
			if (status !== 'asking') {
				if (status === 'done') draw(frame, x, 0, shown, frame.theme.muted);
				return;
			}
			const end = draw(frame, x, 0, shown);
			frame.cursor = { x: Math.min(end, frame.rect.columns - 1), y: 0 };
			if (problem) draw(frame, 2, 1, problem, frame.theme.destructive);
		},
		keys: key => {
			if (cancels(key)) {
				status = 'canceled';
				value = '';
				done(null);
				return true;
			}
			if (key.name === 'enter') {
				problem = options.validate?.(value) || '';
				if (!problem) {
					status = 'done';
					done(value);
				}
				return true;
			}
			if (key.name === 'backspace') {
				value = value.slice(0, -1);
				problem = '';
				return true;
			}
			if (matchesShortcut(key, 'ctrl+u')) {
				value = '';
				return true;
			}
			if ((key.name === 'char' && !key.ctrl && !key.alt) || key.name === 'paste') {
				value += key.text.replace(/[\r\n]/g, '');
				problem = '';
				return true;
			}
			return false;
		}
	};
};

/** Run an inline prompt app until it answers. Its last frame (the answer) stays on screen. */
const ask = <T>(build: (done: (value: T | null) => void) => AppOptions, output?: TerminalOutput): Promise<T | null> =>
	new Promise(resolve => {
		const app = runApp({
			...build(value => {
				app.stop();
				resolve(value);
			}),
			output,
			input: terminalInput()
		});
	});

const isTerminal = () => process.stdin.isTTY === true;

const toNull = (validate?: Validate) => (validate ? (value: string) => validate(value) || null : undefined);

/** Ask for a line of text. */
export const text = async (options: TextOptions): Promise<string | null> => {
	if (!isTerminal()) {
		return prompt.text({
			message: options.message,
			placeholder: options.placeholder,
			defaultValue: options.initialValue,
			validate: toNull(options.validate),
			theme
		});
	}
	return ask<string>(done => textApp(options, done));
};

export interface SelectItem<T extends string> {
	value: T;
	label: string;
	hint?: string;
}

/** Ask for one of a list. Arrows and typeahead move, Enter picks. */
export const select = async <T extends string>(options: {
	message: string;
	items: SelectItem<T>[];
	initialValue?: T;
}): Promise<T | null> => {
	const answer = await prompt.select({
		message: options.message,
		items: options.items.map(item => ({
			value: item.value,
			label: item.hint ? `${item.label} (${item.hint})` : item.label
		})),
		defaultValue: options.initialValue,
		visible: Math.min(options.items.length, 9),
		theme,
		input: terminalInput()
	});
	return answer as T | null;
};

/** Ask a yes/no question. */
export const confirm = (options: { message: string; initialValue?: boolean; output?: TerminalOutput }) =>
	prompt.confirm({
		message: options.message,
		defaultValue: options.initialValue ?? true,
		theme,
		output: options.output,
		input: terminalInput()
	});

/**
 * Ask for a secret. Never echoes it: dots in a terminal, nothing at all from a pipe.
 * Draws on stderr so stdout stays clean for data.
 */
export const password = async (options: { message: string; validate?: Validate }): Promise<string | null> => {
	if (!isTerminal()) {
		process.stderr.write(`? ${options.message}\n`);
		// tui reads the line; a sink output keeps it from echoing the answer.
		const sink: TerminalOutput = { isTTY: false, write: () => true };
		return prompt.text({
			message: options.message,
			output: sink,
			validate: value => {
				const problem = options.validate?.(value) || null;
				if (problem) process.stderr.write(`${problem}\n`);
				return problem;
			}
		});
	}
	return ask<string>(done => passwordApp(options, done), process.stderr);
};

// Status lines, on stdout where they have always been.
//
// Without the rich UI they keep the exact shape the CLI printed with @clack/prompts before,
// so plain runs (pipes, --no-animation, CI) print the same bytes. The rich UI uses stars.

let rich = false;

/** Use the starry style for status lines (only when `canAnimate` says yes). */
export const setRichStyle = (value: boolean) => {
	rich = value;
};

const write = (value: string) => process.stdout.write(value);
const S = () => {
	const u = unicode();
	return {
		bar: u ? '│' : '|',
		start: u ? '┌' : 'T',
		end: u ? '└' : '—',
		info: u ? '●' : '•',
		warn: u ? '▲' : '!',
		step: u ? '◇' : 'o',
		h: u ? '─' : '-',
		tr: u ? '╮' : '+',
		bl: u ? '├' : '+',
		br: u ? '╯' : '+'
	};
};

const message = (text: string, symbol: string) => {
	const [first, ...rest] = text.split('\n');
	const bar = chalk.gray(S().bar);
	write([bar, `${symbol}  ${first}`, ...rest.map(line => `${bar}  ${line}`)].join('\n') + '\n');
};

export const intro = (title: string) => {
	if (rich) {
		const g = glyph(unicode());
		write(`\n${chalk.hex('#e3b341')(g.star)} ${chalk.hex('#36BB09').bold(title)}\n\n`);
		return;
	}
	write(`${chalk.gray(S().start)}  ${chalk.hex('#36BB09')(title)}\n`);
};

export const outro = (text: string) => {
	if (rich) {
		write(`\n${text}\n\n`);
		return;
	}
	write(`${chalk.gray(S().bar)}\n${chalk.gray(S().end)}  ${text}\n\n`);
};

export const info = (text: string) => {
	if (rich) {
		write(`${chalk.hex('#58a6ff')(unicode() ? 'ℹ' : 'i')} ${text}\n`);
		return;
	}
	message(text, chalk.blue(S().info));
};

export const warn = (text: string) => {
	if (rich) {
		write(`${chalk.hex('#e3b341')(S().warn)} ${text}\n`);
		return;
	}
	message(text, chalk.yellow(S().warn));
};

export const cancel = (text: string) => {
	if (rich) {
		write(`${chalk.red(glyph(unicode()).cross)} ${text}\n`);
		return;
	}
	write(`${chalk.gray(S().end)}  ${chalk.red(text)}\n\n`);
};

/** A boxed note, e.g. a preview of text a prompt is about to prefill. */
export const note = (body: string, title: string) => {
	const s = S();
	const strip = (value: string) => value.replace(/\x1b\[[0-9;]*m/g, '');
	// In a terminal, wrap to its width (the box adds 6 columns) and measure by display width.
	// Piped output has no width and keeps the exact bytes clack printed.
	const columns = process.stdout.columns;
	const room = columns ? Math.max(10, columns - 6) : 0;
	const measure = (value: string) => (room ? widthOf(strip(value)) : strip(value).length);
	let lines = `\n${body}\n`.split('\n');
	if (room) {
		lines = lines.flatMap(line => (measure(line) > room ? wrap(strip(line), room) : [line]));
		if (measure(title) > room) title = truncate(strip(title), room);
	}
	const titleLength = measure(title);
	const length = Math.max(...lines.map(line => measure(line)), titleLength) + 2;
	const rows = lines
		.map(
			line => `${chalk.gray(s.bar)}  ${chalk.dim(line)}${' '.repeat(length - measure(line))}${chalk.gray(s.bar)}`
		)
		.join('\n');
	write(
		`${chalk.gray(s.bar)}\n${chalk.green(s.step)}  ${title} ${chalk.gray(s.h.repeat(Math.max(length - titleLength - 1, 1)) + s.tr)}\n${rows}\n${chalk.gray(s.bl + s.h.repeat(length + 2) + s.br)}\n`
	);
};

export interface Spinner {
	update(message: string): void;
	succeed(message: string): void;
	fail(message: string): void;
	stop(): void;
}

/**
 * Work in progress on stderr. With `animate`, a twinkling star spins; otherwise only plain
 * lines are written, the same ones ora wrote: `- message` when stderr is not a terminal,
 * then `✔ done` or `✖ failed`.
 */
export const spinner = (message: string, { animate = false }: { animate?: boolean } = {}): Spinner => {
	const stream = process.stderr;
	const g = glyph(unicode());
	let label = message;
	let ended = false;

	if (!animate) {
		if (stream.isTTY !== true) stream.write(`- ${label}\n`);
		const end = (mark: string, ending: string) => {
			if (ended) return;
			ended = true;
			stream.write(`${mark} ${ending}\n`);
		};
		return {
			update: next => {
				label = next;
			},
			// Coloured whenever chalk has colour (e.g. FORCE_COLOR in a pipe), as ora's symbols were.
			succeed: ending => end(chalk.green(g.check), ending),
			fail: ending => end(chalk.red(g.cross), ending),
			stop: () => {
				ended = true;
			}
		};
	}

	let result: { ok: boolean; message: string } | null = null;
	const app = runApp({
		rows: 1,
		fps: 12,
		theme,
		output: stream,
		input: terminalInput(),
		view: frame => {
			if (result) {
				if (result.message) {
					const x = draw(
						frame,
						0,
						0,
						result.ok ? g.check : g.cross,
						result.ok ? frame.theme.success : frame.theme.destructive
					);
					draw(frame, x + 1, 0, result.message);
				}
				return;
			}
			const step = Math.floor(frame.time / 110) % g.spinner.length;
			const x = draw(frame, 0, 0, g.spinner[step], { fg: '#e3b341', bold: true });
			draw(frame, x + 1, 0, label);
		},
		keys: key => {
			if (matchesShortcut(key, 'ctrl+c')) app.exit(130);
			return true;
		}
	});
	const end = (ok: boolean, ending: string) => {
		if (ended) return;
		ended = true;
		result = { ok, message: ending };
		app.redraw();
		app.stop();
	};
	return {
		update: next => {
			label = next;
			app.redraw();
		},
		succeed: ending => end(true, ending),
		fail: ending => end(false, ending),
		stop: () => end(true, '')
	};
};
