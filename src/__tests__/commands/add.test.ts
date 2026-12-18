import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { add } from '../../commands/add.js';
import { mockContributionsApi, mockConfig } from '../setup.js';
import * as ui from '../../ui/prompts.js';

vi.mock('../../utils/client.js', () => ({
	restClient: vi.fn(async () => mockContributionsApi)
}));

vi.mock('../../utils/token.js', () => ({
	getToken: vi.fn(async () => 'mock-token')
}));

vi.mock('../../utils/banner.js', () => ({
	banner: vi.fn()
}));

vi.mock('../../utils/fetch-metadata.js', () => ({
	fetchMetadata: vi.fn(async () => ({
		title: 'Test Title',
		description: 'Test Description',
		date: '2024-01-15'
	}))
}));

const cliOptions = {
	type: 'BLOGPOST',
	url: 'https://example.com',
	date: '2024-01-15',
	title: 'Test Post',
	description: 'Test Description',
	interactive: false
};

const sentBody = () => JSON.parse(mockContributionsApi.send.mock.calls[0][1].body);

const expectExit = async (promise: Promise<unknown>, code: number) => {
	await expect(promise).rejects.toThrow('process.exit');
	expect(process.exit).toHaveBeenCalledWith(code);
};

/** Answer the interactive prompts in order: url, date, title, description. */
const answerText = (...answers: string[]) => {
	const spy = vi.mocked(ui.text);
	for (const answer of answers) spy.mockResolvedValueOnce(answer);
	return spy;
};

describe('add command', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockConfig.get.mockReturnValue('mock-token');
		mockContributionsApi.send.mockResolvedValue({
			status: 201,
			data: { data: [{ id: 'test-id-123', title: 'Test Contribution' }] }
		});
		vi.spyOn(process, 'exit').mockImplementation(() => {
			throw new Error('process.exit');
		});
		vi.spyOn(console, 'error').mockImplementation(() => {});
		vi.spyOn(console, 'log').mockImplementation(() => {});
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	describe('non-interactive', () => {
		it('POSTs a batch of one with all flags', async () => {
			await add(cliOptions);

			expect(mockContributionsApi.send).toHaveBeenCalledWith('', expect.objectContaining({ method: 'POST' }));
			expect(sentBody()).toEqual({
				data: [
					{
						type: 'BLOGPOST',
						title: 'Test Post',
						description: 'Test Description',
						url: 'https://example.com',
						date: '2024-01-15T00:00:00.000Z'
					}
				]
			});
			expect(console.log).toHaveBeenCalledWith(expect.stringContaining('test-id-123'));
		});

		it('omits private by default so new contributions are public', async () => {
			await add(cliOptions);
			expect(sentBody().data[0]).not.toHaveProperty('private');
		});

		it('sends private: true with --private', async () => {
			await add({ ...cliOptions, private: true });
			expect(sentBody().data[0].private).toBe(true);
		});

		it('sends private: false with --public', async () => {
			await add({ ...cliOptions, public: true });
			expect(sentBody().data[0].private).toBe(false);
		});

		it('rejects --private together with --public', async () => {
			await expectExit(add({ ...cliOptions, private: true, public: true }), 1);
			expect(console.error).toHaveBeenCalledWith(expect.stringContaining('--private or --public'));
			expect(mockContributionsApi.send).not.toHaveBeenCalled();
		});

		it('accepts the new VIDEO and PODCAST types, case-insensitively', async () => {
			await add({ ...cliOptions, type: 'video' });
			expect(sentBody().data[0].type).toBe('VIDEO');

			mockContributionsApi.send.mockClear();
			await add({ ...cliOptions, type: 'PODCAST' });
			expect(sentBody().data[0].type).toBe('PODCAST');
		});

		it('rejects the deprecated VIDEO_PODCAST type with a hint', async () => {
			await expectExit(add({ ...cliOptions, type: 'VIDEO_PODCAST' }), 1);
			expect(console.error).toHaveBeenCalledWith(expect.stringContaining('Use VIDEO or PODCAST'));
			expect(mockContributionsApi.send).not.toHaveBeenCalled();
		});

		it('rejects the retired FORUM type with a hint', async () => {
			await expectExit(add({ ...cliOptions, type: 'FORUM' }), 1);
			expect(console.error).toHaveBeenCalledWith(expect.stringContaining('Use OTHER'));
		});

		it('rejects unknown types', async () => {
			await expectExit(add({ ...cliOptions, type: 'INVALID_TYPE' }), 1);
			expect(console.error).toHaveBeenCalledWith(expect.stringContaining('Invalid type'));
		});

		it('requires a URL because the API needs a string', async () => {
			await expectExit(add({ ...cliOptions, url: undefined }), 1);
			expect(console.error).toHaveBeenCalledWith(expect.stringContaining('--url'));
			expect(mockContributionsApi.send).not.toHaveBeenCalled();
		});

		it('rejects a URL without http(s)', async () => {
			await expectExit(add({ ...cliOptions, url: 'example.com' }), 1);
			expect(console.error).toHaveBeenCalledWith(expect.stringContaining('http'));
		});

		it('rejects an invalid date', async () => {
			await expectExit(add({ ...cliOptions, date: '2024-02-31' }), 1);
			expect(console.error).toHaveBeenCalledWith(expect.stringContaining('Invalid date'));
		});

		it('requires all fields', async () => {
			await expectExit(add({ type: 'BLOGPOST', interactive: false }), 1);
			expect(console.error).toHaveBeenCalled();
		});
	});

	describe('client ID (PUT)', () => {
		it('PUTs to /{client-id} and reports Created on 201', async () => {
			await add({ ...cliOptions, type: 'SPEAKING', clientId: 'my-talk' });

			expect(mockContributionsApi.send).toHaveBeenCalledWith(
				'/my-talk',
				expect.objectContaining({ method: 'PUT', body: expect.stringContaining('SPEAKING') })
			);
			expect(console.log).toHaveBeenCalledWith(expect.stringContaining('Created'));
		});

		it('reports Updated on 200', async () => {
			mockContributionsApi.send.mockResolvedValue({
				status: 200,
				data: { data: [{ id: 'srv-1', externalId: 'my-talk' }] }
			});

			await add({ ...cliOptions, clientId: 'my-talk' });

			expect(console.log).toHaveBeenCalledWith(expect.stringContaining('Updated'));
			expect(console.log).toHaveBeenCalledWith(expect.stringContaining('srv-1'));
		});

		it('handles a single record in data', async () => {
			mockContributionsApi.send.mockResolvedValue({ status: 200, data: { data: { id: 'srv-2' } } });
			await add({ ...cliOptions, clientId: 'my-talk' });
			expect(console.log).toHaveBeenCalledWith(expect.stringContaining('srv-2'));
		});

		it('keeps visibility on update by not sending private', async () => {
			await add({ ...cliOptions, clientId: 'my-talk' });
			expect(sentBody()).not.toHaveProperty('private');
		});

		it('sends private when the flag is given on update', async () => {
			await add({ ...cliOptions, clientId: 'my-talk', private: true });
			expect(sentBody().private).toBe(true);
		});

		it('accepts colons, periods and underscores in client IDs', async () => {
			await add({ ...cliOptions, clientId: 'talks:2026.node_conf-1' });
			expect(mockContributionsApi.send).toHaveBeenCalledWith('/talks%3A2026.node_conf-1', expect.anything());
		});

		it('rejects invalid client IDs before sending', async () => {
			await expectExit(add({ ...cliOptions, clientId: 'bad id!' }), 1);
			expect(console.error).toHaveBeenCalledWith(expect.stringContaining('--client-id'));
			expect(mockContributionsApi.send).not.toHaveBeenCalled();
		});

		it('rejects client IDs over 255 characters', async () => {
			await expectExit(add({ ...cliOptions, clientId: 'a'.repeat(256) }), 1);
		});
	});

	describe('interactive', () => {
		it('runs the prompts and POSTs the answers', async () => {
			const selectSpy = vi.mocked(ui.select).mockResolvedValue('BLOGPOST');
			const textSpy = answerText('https://example.com', '2024-01-15', 'Test Title', 'Test Description');
			const confirmSpy = vi.mocked(ui.confirm).mockResolvedValueOnce(false).mockResolvedValueOnce(true);

			await add({ interactive: true });

			expect(selectSpy).toHaveBeenCalled();
			expect(textSpy).toHaveBeenCalledTimes(4);
			expect(confirmSpy).toHaveBeenCalledTimes(2);
			expect(sentBody().data[0]).toMatchObject({ type: 'BLOGPOST', url: 'https://example.com' });
			expect(sentBody().data[0]).not.toHaveProperty('private');
		});

		it('only offers the nine valid types', async () => {
			const selectSpy = vi.mocked(ui.select).mockResolvedValue('OTHER');
			answerText('https://example.com', '2024-01-15', 'T', 'D');
			vi.mocked(ui.confirm).mockResolvedValueOnce(false).mockResolvedValueOnce(true);

			await add({ interactive: true });

			const values = (selectSpy.mock.calls[0][0] as any).items.map((o: any) => o.value);
			expect(values).toEqual([
				'SPEAKING',
				'BLOGPOST',
				'ARTICLE_PUBLICATION',
				'HACKATHON',
				'OPEN_SOURCE_PROJECT',
				'VIDEO',
				'PODCAST',
				'EVENT_ORGANIZATION',
				'OTHER'
			]);
		});

		it('asks whether to make it private (default public) and sends private: true when yes', async () => {
			vi.mocked(ui.select).mockResolvedValue('BLOGPOST');
			answerText('https://example.com', '2024-01-15', 'T', 'D');
			const confirmSpy = vi.mocked(ui.confirm).mockResolvedValueOnce(true).mockResolvedValueOnce(true);

			await add({ interactive: true });

			expect(confirmSpy.mock.calls[0][0]).toMatchObject({ initialValue: false });
			expect(sentBody().data[0].private).toBe(true);
		});

		it('skips the private prompt when --private is given', async () => {
			vi.mocked(ui.select).mockResolvedValue('BLOGPOST');
			answerText('https://example.com', '2024-01-15', 'T', 'D');
			const confirmSpy = vi.mocked(ui.confirm).mockResolvedValueOnce(true);

			await add({ interactive: true, private: true });

			expect(confirmSpy).toHaveBeenCalledTimes(1);
			expect(sentBody().data[0].private).toBe(true);
		});

		it('offers keep/public/private when updating by client ID and keeps by default', async () => {
			const selectSpy = vi.mocked(ui.select).mockResolvedValueOnce('SPEAKING').mockResolvedValueOnce('keep');
			answerText('https://example.com', '2024-01-15', 'T', 'D');
			vi.mocked(ui.confirm).mockResolvedValueOnce(true);

			await add({ interactive: true, clientId: 'my-talk' });

			expect(selectSpy.mock.calls[1][0]).toMatchObject({ initialValue: 'keep' });
			expect(mockContributionsApi.send).toHaveBeenCalledWith(
				'/my-talk',
				expect.objectContaining({ method: 'PUT' })
			);
			expect(sentBody()).not.toHaveProperty('private');
		});

		it('prompts VIDEO or PODCAST when given the deprecated VIDEO_PODCAST', async () => {
			const selectSpy = vi.mocked(ui.select).mockResolvedValue('PODCAST');
			answerText('https://example.com', '2024-01-15', 'T', 'D');
			vi.mocked(ui.confirm).mockResolvedValueOnce(false).mockResolvedValueOnce(true);

			await add({ interactive: true, type: 'VIDEO_PODCAST' });

			const values = (selectSpy.mock.calls[0][0] as any).items.map((o: any) => o.value);
			expect(values).toEqual(['VIDEO', 'PODCAST']);
			expect(sentBody().data[0].type).toBe('PODCAST');
		});

		it('validates the URL prompt as required http(s)', async () => {
			vi.mocked(ui.select).mockResolvedValue('BLOGPOST');
			const textSpy = answerText('https://example.com', '2024-01-15', 'T', 'D');
			vi.mocked(ui.confirm).mockResolvedValueOnce(false).mockResolvedValueOnce(true);

			await add({ interactive: true });

			const validate = (textSpy.mock.calls[0][0] as any).validate;
			expect(validate('')).toMatch(/required/);
			expect(validate('example.com')).toMatch(/http/);
			expect(validate('https://example.com')).toBeUndefined();
		});

		it('shows only the first paragraph of a long description and prefills it', async () => {
			const { fetchMetadata } = await import('../../utils/fetch-metadata.js');
			vi.mocked(fetchMetadata).mockResolvedValueOnce({
				title: 'Test Title',
				description: 'First paragraph\n\nSecond paragraph\n\nThird paragraph',
				date: '2024-01-15'
			});

			vi.mocked(ui.select).mockResolvedValue('VIDEO');
			answerText('https://youtu.be/laEzOCgtK6c', '2024-01-15', 'Title', 'First paragraph');
			vi.mocked(ui.confirm).mockResolvedValueOnce(false).mockResolvedValueOnce(true);
			const noteSpy = vi.mocked(ui.note);

			await add({ interactive: true });

			expect(noteSpy).toHaveBeenCalledWith('First paragraph', 'Description preview');
			expect(noteSpy).not.toHaveBeenCalledWith(
				expect.stringContaining('Second paragraph'),
				'Description preview'
			);
			expect(ui.text).toHaveBeenCalledWith(expect.objectContaining({ initialValue: 'First paragraph' }));
		});

		it('handles cancellation (a prompt resolves null on Ctrl+C or Escape)', async () => {
			vi.mocked(ui.select).mockResolvedValue(null);

			await expectExit(add({ interactive: true }), 0);
			expect(ui.cancel).toHaveBeenCalledWith('Operation cancelled.');
			expect(mockContributionsApi.send).not.toHaveBeenCalled();
		});

		it('handles cancellation in a text prompt', async () => {
			vi.mocked(ui.select).mockResolvedValue('BLOGPOST');
			vi.mocked(ui.text).mockResolvedValueOnce(null);

			await expectExit(add({ interactive: true }), 0);
			expect(mockContributionsApi.send).not.toHaveBeenCalled();
		});

		it('sends nothing when the submit question is answered no', async () => {
			vi.mocked(ui.select).mockResolvedValue('BLOGPOST');
			answerText('https://example.com', '2024-01-15', 'T', 'D');
			vi.mocked(ui.confirm).mockResolvedValueOnce(false).mockResolvedValueOnce(false);

			await expectExit(add({ interactive: true }), 0);
			expect(mockContributionsApi.send).not.toHaveBeenCalled();
		});

		it('prefills the URL, title and description from flags and metadata', async () => {
			vi.mocked(ui.select).mockResolvedValue('VIDEO');
			answerText('https://example.com', '2024-01-15', 'T', 'D');
			vi.mocked(ui.confirm).mockResolvedValueOnce(false).mockResolvedValueOnce(true);

			await add({ interactive: true, url: 'https://example.com', type: 'video' });

			const calls = vi.mocked(ui.text).mock.calls.map(call => call[0]);
			expect(calls[0]).toMatchObject({ initialValue: 'https://example.com' });
			expect(calls[2]).toMatchObject({ initialValue: 'Test Title' });
			expect(vi.mocked(ui.select).mock.calls[0][0]).toMatchObject({ initialValue: 'VIDEO' });
		});

		it('keeps prompt messages plain (no step numbers) without the rich UI', async () => {
			vi.mocked(ui.select).mockResolvedValue('BLOGPOST');
			answerText('https://example.com', '2024-01-15', 'T', 'D');
			vi.mocked(ui.confirm).mockResolvedValueOnce(false).mockResolvedValueOnce(true);

			await add({ interactive: true });

			expect(vi.mocked(ui.select).mock.calls[0][0].message).toBe('Select contribution type');
			expect(ui.setRichStyle).toHaveBeenCalledWith(false);
			expect(ui.spinner).toHaveBeenCalledWith(expect.any(String), { animate: false });
		});
	});

	it('never prompts or animates with --no-interactive', async () => {
		await add(cliOptions);
		expect(ui.select).not.toHaveBeenCalled();
		expect(ui.text).not.toHaveBeenCalled();
		expect(ui.confirm).not.toHaveBeenCalled();
		expect(ui.intro).not.toHaveBeenCalled();
		expect(ui.spinner).toHaveBeenCalledWith('Adding contribution...', { animate: false });
	});

	it('rethrows API errors so the CLI can report them', async () => {
		mockContributionsApi.send.mockRejectedValue(new Error('Please choose a type (400)'));
		await expect(add(cliOptions)).rejects.toThrow('Please choose a type');
	});
});
