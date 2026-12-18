import { describe, it, expect, vi } from 'vitest';
import { createTestApp, widthOf } from 'tui';
import {
	addFormApp,
	clampLines,
	fits,
	validateForm,
	type AddFormOptions,
	type AddFormValues
} from '../../ui/add-form.js';

const blank: AddFormValues = {
	type: '',
	url: '',
	date: '2026-05-10',
	title: '',
	description: '',
	visibility: 'public',
	clientId: ''
};

const long: AddFormValues = {
	type: 'SPEAKING',
	url: 'https://example.com/talks/building-delightful-command-line-tools-with-typescript-and-a-terminal-ui',
	date: '2026-05-10',
	title: 'Building delightful command-line tools with TypeScript and a terminal UI library that measures text in columns',
	description:
		'A talk about terminal UIs: full-screen forms, live previews, and why string.length is not a column count.\n' +
		'Wide characters such as 漢字 and emoji 🎉 take two columns each, so every box has to measure them properly.\n\n' +
		'A third paragraph, so the description is longer than any preview card can show at once.',
	visibility: 'private',
	clientId: 'talk:delightful-clis'
};

const open = (over: Partial<AddFormOptions> = {}, columns = 100, rows = 32) => {
	const onExit = vi.fn();
	const submit = vi.fn(async () => ({ verb: 'Added', message: '✓ Added contribution! ID: n1' }));
	const options: AddFormOptions = { initial: blank, submit, onExit, depth: 'truecolor', ...over };
	if (!over.onExit) options.onExit = onExit;
	const { app, state } = addFormApp(options);
	const test = createTestApp({ columns, rows, ...app });
	test.advance(1000); // past the header star's draw-in
	return { test, state, onExit: options.onExit as ReturnType<typeof vi.fn>, submit: options.submit };
};

const flush = () => new Promise(resolve => setTimeout(resolve, 0));
const text = (test: ReturnType<typeof createTestApp>) => test.screen().join('\n');

/**
 * The character at a display column, or '' when that column is the second half of a wide one.
 * Code points are enough here: the test text has no joined emoji sequences.
 */
const charAt = (line: string, column: number): string => {
	let at = 0;
	for (const segment of Array.from(line)) {
		if (at === column) return segment;
		at += widthOf(segment);
		if (at > column) return '';
	}
	return ' ';
};
const columnOf = (line: string, char: string, from = 0) => {
	let at = 0;
	for (const segment of Array.from(line)) {
		if (segment === char && at >= from) return at;
		at += widthOf(segment);
	}
	return -1;
};

/**
 * Every rounded box on screen: its left and right borders sit in the same column on every row,
 * and its corners close. Returns how many boxes it checked.
 */
const expectBoxesAligned = (screen: string[], title?: string) => {
	let boxes = 0;
	screen.forEach((line, top) => {
		let left = columnOf(line, '╭');
		while (left >= 0) {
			const right = columnOf(line, '╮', left);
			// A dialog may cover part of another box; check only the one asked for.
			if (title && !line.includes(`╭ ${title}`)) {
				left = columnOf(line, '╭', right + 1);
				continue;
			}
			expect(right, `no ╮ for the box at row ${top}`).toBeGreaterThan(left);
			let y = top + 1;
			while (y < screen.length && charAt(screen[y], left) !== '╰') {
				expect(charAt(screen[y], left), `left border, row ${y}:\n${screen[y]}`).toBe('│');
				expect(charAt(screen[y], right), `right border, row ${y}:\n${screen[y]}`).toBe('│');
				y++;
			}
			expect(y, 'box never closes').toBeLessThan(screen.length);
			expect(charAt(screen[y], right), `bottom right corner, row ${y}`).toBe('╯');
			boxes++;
			left = columnOf(line, '╭', right + 1);
		}
	});
	return boxes;
};

describe('add form layout', () => {
	for (const columns of [60, 100, 140]) {
		for (const rows of [24, 36]) {
			it(`${columns}×${rows}: no line overflows and the preview box borders line up`, () => {
				const { test } = open({ initial: long }, columns, rows);
				const screen = test.screen();
				expect(screen).toHaveLength(rows);
				for (const line of screen) expect(widthOf(line), line).toBeLessThanOrEqual(columns);
				expect(fits(screen, columns)).toBe(true);
				const all = screen.join('\n');
				expect(all).toContain('Add contribution');
				if (rows >= 30 || columns >= 100) {
					expect(all).toContain('★ Preview');
					expect(expectBoxesAligned(screen)).toBeGreaterThanOrEqual(1);
				}
			});
		}
	}

	it('puts the preview beside the form from 100 columns, under it below that', () => {
		const wide = open({ initial: long }, 100, 32).test.screen();
		const typeRow = wide.findIndex(line => line.includes('Type'));
		expect(wide[typeRow]).toContain('╭ ★ Preview');

		const narrow = open({ initial: long }, 99, 40).test.screen();
		const formEnd = narrow.findIndex(line => line.includes('Client ID'));
		const card = narrow.findIndex(line => line.includes('★ Preview'));
		expect(card).toBeGreaterThan(formEnd);
	});

	it('keeps every box aligned with wide characters in the title', () => {
		const { test } = open({ initial: { ...long, title: '漢字のタイトル 🎉 '.repeat(8) } }, 100, 32);
		expectBoxesAligned(test.screen());
		expect(fits(test.screen(), 100)).toBe(true);
	});

	it('uses short labels and no art under 60 columns', () => {
		const { test } = open({ initial: long }, 48, 30);
		const all = text(test);
		expect(all).toContain('Desc');
		expect(all).not.toContain('Description ');
		expect(fits(test.screen(), 48)).toBe(true);
	});

	it('draws ASCII only when the terminal has no Unicode', () => {
		const { test } = open({ initial: long, unicode: false, depth: 'plain' }, 100, 32);
		const all = text(test);
		expect(all).toContain('* Preview');
		expect(all).not.toMatch(/[╭╮╰╯│★›‹]/);
		expect(fits(test.screen(), 100)).toBe(true);
	});

	it('cuts unfocused long values with … and says how many lines are hidden', () => {
		const { test } = open({
			initial: { ...long, description: Array.from({ length: 12 }, (_, i) => `line ${i}`).join('\n') }
		});
		expect(text(test)).toContain('12 lines');
	});

	it('clampLines wraps by display width and marks a cut with …', () => {
		const lines = clampLines('漢字漢字漢字 abc def ghi jkl', 8, 2);
		expect(lines).toHaveLength(2);
		for (const line of lines) expect(widthOf(line)).toBeLessThanOrEqual(8);
		expect(lines[1].endsWith('…')).toBe(true);
	});
});

describe('add form keys', () => {
	it('moves between fields with tab, shift+tab, ↑/↓ and Enter', () => {
		const { test, state } = open();
		expect(state.focus).toBe('type');
		test.press('tab');
		expect(state.focus).toBe('url');
		test.press('shift+tab');
		expect(state.focus).toBe('type');
		test.press('down');
		test.press('down');
		expect(state.focus).toBe('date');
		test.press('up');
		expect(state.focus).toBe('url');
		test.press('enter');
		expect(state.focus).toBe('date');
		expect(test.focused()).toBe('date/field');
		// The pointer follows the focus.
		expect(test.screen().find(line => /^\s*› \S/.test(line))).toContain('Date');
	});

	it('changes Type with →, ← and space, wrapping around', () => {
		const { test, state } = open();
		test.press('right');
		expect(state.values.type).toBe('SPEAKING');
		test.press('right');
		expect(state.values.type).toBe('BLOGPOST');
		test.press('left');
		test.press('left');
		expect(state.values.type).toBe('OTHER');
		test.press('space');
		expect(state.values.type).toBe('SPEAKING');
	});

	it('edits Description over several lines: Enter adds a line, backspace joins them', () => {
		const { test, state } = open();
		for (let i = 0; i < 4; i++) test.press('tab');
		expect(state.focus).toBe('description');
		test.type('ab');
		test.press('enter');
		test.type('cd');
		expect(state.values.description).toBe('ab\ncd');
		expect(state.focus).toBe('description');
		test.press('backspace');
		test.press('backspace');
		test.press('backspace');
		expect(state.values.description).toBe('ab');
		test.press('tab');
		expect(state.focus).toBe('visibility');
	});

	it('puts the cursor after the text when a filled field takes the focus', () => {
		const { test, state } = open({ initial: { ...blank, title: 'From the page' } });
		for (let i = 0; i < 3; i++) test.press('tab');
		expect(state.focus).toBe('title');
		test.type('!');
		expect(state.values.title).toBe('From the page!');
	});

	it('keeps single-line fields on one line', () => {
		const { test, state } = open();
		test.press('tab');
		test.input('\x1b[200~https://a.dev/\nx\x1b[201~');
		expect(state.values.url).toBe('https://a.dev/ x');
	});

	it('shows a problem under a field once it has been left', () => {
		const { test } = open();
		test.press('tab');
		test.press('tab');
		for (let i = 0; i < 10; i++) test.press('backspace');
		test.type('2026-13-45');
		expect(text(test)).not.toContain('A real date');
		test.press('tab');
		expect(text(test)).toContain('✖ A real date as YYYY-MM-DD');
	});

	it('ctrl+s with problems focuses the first one and lists them all', () => {
		const { test, state, submit } = open({ initial: { ...blank, type: 'SPEAKING' } });
		test.press('ctrl+s');
		expect(state.focus).toBe('url');
		expect(state.phase).toBe('editing');
		const all = text(test);
		expect(all).toContain('✖ URL is required');
		expect(all).toContain('✖ Title is required');
		expect(all).toContain('✖ Description is required');
		expect(all).toContain('3 to fix before submitting');
		expect(submit).not.toHaveBeenCalled();
	});

	it('confirms, saves, celebrates, then exits with the outcome', async () => {
		const { test, state, submit, onExit } = open({ initial: { ...long, clientId: '', visibility: 'public' } });
		test.press('ctrl+s');
		expect(state.phase).toBe('confirm');
		expect(text(test)).toContain('Add it to your GitHub Stars profile?');
		expect(expectBoxesAligned(test.screen(), 'Submit')).toBe(1);

		test.press('y');
		expect(state.phase).toBe('saving');
		expect(text(test)).toContain('Adding your contribution');
		expect(submit).toHaveBeenCalledWith(expect.objectContaining({ title: long.title, type: 'SPEAKING' }));

		await flush();
		test.settle();
		expect(state.phase).toBe('done');
		const done = text(test);
		expect(done).toContain('✔ Added on your GitHub Stars profile!');
		expect(done).toContain('Added contribution! ID: n1');
		expect(fits(test.screen(), 100)).toBe(true);
		expect(onExit).not.toHaveBeenCalled();

		test.advance(2600);
		expect(onExit).toHaveBeenCalledWith({
			status: 'done',
			outcome: { verb: 'Added', message: '✓ Added contribution! ID: n1' }
		});
		expect(onExit).toHaveBeenCalledTimes(1);
	});

	it('any key closes the done screen early', async () => {
		const { test, onExit } = open({ initial: long });
		test.press('ctrl+s');
		expect(text(test)).toContain('Save to client ID talk:delightful-clis?');
		test.press('enter');
		await flush();
		test.settle();
		test.press('x');
		expect(onExit).toHaveBeenCalledWith(expect.objectContaining({ status: 'done' }));
	});

	it('n or esc in the confirm goes back to editing', () => {
		const { test, state, submit } = open({ initial: long });
		test.press('ctrl+s');
		test.press('n');
		expect(state.phase).toBe('editing');
		test.press('ctrl+s');
		test.press('escape');
		expect(state.phase).toBe('editing');
		expect(submit).not.toHaveBeenCalled();
	});

	it('esc and ctrl+c cancel', () => {
		const first = open();
		first.test.press('escape');
		expect(first.onExit).toHaveBeenCalledWith({ status: 'cancelled' });

		const second = open();
		second.test.press('tab');
		second.test.press('ctrl+c');
		expect(second.onExit).toHaveBeenCalledWith({ status: 'cancelled' });
	});

	it('hands a failed save to the caller', async () => {
		const error = new Error('Unauthorized (401)');
		const { test, onExit } = open({ initial: long, submit: vi.fn(async () => Promise.reject(error)) });
		test.press('ctrl+s');
		test.press('y');
		await flush();
		expect(onExit).toHaveBeenCalledWith({ status: 'error', error });
	});
});

describe('add form metadata and types', () => {
	it('fills an empty title and description and the untouched date from the page', async () => {
		const fetchMetadata = vi.fn(async () => ({
			title: '  Page   title ',
			description: 'First paragraph.\n\nSecond paragraph.',
			date: '2025-03-04'
		}));
		const { test, state } = open({ fetchMetadata });
		test.press('tab');
		test.type('https://example.com/post');
		test.press('tab');
		expect(state.fetching).toBe(true);
		expect(text(test)).toContain('reading the page');
		await flush();
		test.settle();
		expect(fetchMetadata).toHaveBeenCalledWith('https://example.com/post');
		expect(state.values.title).toBe('Page title');
		expect(state.values.description).toBe('First paragraph.');
		expect(state.values.date).toBe('2025-03-04');
		expect(state.fetching).toBe(false);
	});

	it('never overwrites what was typed or given', async () => {
		const fetchMetadata = vi.fn(async () => ({ title: 'Page', description: 'Page text', date: '2025-03-04' }));
		const { state } = open({
			fetchMetadata,
			initial: { ...blank, url: 'https://example.com/a', title: 'Mine', description: 'Also mine' }
		});
		// A URL from the flags is read straight away.
		expect(fetchMetadata).toHaveBeenCalledTimes(1);
		await flush();
		expect(state.values.title).toBe('Mine');
		expect(state.values.description).toBe('Also mine');
	});

	it('VIDEO_PODCAST: only VIDEO and PODCAST, with the note under Type', () => {
		const { test, state } = open({
			types: ['VIDEO', 'PODCAST'],
			typeNote: 'VIDEO_PODCAST was split: pick VIDEO or PODCAST'
		});
		expect(text(test)).toContain('VIDEO_PODCAST was split');
		test.press('right');
		expect(state.values.type).toBe('VIDEO');
		test.press('right');
		expect(state.values.type).toBe('PODCAST');
		test.press('right');
		expect(state.values.type).toBe('VIDEO');
	});

	it('offers "keep current" visibility only with a client ID', () => {
		const { test, state } = open();
		for (let i = 0; i < 5; i++) test.press('tab');
		expect(state.focus).toBe('visibility');
		test.press('right');
		test.press('right');
		expect(state.values.visibility).toBe('public');
		test.press('tab');
		test.type('abc');
		test.press('shift+tab');
		test.press('right');
		expect(['keep', 'public', 'private']).toContain(state.values.visibility);
		expect(text(test)).toContain('client:abc');
	});

	it('validateForm checks every field', () => {
		expect(validateForm(long)).toEqual({});
		expect(Object.keys(validateForm(blank)).sort()).toEqual(['description', 'title', 'type', 'url']);
		expect(validateForm({ ...long, clientId: 'has space' }).clientId).toBeTruthy();
		expect(validateForm({ ...long, date: '2026-02-30' }).date).toBeTruthy();
	});
});
