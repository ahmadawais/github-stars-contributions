import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { list, formatContribution } from '../../commands/list.js';
import { mockContributionsApi } from '../setup.js';
import * as clack from '@clack/prompts';

vi.mock('../../utils/client.js', () => ({
	restClient: vi.fn(async () => mockContributionsApi)
}));

vi.mock('../../utils/token.js', () => ({
	getToken: vi.fn(async () => 'mock-token')
}));

vi.mock('../../utils/banner.js', () => ({
	banner: vi.fn()
}));

const record = (overrides: Record<string, unknown> = {}) => ({
	id: 'id-1',
	externalId: null,
	type: 'SPEAKING',
	title: 'Talk',
	description: 'A talk',
	url: 'https://example.com',
	date: '2024-01-15T00:00:00.000Z',
	private: false,
	...overrides
});

const printed = () =>
	vi
		.mocked(console.log)
		.mock.calls.map(call => String(call[0]))
		.join('\n');

describe('list command', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.spyOn(console, 'log').mockImplementation(() => {});
		mockContributionsApi.request.mockResolvedValue({
			data: [record()],
			pagination: { limit: 10, page: 1, total: 1, totalPages: 1 }
		});
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('fetches and prints contributions from the REST API', async () => {
		await list({ interactive: false });

		expect(mockContributionsApi.request).toHaveBeenCalledWith('?page=1');
		expect(printed()).toContain('Talk');
		expect(printed()).toContain('id-1');
	});

	it('paginates through all pages', async () => {
		mockContributionsApi.request
			.mockResolvedValueOnce({
				data: [record({ title: 'One' })],
				pagination: { limit: 10, page: 1, total: 21, totalPages: 3 }
			})
			.mockResolvedValueOnce({
				data: [record({ id: 'id-2', title: 'Two' })],
				pagination: { limit: 10, page: 2, total: 21, totalPages: 3 }
			})
			.mockResolvedValueOnce({
				data: [record({ id: 'id-3', title: 'Three' })],
				pagination: { limit: 10, page: 3, total: 21, totalPages: 3 }
			});

		await list({ interactive: false });

		expect(mockContributionsApi.request).toHaveBeenCalledTimes(3);
		expect(mockContributionsApi.request).toHaveBeenLastCalledWith('?page=3');
		expect(printed()).toContain('Three');
	});

	it('shows the client ID and private status', async () => {
		mockContributionsApi.request.mockResolvedValueOnce({
			data: [record({ externalId: 'my-talk', private: true })],
			pagination: { limit: 10, page: 1, total: 1, totalPages: 1 }
		});

		await list({ interactive: false });

		expect(printed()).toContain('client:my-talk');
		expect(printed()).toContain('[private]');
	});

	it('displays legacy types (VIDEO_PODCAST, FORUM) without failing', async () => {
		mockContributionsApi.request.mockResolvedValueOnce({
			data: [record({ type: 'VIDEO_PODCAST', title: 'Old video' }), record({ id: 'id-2', type: 'FORUM' })],
			pagination: { limit: 10, page: 1, total: 2, totalPages: 1 }
		});

		await list({ interactive: false });

		expect(printed()).toContain('VIDEO_PODCAST*');
		expect(printed()).toContain('FORUM*');
		expect(printed()).toContain('legacy type');
	});

	it('prints plain JSON of every page with --json', async () => {
		mockContributionsApi.request
			.mockResolvedValueOnce({
				data: [record({ externalId: 'a', private: true })],
				pagination: { limit: 10, page: 1, total: 2, totalPages: 2 }
			})
			.mockResolvedValueOnce({
				data: [record({ id: 'id-2', type: 'VIDEO_PODCAST' })],
				pagination: { limit: 10, page: 2, total: 2, totalPages: 2 }
			});
		const { banner } = await import('../../utils/banner.js');

		await list({ json: true });

		expect(banner).not.toHaveBeenCalled();
		expect(console.log).toHaveBeenCalledTimes(1);
		const output = JSON.parse(String(vi.mocked(console.log).mock.calls[0][0]));
		expect(output).toHaveLength(2);
		expect(output[0]).toMatchObject({ id: 'id-1', externalId: 'a', private: true });
		expect(output[1].type).toBe('VIDEO_PODCAST');
	});

	it('prints [] as JSON when empty', async () => {
		mockContributionsApi.request.mockResolvedValueOnce({
			data: [],
			pagination: { limit: 10, page: 1, total: 0, totalPages: 0 }
		});

		await list({ json: true });

		expect(console.log).toHaveBeenCalledWith('[]');
	});

	it('warns when there are no contributions', async () => {
		mockContributionsApi.request.mockResolvedValueOnce({
			data: [],
			pagination: { limit: 10, page: 1, total: 0, totalPages: 0 }
		});
		const warnSpy = vi.spyOn(clack.log, 'warn').mockImplementation(() => {});

		await list({ interactive: false });

		expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('No contributions'));
	});

	it('rethrows API errors', async () => {
		mockContributionsApi.request.mockRejectedValueOnce(new Error('boom'));
		await expect(list({ interactive: false })).rejects.toThrow('boom');
	});

	it('formats a record without a client ID or private flag', () => {
		const line = formatContribution(record() as any);
		expect(line).not.toContain('client:');
		expect(line).not.toContain('[private]');
	});
});
