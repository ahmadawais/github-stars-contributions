import { describe, it, expect } from 'vitest';
import { canAnimate, isEnvOn, isNarrow, motionBlocker, supportsUnicode } from '../../ui/motion.js';

const tty = { isTTY: true };
const pipe = { isTTY: false };

/** A run that may animate: interactive, both ends a terminal, a clean env. */
const base = { interactive: true, stdout: tty, stdin: tty, env: { TERM: 'xterm-256color' } };

describe('animation gating', () => {
	it('animates only in an interactive terminal run', () => {
		expect(canAnimate(base)).toBe(true);
	});

	it.each([
		['stdout piped', { stdout: pipe }, 'stdout is not a TTY'],
		['stdout without isTTY', { stdout: {} }, 'stdout is not a TTY'],
		['stdin piped', { stdin: pipe }, 'stdin is not a TTY'],
		['-x / --no-interactive', { interactive: false }, 'non-interactive'],
		['--json', { json: true }, 'json'],
		['--no-animation', { animation: false }, '--no-animation']
	])('never animates with %s', (_, override, reason) => {
		expect(canAnimate({ ...base, ...override })).toBe(false);
		expect(motionBlocker({ ...base, ...override })).toBe(reason);
	});

	it.each([
		['CI=1', { CI: '1' }, 'CI'],
		['CI=true', { CI: 'true' }, 'CI'],
		['GSC_NO_ANIMATION=1', { GSC_NO_ANIMATION: '1' }, 'GSC_NO_ANIMATION'],
		['GSC_NO_ANIMATION=true', { GSC_NO_ANIMATION: 'true' }, 'GSC_NO_ANIMATION'],
		['NO_COLOR=1', { NO_COLOR: '1' }, 'NO_COLOR'],
		['TERM=dumb', { TERM: 'dumb' }, 'TERM=dumb'],
		['TERM=DUMB', { TERM: 'DUMB' }, 'TERM=dumb']
	])('never animates with %s', (_, env, reason) => {
		expect(canAnimate({ ...base, env: { ...base.env, ...env } })).toBe(false);
		expect(motionBlocker({ ...base, env: { ...base.env, ...env } })).toBe(reason);
	});

	it.each([
		['CI=false', { CI: 'false' }],
		['CI=0', { CI: '0' }],
		['CI empty', { CI: '' }],
		['GSC_NO_ANIMATION=0', { GSC_NO_ANIMATION: '0' }],
		['NO_COLOR empty (per no-color.org)', { NO_COLOR: '' }]
	])('still animates with %s', (_, env) => {
		expect(canAnimate({ ...base, env: { ...base.env, ...env } })).toBe(true);
	});

	it('animation: true (the default from commander) does not force animation in a pipe', () => {
		expect(canAnimate({ ...base, animation: true, stdout: pipe })).toBe(false);
	});

	it('reads process streams and env by default (a test runner is not a TTY)', () => {
		expect(canAnimate({ interactive: true })).toBe(false);
	});

	it('isEnvOn treats "", "0" and "false" as off', () => {
		expect([undefined, '', '0', 'false', 'FALSE'].map(isEnvOn)).toEqual([false, false, false, false, false]);
		expect(['1', 'true', 'yes'].map(isEnvOn)).toEqual([true, true, true]);
	});
});

describe('terminal capabilities', () => {
	it('detects Unicode like clack did', () => {
		expect(supportsUnicode({ TERM: 'xterm-256color' }, 'darwin')).toBe(true);
		expect(supportsUnicode({ TERM: 'linux' }, 'linux')).toBe(false);
		expect(supportsUnicode({}, 'win32')).toBe(false);
		expect(supportsUnicode({ WT_SESSION: '1' }, 'win32')).toBe(true);
		expect(supportsUnicode({ TERM: 'xterm-256color', GSC_ASCII: '1' }, 'darwin')).toBe(false);
	});

	it('treats terminals under 60 columns as narrow', () => {
		expect(isNarrow(59)).toBe(true);
		expect(isNarrow(60)).toBe(false);
		expect(isNarrow(undefined)).toBe(false);
	});
});
