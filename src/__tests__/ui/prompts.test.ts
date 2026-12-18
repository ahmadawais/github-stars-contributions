import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createTestApp, widthOf } from 'tui';
import * as tuiPrompt from 'tui/prompt';

// The real prompts module (setup.ts mocks it for the command tests).
vi.unmock('../../ui/prompts.js');
vi.mock('tui/prompt', () => ({ text: vi.fn(), select: vi.fn(), confirm: vi.fn() }));

const ui = await import('../../ui/prompts.js');

const strip = (value: string) => value.replace(/\x1b\[[0-9;]*m/g, '');

describe('text prompt (inline tui app)', () => {
	it('starts with the initial value, edits it, and submits on Enter', () => {
		const done = vi.fn();
		const app = createTestApp({
			columns: 60,
			rows: 2,
			...ui.textApp({ message: 'Enter title', initialValue: 'Hello' }, done)
		});
		expect(app.screen()[0]).toContain('? Enter title Hello');
		app.type(' world');
		app.press('enter');
		expect(done).toHaveBeenCalledWith('Hello world');
		expect(app.screen()[0]).toContain('✔ Enter title Hello world');
	});

	it('shows a validation problem and waits for a valid answer', () => {
		const done = vi.fn();
		const validate = (value: string) => (value.trim() ? undefined : 'Title is required');
		const app = createTestApp({ columns: 60, rows: 2, ...ui.textApp({ message: 'Enter title', validate }, done) });
		app.press('enter');
		expect(done).not.toHaveBeenCalled();
		expect(app.screen()[1]).toContain('Title is required');
		app.type('Fixed');
		expect(app.screen()[1] ?? '').not.toContain('Title is required');
		app.press('enter');
		expect(done).toHaveBeenCalledWith('Fixed');
	});

	it('resolves null on Escape and on Ctrl+C', () => {
		for (const key of ['escape', 'ctrl+c']) {
			const done = vi.fn();
			const app = createTestApp({ columns: 60, rows: 2, ...ui.textApp({ message: 'Q' }, done) });
			app.press(key);
			expect(done).toHaveBeenCalledWith(null);
			expect(app.screen()[0]).toContain('✖ Q');
		}
	});
});

describe('password prompt (inline tui app)', () => {
	it('never shows the secret, only dots', () => {
		const done = vi.fn();
		const app = createTestApp({ columns: 60, rows: 2, ...ui.passwordApp({ message: 'Token' }, done) });
		app.type('s3cret-token');
		const screen = app.screen().join('\n');
		expect(screen).not.toContain('s3cret');
		expect(screen).toContain('•'.repeat(12));
		app.press('backspace');
		app.press('enter');
		expect(done).toHaveBeenCalledWith('s3cret-toke');
		expect(app.screen().join('\n')).not.toContain('s3cret');
	});

	it('takes a paste as one value and validates it', () => {
		const done = vi.fn();
		const validate = (value: string) => (value.trim() ? undefined : 'Token is required');
		const app = createTestApp({ columns: 60, rows: 2, ...ui.passwordApp({ message: 'Token', validate }, done) });
		app.press('enter');
		expect(app.screen()[1]).toContain('Token is required');
		app.input('\x1b[200~pasted-token\n\x1b[201~');
		app.press('enter');
		expect(done).toHaveBeenCalledWith('pasted-token');
	});

	it('resolves null on Ctrl+C', () => {
		const done = vi.fn();
		const app = createTestApp({ columns: 60, rows: 2, ...ui.passwordApp({ message: 'Token' }, done) });
		app.type('abc');
		app.press('ctrl+c');
		expect(done).toHaveBeenCalledWith(null);
	});
});

describe('prompt routing', () => {
	let isTTY: boolean | undefined;
	beforeEach(() => {
		isTTY = process.stdin.isTTY;
		Object.defineProperty(process.stdin, 'isTTY', { value: false, configurable: true });
		vi.clearAllMocks();
	});
	afterEach(() => {
		Object.defineProperty(process.stdin, 'isTTY', { value: isTTY, configurable: true });
	});

	it('reads piped answers with tui, using the initial value as the default', async () => {
		vi.mocked(tuiPrompt.text).mockResolvedValue('answer');
		await expect(
			ui.text({ message: 'Enter URL', initialValue: 'https://x.com', validate: () => 'bad' })
		).resolves.toBe('answer');
		const options = vi.mocked(tuiPrompt.text).mock.calls[0][0];
		expect(options).toMatchObject({ message: 'Enter URL', defaultValue: 'https://x.com' });
		expect(options.validate!('x')).toBe('bad');
	});

	it('select maps items, hints and the initial value to tui', async () => {
		vi.mocked(tuiPrompt.select).mockResolvedValue('keep');
		const answer = await ui.select({
			message: 'Visibility',
			initialValue: 'keep',
			items: [
				{ value: 'keep', label: 'Keep current', hint: 'public if new' },
				{ value: 'private', label: 'Private' }
			]
		});
		expect(answer).toBe('keep');
		expect(vi.mocked(tuiPrompt.select).mock.calls[0][0]).toMatchObject({
			defaultValue: 'keep',
			items: [
				{ value: 'keep', label: 'Keep current (public if new)' },
				{ value: 'private', label: 'Private' }
			]
		});
	});

	it('confirm defaults to yes, like clack did', async () => {
		vi.mocked(tuiPrompt.confirm).mockResolvedValue(true);
		await ui.confirm({ message: 'Submit?' });
		expect(vi.mocked(tuiPrompt.confirm).mock.calls[0][0]).toMatchObject({ defaultValue: true });
	});

	it('a piped password is read without echoing it anywhere', async () => {
		const writes: string[] = [];
		const stderr = vi.spyOn(process.stderr, 'write').mockImplementation(chunk => {
			writes.push(String(chunk));
			return true;
		});
		vi.mocked(tuiPrompt.text).mockImplementation(async options => {
			options.output!.write('✔ Token secret-value\n');
			return 'secret-value';
		});
		await expect(ui.password({ message: 'Token' })).resolves.toBe('secret-value');
		expect(writes.join('')).toContain('? Token');
		expect(writes.join('')).not.toContain('secret-value');
		stderr.mockRestore();
	});
});

describe('status lines', () => {
	let out: string[];
	beforeEach(() => {
		out = [];
		vi.spyOn(process.stdout, 'write').mockImplementation(chunk => {
			out.push(String(chunk));
			return true;
		});
		ui.setRichStyle(false);
	});
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('keep the exact @clack/prompts shape without the rich UI', () => {
		ui.intro('LIST CONTRIBUTIONS');
		ui.info('Hello');
		ui.warn('No contributions found.');
		ui.outro('Done');
		ui.cancel('Operation cancelled.');
		expect(strip(out.join(''))).toBe(
			'┌  LIST CONTRIBUTIONS\n│\n●  Hello\n│\n▲  No contributions found.\n│\n└  Done\n\n└  Operation cancelled.\n\n'
		);
	});

	it('note draws the clack box', () => {
		ui.note('First paragraph', 'Description preview');
		expect(strip(out.join(''))).toBe(
			[
				'│',
				'◇  Description preview ─╮',
				'│                       │',
				'│  First paragraph      │',
				'│                       │',
				'├───────────────────────╯',
				''
			].join('\n')
		);
	});

	it('note keeps the exact clack bytes when stdout has no width (a pipe)', () => {
		const columns = process.stdout.columns;
		Object.defineProperty(process.stdout, 'columns', { value: undefined, configurable: true });
		try {
			const body = 'word '.repeat(40).trim();
			ui.note(body, 'Description preview');
			const lines = strip(out.join('')).split('\n');
			expect(lines[3]).toBe(`│  ${body}  │`);
		} finally {
			Object.defineProperty(process.stdout, 'columns', { value: columns, configurable: true });
		}
	});

	it('note wraps to the terminal by display width', () => {
		const columns = process.stdout.columns;
		Object.defineProperty(process.stdout, 'columns', { value: 40, configurable: true });
		try {
			ui.note(`${'word '.repeat(20)}漢字漢字漢字漢字漢字漢字漢字漢字漢字漢字`, 'Description preview');
			const lines = strip(out.join('')).trimEnd().split('\n');
			expect(lines.length).toBeGreaterThan(6);
			for (const line of lines) expect(widthOf(line), line).toBeLessThanOrEqual(40);
			// Every body row closes at the same column as the corner above it.
			const right = widthOf(lines[1]) - 1;
			for (const line of lines.slice(2, -1)) expect(widthOf(line) - 1).toBe(right);
		} finally {
			Object.defineProperty(process.stdout, 'columns', { value: columns, configurable: true });
		}
	});

	it('use stars in the rich UI', () => {
		ui.setRichStyle(true);
		ui.intro('ADD CONTRIBUTION');
		expect(strip(out.join(''))).toBe('\n★ ADD CONTRIBUTION\n\n');
		ui.setRichStyle(false);
	});
});

describe('spinner without animation', () => {
	let writes: string[];
	let isTTY: boolean | undefined;
	beforeEach(() => {
		writes = [];
		isTTY = process.stderr.isTTY;
		vi.spyOn(process.stderr, 'write').mockImplementation(chunk => {
			writes.push(String(chunk));
			return true;
		});
	});
	afterEach(() => {
		Object.defineProperty(process.stderr, 'isTTY', { value: isTTY, configurable: true });
		vi.restoreAllMocks();
	});

	it('writes the same lines ora wrote to a pipe', () => {
		Object.defineProperty(process.stderr, 'isTTY', { value: false, configurable: true });
		const spin = ui.spinner('Fetching contributions...');
		spin.succeed('Fetched 2 contributions!');
		spin.fail('ignored after the end');
		expect(writes.join('')).toBe('- Fetching contributions...\n✔ Fetched 2 contributions!\n');
	});

	it('writes only the final line in a terminal', () => {
		Object.defineProperty(process.stderr, 'isTTY', { value: true, configurable: true });
		const spin = ui.spinner('Saving...');
		spin.fail('Could not save the contribution.');
		expect(strip(writes.join(''))).toBe('✖ Could not save the contribution.\n');
	});

	it('stop() writes nothing more', () => {
		Object.defineProperty(process.stderr, 'isTTY', { value: false, configurable: true });
		ui.spinner('Saving 2 contributions...').stop();
		expect(writes.join('')).toBe('- Saving 2 contributions...\n');
	});
});
