/**
 * The commands with the rich UI switched on (as in an interactive terminal), with the screens
 * themselves mocked. The UI pieces have their own tests in src/__tests__/ui.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { writeFileSync, mkdtempSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { mockContributionsApi } from '../setup.js';
import * as ui from '../../ui/prompts.js';
import * as effects from '../../ui/effects.js';
import { canAnimate } from '../../ui/motion.js';

vi.mock('../../utils/client.js', async importOriginal => {
	const actual = await importOriginal<typeof import('../../utils/client.js')>();
	return { ...actual, restClient: vi.fn(async () => mockContributionsApi) };
});

vi.mock('../../utils/token.js', () => ({
	getToken: vi.fn(async () => 'mock-token'),
	hasToken: vi.fn(() => true)
}));

vi.mock('../../utils/fetch-metadata.js', () => ({
	fetchMetadata: vi.fn(async () => ({ title: 'Meta title', description: 'Meta description', date: '2026-05-10' }))
}));

vi.mock('../../ui/motion.js', async importOriginal => {
	const actual = await importOriginal<typeof import('../../ui/motion.js')>();
	return { ...actual, canAnimate: vi.fn(() => true) };
});

vi.mock('../../ui/effects.js', () => ({
	showIntro: vi.fn(async () => {}),
	celebrate: vi.fn(async () => {})
}));

// The form itself is tested in src/__tests__/ui/add-form.test.ts. Here a test plays the user:
// it gets the options, calls submit (which hits the mocked API) and picks how the form exits.
vi.mock('../../ui/add-form.js', () => ({
	runAddForm: vi.fn()
}));

vi.mock('../../ui/list-browser.js', () => ({
	browseContributions: vi.fn(async () => {})
}));

vi.mock('../../ui/batch-progress.js', () => ({
	WINDOW: 8,
	withBatchProgress: vi.fn(async (_items: unknown, _unicode: boolean, run: (cb: () => void) => Promise<unknown>) => ({
		results: await run(() => {}),
		progress: {}
	}))
}));

const { add, formStart } = await import('../../commands/add.js');
const { runAddForm } = await import('../../ui/add-form.js');
type FormOptions = Parameters<typeof runAddForm>[0];
const { list } = await import('../../commands/list.js');
const { batch } = await import('../../commands/batch.js');
const { browseContributions } = await import('../../ui/list-browser.js');
const { withBatchProgress } = await import('../../ui/batch-progress.js');
const { getToken } = await import('../../utils/token.js');

const printed = () =>
	vi
		.mocked(console.log)
		.mock.calls.map(call => String(call[0]))
		.join('\n');

describe('rich UI', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(canAnimate).mockReturnValue(true);
		vi.spyOn(console, 'log').mockImplementation(() => {});
		vi.spyOn(console, 'error').mockImplementation(() => {});
		vi.spyOn(process, 'exit').mockImplementation(() => {
			throw new Error('process.exit');
		});
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	describe('add', () => {
		beforeEach(() => {
			mockContributionsApi.send.mockResolvedValue({ status: 201, data: { data: [{ id: 'new-1' }] } });
		});

		const values = (over: Partial<FormOptions['initial']> = {}): FormOptions['initial'] => ({
			type: 'SPEAKING',
			url: 'https://example.com/talk',
			date: '2026-05-10',
			title: 'My talk',
			description: 'About it',
			visibility: 'public',
			clientId: '',
			...over
		});

		/** The user fills the form with `filled` and submits it. */
		const submitWith = (filled: FormOptions['initial']) =>
			vi.mocked(runAddForm).mockImplementationOnce(async options => {
				try {
					return { status: 'done', outcome: await options.submit(filled) };
				} catch (error) {
					return { status: 'error', error };
				}
			});

		const sentBody = () => JSON.parse(String(mockContributionsApi.send.mock.calls[0][1].body));

		it('plays the intro, opens the form, POSTs and prints one summary line', async () => {
			submitWith(values());
			await add({ interactive: true });

			expect(effects.showIntro).toHaveBeenCalledWith(true);
			expect(ui.setRichStyle).toHaveBeenCalledWith(true);
			// No prompt flow, no spinner and no separate burst: the form does all of that.
			expect(ui.select).not.toHaveBeenCalled();
			expect(ui.text).not.toHaveBeenCalled();
			expect(ui.spinner).not.toHaveBeenCalled();
			expect(effects.celebrate).not.toHaveBeenCalled();
			expect(mockContributionsApi.send).toHaveBeenCalledWith('', expect.objectContaining({ method: 'POST' }));
			expect(sentBody()).toEqual({
				data: [
					{
						type: 'SPEAKING',
						title: 'My talk',
						description: 'About it',
						url: 'https://example.com/talk',
						date: '2026-05-10T00:00:00.000Z'
					}
				]
			});
			expect(console.log).toHaveBeenCalledTimes(1);
			expect(printed()).toContain('✓ Added contribution! ID: new-1');
		});

		it('asks for the token before the form takes the screen', async () => {
			const order: string[] = [];
			vi.mocked(getToken).mockImplementationOnce(async () => {
				order.push('token');
				return 'mock-token';
			});
			const { restClient } = await import('../../utils/client.js');
			vi.mocked(restClient).mockImplementationOnce(async () => {
				order.push('client');
				return mockContributionsApi;
			});
			vi.mocked(runAddForm).mockImplementationOnce(async () => {
				order.push('form');
				return { status: 'cancelled' };
			});
			await expect(add({ interactive: true })).rejects.toThrow('process.exit');
			expect(order).toEqual(['client', 'form']);
		});

		it('passes the form fetchMetadata and the terminal look', async () => {
			vi.mocked(runAddForm).mockResolvedValueOnce({ status: 'cancelled' });
			await expect(add({ interactive: true })).rejects.toThrow('process.exit');
			const options = vi.mocked(runAddForm).mock.calls[0][0];
			expect(typeof options.fetchMetadata).toBe('function');
			expect(typeof options.unicode).toBe('boolean');
			expect(options.depth).toMatch(/truecolor|256|plain/);
		});

		it('PUTs by the client ID typed in the form and says Updated', async () => {
			mockContributionsApi.send.mockResolvedValue({ status: 200, data: { data: [{ id: 'srv-1' }] } });
			submitWith(values({ clientId: 'my-talk', visibility: 'keep' }));
			await add({ interactive: true });

			expect(mockContributionsApi.send).toHaveBeenCalledWith(
				'/my-talk',
				expect.objectContaining({ method: 'PUT' })
			);
			expect(sentBody()).not.toHaveProperty('private');
			expect(printed()).toContain('✓ Updated contribution! ID: srv-1 (client ID: my-talk)');
		});

		it('sends private: true for Private and marks the summary', async () => {
			submitWith(values({ visibility: 'private' }));
			await add({ interactive: true });
			expect(sentBody().data[0].private).toBe(true);
			expect(printed()).toContain('[private]');
		});

		it('Public sends private: false only when updating or with -P', async () => {
			submitWith(values({ clientId: 'c1', visibility: 'public' }));
			await add({ interactive: true });
			expect(sentBody().private).toBe(false);

			mockContributionsApi.send.mockClear();
			submitWith(values({ visibility: 'public' }));
			await add({ interactive: true, public: true });
			expect(sentBody().data[0].private).toBe(false);
		});

		it('cancel prints the clack cancel line and exits 0', async () => {
			vi.mocked(runAddForm).mockResolvedValueOnce({ status: 'cancelled' });
			await expect(add({ interactive: true })).rejects.toThrow('process.exit');
			expect(ui.cancel).toHaveBeenCalledWith('Operation cancelled.');
			expect(process.exit).toHaveBeenCalledWith(0);
			expect(mockContributionsApi.send).not.toHaveBeenCalled();
		});

		it('rethrows an API failure after the form closes, so the 401 flow still runs', async () => {
			mockContributionsApi.send.mockRejectedValue(new Error('Bad request (400)'));
			submitWith(values());
			await expect(add({ interactive: true })).rejects.toThrow('Bad request');
			expect(console.log).not.toHaveBeenCalled();
		});

		describe('formStart', () => {
			it('fills the form from the flags', () => {
				const { initial, types, typeNote } = formStart({
					type: 'blogpost',
					url: 'https://x.dev',
					date: '2026-01-02',
					title: 'T',
					description: 'D',
					private: true
				});
				expect(initial).toEqual({
					type: 'BLOGPOST',
					url: 'https://x.dev',
					date: '2026-01-02',
					title: 'T',
					description: 'D',
					visibility: 'private',
					clientId: ''
				});
				expect(types).toHaveLength(9);
				expect(typeNote).toBeUndefined();
			});

			it('-c keeps the current visibility by default; -P makes it public', () => {
				expect(formStart({ clientId: 'abc' }).initial.visibility).toBe('keep');
				expect(formStart({ clientId: 'abc', public: true }).initial.visibility).toBe('public');
				expect(formStart({}).initial.visibility).toBe('public');
				expect(formStart({}).initial.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
			});

			it('VIDEO_PODCAST offers only VIDEO and PODCAST, with a note', () => {
				const { initial, types, typeNote } = formStart({ type: 'video_podcast' });
				expect(initial.type).toBe('');
				expect(types).toEqual(['VIDEO', 'PODCAST']);
				expect(typeNote).toContain('VIDEO_PODCAST was split');
			});

			it('an unknown -t leaves Type empty and says why', () => {
				const { initial, typeNote } = formStart({ type: 'NOPE' });
				expect(initial.type).toBe('');
				expect(typeNote).toBeTruthy();
			});
		});

		it('-x stays plain even in a terminal: no intro, no steps, no card, no celebration', async () => {
			await add({
				interactive: false,
				type: 'BLOGPOST',
				url: 'https://example.com',
				date: '2026-05-10',
				title: 'T',
				description: 'D'
			});
			expect(effects.showIntro).not.toHaveBeenCalled();
			expect(runAddForm).not.toHaveBeenCalled();
			expect(effects.celebrate).not.toHaveBeenCalled();
			expect(ui.spinner).toHaveBeenCalledWith('Adding contribution...', { animate: false });
			expect(printed()).toContain('✓ Added contribution! ID: new-1');
		});
	});

	describe('list', () => {
		const page = {
			data: [
				{
					id: 'id-1',
					type: 'SPEAKING',
					title: 'Talk',
					description: '',
					date: '2026-01-15T00:00:00.000Z',
					externalId: 'x'
				},
				{
					id: 'id-2',
					type: 'FORUM',
					title: 'Old',
					description: '',
					date: '2020-01-15T00:00:00.000Z',
					private: true
				}
			],
			pagination: { limit: 10, page: 1, total: 2, totalPages: 1 }
		};

		beforeEach(() => {
			mockContributionsApi.request.mockResolvedValue(page);
		});

		it('opens the browser instead of printing lines, then prints the summary', async () => {
			await list({});
			expect(effects.showIntro).toHaveBeenCalledWith(true);
			expect(browseContributions).toHaveBeenCalledWith(page.data);
			expect(printed()).not.toContain('(id-1)');
			expect(printed()).toContain('2 total · 1 private · 1 with a client ID');
			expect(printed()).toContain('1 use a legacy type');
		});

		it('fetches while the intro plays', async () => {
			let fetchedBeforeIntroEnded = false;
			vi.mocked(effects.showIntro).mockImplementationOnce(async () => {
				await new Promise(resolve => setTimeout(resolve, 5)); // the intro plays for ~1s
				fetchedBeforeIntroEnded = mockContributionsApi.request.mock.calls.length > 0;
			});
			await list({});
			expect(fetchedBeforeIntroEnded).toBe(true);
			expect(mockContributionsApi.request).toHaveBeenCalledTimes(1);
		});

		it('--json never opens the browser or animates, even in a terminal', async () => {
			await list({ json: true });
			expect(browseContributions).not.toHaveBeenCalled();
			expect(effects.showIntro).not.toHaveBeenCalled();
			expect(console.log).toHaveBeenCalledTimes(1);
			expect(JSON.parse(String(vi.mocked(console.log).mock.calls[0][0]))).toHaveLength(2);
		});

		it('-x prints the plain lines', async () => {
			await list({ interactive: false });
			expect(browseContributions).not.toHaveBeenCalled();
			expect(printed()).toContain('(id-1)');
		});

		it('without the rich UI (e.g. --no-animation) prints the plain lines', async () => {
			vi.mocked(canAnimate).mockReturnValue(false);
			await list({ animation: false });
			expect(vi.mocked(canAnimate).mock.calls[0][0]).toMatchObject({ animation: false });
			expect(browseContributions).not.toHaveBeenCalled();
			expect(effects.showIntro).toHaveBeenCalledWith(false);
			expect(printed()).toContain('(id-1)');
		});
	});

	describe('batch', () => {
		const file = (items: unknown[]) => {
			const path = join(mkdtempSync(join(tmpdir(), 'gsc-rich-')), 'batch.json');
			writeFileSync(path, JSON.stringify(items));
			return path;
		};
		const item = (title: string) => ({
			type: 'SPEAKING',
			title,
			description: 'd',
			date: '2026-01-01',
			url: 'https://x.com'
		});

		it('shows the progress view, then a star shower when everything saved', async () => {
			mockContributionsApi.send.mockResolvedValue({ status: 201, data: { data: [{ id: 'a' }, { id: 'b' }] } });
			await batch(file([item('One'), item('Two')]), {});

			expect(getToken).toHaveBeenCalled();
			expect(withBatchProgress).toHaveBeenCalled();
			// The view already lists both items, so they are not printed again.
			expect(printed()).not.toContain('#1');
			expect(effects.celebrate).toHaveBeenCalledWith('All 2 saved to your GitHub Stars profile!', 'shower', true);
			expect(ui.outro).toHaveBeenCalledWith(expect.stringContaining('2 created · 0 updated · 0 failed'));
		});

		it('prints every result when there are more than fit in the view', async () => {
			mockContributionsApi.send.mockImplementation(async (_: string, init: RequestInit) => ({
				status: 201,
				data: { data: JSON.parse(String(init.body)).data.map((_: unknown, i: number) => ({ id: `n${i}` })) }
			}));
			await batch(file(Array.from({ length: 9 }, (_, i) => item(`Item ${i}`))), {});
			expect(printed()).toContain('#9');
		});

		it('no shower when something failed; exits 1', async () => {
			mockContributionsApi.send.mockRejectedValue(new Error('Server error (500)'));
			await expect(batch(file([item('One')]), {})).rejects.toThrow('process.exit');
			expect(effects.celebrate).not.toHaveBeenCalled();
			expect(process.exit).toHaveBeenCalledWith(1);
		});

		it('--dry-run sends nothing and shows no progress view or celebration', async () => {
			await batch(file([item('One')]), { dryRun: true });
			expect(mockContributionsApi.send).not.toHaveBeenCalled();
			expect(withBatchProgress).not.toHaveBeenCalled();
			expect(effects.celebrate).not.toHaveBeenCalled();
			expect(printed()).toContain('Dry run: nothing was sent');
		});
	});
});
