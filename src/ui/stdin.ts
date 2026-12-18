import type { TerminalInput } from 'tui';

/**
 * process.stdin, handed to tui as an explicit input.
 *
 * tui only removes its `data` listener on stop for an input it was given; with its default
 * (process.stdin) every app leaves one behind, and a long flow of prompts trips Node's
 * MaxListenersExceededWarning. Undefined when stdin is not a terminal, so tui's prompts keep
 * reading piped answers line by line.
 */
export const terminalInput = (): TerminalInput | undefined => {
	const stdin = process.stdin;
	if (stdin.isTTY !== true) return undefined;
	return {
		isTTY: true,
		setRawMode: (mode: boolean) => stdin.setRawMode(mode),
		on: (event, listener) => stdin.on(event, listener),
		off: (event, listener) => stdin.off(event, listener),
		resume: () => stdin.resume(),
		pause: () => stdin.pause()
	};
};
