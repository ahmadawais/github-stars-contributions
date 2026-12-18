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
	celebrate: vi.fn(async () => {}),
	showCard: vi.fn()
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

const { add } = await import('../../commands/add.js');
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

const answerAdd = () => {
	vi.mocked(ui.select).mockResolvedValueOnce('SPEAKING');
	vi.mocked(ui.text)
		.mockResolvedValueOnce('https://example.com/talk')
		.mockResolvedValueOnce('2026-05-10')
		.mockResolvedValueOnce('My talk')
		.mockResolvedValueOnce('About it');
	vi.mocked(ui.confirm).mockResolvedValueOnce(false).mockResolvedValueOnce(true);
};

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

		it('plays the intro, numbers the steps, previews the card and celebrates', async () => {
			answerAdd();
			await add({ interactive: true });

			expect(effects.showIntro).toHaveBeenCalledWith(true);
			expect(ui.setRichStyle).toHaveBeenCalledWith(true);
			expect(vi.mocked(ui.select).mock.calls[0][0].message).toBe('[1/6] Select contribution type');
			expect(vi.mocked(ui.text).mock.calls.map(call => call[0].message)).toEqual([
				'[2/6] Enter URL',
				'[3/6] Enter date (YYYY-MM-DD)',
				'[4/6] Enter title',
				'[5/6] Enter description'
			]);
			expect(effects.showCard).toHaveBeenCalledWith(
				expect.objectContaining({ type: 'SPEAKING', title: 'My talk', url: 'https://example.com/talk' }),
				true
			);
			expect(ui.spinner).toHaveBeenCalledWith('Adding contribution...', { animate: true });
			expect(effects.celebrate).toHaveBeenCalledWith('Added to your GitHub Stars profile!', 'burst', true);
			expect(ui.outro).toHaveBeenCalledWith(expect.stringContaining('new-1'));
		});

		it('celebrates "Updated" for a PUT that updated', async () => {
			mockContributionsApi.send.mockResolvedValue({ status: 200, data: { data: [{ id: 'srv-1' }] } });
			vi.mocked(ui.select).mockResolvedValueOnce('SPEAKING').mockResolvedValueOnce('keep');
			vi.mocked(ui.text)
				.mockResolvedValueOnce('https://example.com/talk')
				.mockResolvedValueOnce('2026-05-10')
				.mockResolvedValueOnce('My talk')
				.mockResolvedValueOnce('About it');
			vi.mocked(ui.confirm).mockResolvedValueOnce(true);

			await add({ interactive: true, clientId: 'my-talk' });

			expect(effects.celebrate).toHaveBeenCalledWith('Updated on your GitHub Stars profile!', 'burst', true);
		});

		it('does not celebrate when the API fails', async () => {
			answerAdd();
			mockContributionsApi.send.mockRejectedValue(new Error('Bad request (400)'));
			await expect(add({ interactive: true })).rejects.toThrow('Bad request');
			expect(effects.celebrate).not.toHaveBeenCalled();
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
			expect(effects.showCard).not.toHaveBeenCalled();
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
