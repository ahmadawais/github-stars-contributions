import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { batch, validateBatch, runBatch } from '../../commands/batch.js';
import { mockContributionsApi } from '../setup.js';
import { UnauthorizedError } from '../../utils/client.js';

vi.mock('../../utils/client.js', async importOriginal => {
	const actual = await importOriginal<typeof import('../../utils/client.js')>();
	return { ...actual, restClient: vi.fn(async () => mockContributionsApi) };
});

vi.mock('../../utils/token.js', () => ({
	getToken: vi.fn(async () => 'mock-token'),
	TOKEN_URL: 'https://stars.github.com/me/token/'
}));

vi.mock('../../utils/banner.js', () => ({
	banner: vi.fn()
}));

const item = (overrides: Record<string, unknown> = {}) => ({
	type: 'BLOGPOST',
	title: 'Post',
	description: 'A post',
	date: '2024-01-15',
	url: 'https://example.com/post',
	...overrides
});

const dir = mkdtempSync(join(tmpdir(), 'gsc-batch-'));
let fileCount = 0;
const writeJson = (value: unknown) => {
	const file = join(dir, `batch-${fileCount++}.json`);
	writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value));
	return file;
};

const output = () =>
	[...vi.mocked(console.log).mock.calls, ...vi.mocked(console.error).mock.calls].map(c => String(c[0])).join('\n');

describe('validateBatch', () => {
	it('accepts a valid array and builds API payloads', () => {
		const { items, errors } = validateBatch([item(), item({ clientId: 'post-2', private: true, type: 'video' })]);

		expect(errors).toEqual([]);
		expect(items).toHaveLength(2);
		expect(items[0].payload).toEqual({
			type: 'BLOGPOST',
			title: 'Post',
			description: 'A post',
			url: 'https://example.com/post',
			date: '2024-01-15T00:00:00.000Z'
		});
		expect(items[1]).toMatchObject({ index: 2, clientId: 'post-2', payload: { type: 'VIDEO', private: true } });
	});

	it('accepts the POST body shape { data: [...] }', () => {
		expect(validateBatch({ data: [item()] }).errors).toEqual([]);
	});

	it('rejects non-arrays and empty arrays', () => {
		expect(validateBatch({ foo: 1 }).errors[0]).toMatch(/JSON array/);
		expect(validateBatch([]).errors[0]).toMatch(/no contributions/);
	});

	it('reports every problem with its item number', () => {
		const { items, errors } = validateBatch([
			item({ type: 'VIDEO_PODCAST' }),
			item({ url: undefined }),
			item({ date: '15/01/2024', title: '' }),
			item({ private: 'yes' }),
			item({ clientId: 'bad id' }),
			'nope'
		]);

		expect(items).toHaveLength(0);
		expect(errors).toEqual(
			expect.arrayContaining([
				expect.stringMatching(/^#1: .*VIDEO or PODCAST/),
				expect.stringMatching(/^#2: URL is required/),
				expect.stringMatching(/^#3: title is required/),
				expect.stringMatching(/^#3: date must be YYYY-MM-DD/),
				expect.stringMatching(/^#4: private must be true or false/),
				expect.stringMatching(/^#5: clientId must be/),
				expect.stringMatching(/^#6: must be an object/)
			])
		);
	});

	it('rejects FORUM and unknown fields', () => {
		const { errors } = validateBatch([item({ type: 'FORUM' }), item({ client_id: 'x' })]);
		expect(errors[0]).toMatch(/Use OTHER/);
		expect(errors[1]).toMatch(/unknown field "client_id"/);
	});

	it('rejects duplicate client IDs', () => {
		const { errors } = validateBatch([item({ clientId: 'same' }), item({ clientId: 'same' })]);
		expect(errors).toEqual(['#2: clientId "same" is already used by #1']);
	});

	it('accepts externalId from `gsc list --json` as the client ID', () => {
		const { items, errors } = validateBatch([item({ id: 'srv-1', externalId: 'ext-1', private: false })]);
		expect(errors).toEqual([]);
		expect(items[0].clientId).toBe('ext-1');
	});

	it('refuses a server id without a client ID to avoid duplicates', () => {
		const { errors } = validateBatch([item({ id: 'srv-1', externalId: null })]);
		expect(errors[0]).toMatch(/cannot update a record by its server id/);
	});

	it('rejects clientId and externalId that differ', () => {
		const { errors } = validateBatch([item({ clientId: 'a', externalId: 'b' })]);
		expect(errors[0]).toMatch(/differ/);
	});
});

describe('runBatch', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('PUTs client-ID items one by one and POSTs the rest in chunks of 100', async () => {
		const raw = [
			item({ clientId: 'a' }),
			...Array.from({ length: 150 }, (_, i) => item({ title: `Post ${i}` })),
			item({ clientId: 'b', private: true })
		];
		const { items } = validateBatch(raw);

		mockContributionsApi.send.mockImplementation(async (path: string, init: RequestInit) => {
			if (init.method === 'PUT') {
				return { status: path === '/a' ? 201 : 200, data: { data: [{ id: `srv${path}` }] } };
			}
			const body = JSON.parse(String(init.body));
			return { status: 201, data: { data: body.data.map((_: unknown, i: number) => ({ id: `new-${i}` })) } };
		});

		const results = await runBatch(items);

		const calls = mockContributionsApi.send.mock.calls;
		const puts = calls.filter(([, init]) => init.method === 'PUT');
		const posts = calls.filter(([, init]) => init.method === 'POST');
		expect(puts.map(([path]) => path)).toEqual(['/a', '/b']);
		expect(posts).toHaveLength(2);
		expect(JSON.parse(posts[0][1].body).data).toHaveLength(100);
		expect(JSON.parse(posts[1][1].body).data).toHaveLength(50);
		expect(JSON.parse(puts[1][1].body).private).toBe(true);

		expect(results).toHaveLength(152);
		expect(results[0]).toMatchObject({ index: 1, status: 'created', method: 'PUT', id: 'srv/a' });
		expect(results[1]).toMatchObject({ index: 2, status: 'created', method: 'POST', id: 'new-0' });
		expect(results[151]).toMatchObject({ index: 152, status: 'updated', id: 'srv/b' });
	});

	it('sends nothing on a dry run', async () => {
		const { items } = validateBatch([item(), item({ clientId: 'a' })]);
		const results = await runBatch(items, { dryRun: true });

		expect(mockContributionsApi.send).not.toHaveBeenCalled();
		expect(results.map(r => [r.status, r.method])).toEqual([
			['planned', 'POST'],
			['planned', 'PUT']
		]);
	});

	it('records failures and keeps going', async () => {
		const { items } = validateBatch([item({ clientId: 'a' }), item({ clientId: 'b' }), item()]);
		mockContributionsApi.send
			.mockRejectedValueOnce(new Error('Please choose a type (400)'))
			.mockResolvedValueOnce({ status: 200, data: { data: [{ id: 'srv-b' }] } })
			.mockResolvedValueOnce({ status: 201, data: { data: [{ id: 'new-0' }] } });

		const results = await runBatch(items);

		expect(results.map(r => r.status)).toEqual(['failed', 'updated', 'created']);
		expect(results[0].error).toContain('Please choose a type');
	});

	it('reports progress: each request as it goes out, then each result', async () => {
		const { items } = validateBatch([item({ clientId: 'a' }), item(), item()]);
		mockContributionsApi.send
			.mockResolvedValueOnce({ status: 200, data: { data: [{ id: 'srv-a' }] } })
			.mockResolvedValueOnce({ status: 201, data: { data: [{ id: 'new-0' }, { id: 'new-1' }] } });
		const events: unknown[] = [];

		await runBatch(items, { onProgress: event => events.push(event) });

		expect(events).toEqual([
			{ kind: 'sending', indices: [1] },
			{ kind: 'result', result: expect.objectContaining({ index: 1, status: 'updated', id: 'srv-a' }) },
			{ kind: 'sending', indices: [2, 3] },
			{ kind: 'result', result: expect.objectContaining({ index: 2, status: 'created', id: 'new-0' }) },
			{ kind: 'result', result: expect.objectContaining({ index: 3, status: 'created', id: 'new-1' }) }
		]);
	});

	it('uses the plain spinner (never animated) without a progress callback', async () => {
		const ui = await import('../../ui/prompts.js');
		const { items } = validateBatch([item()]);
		await runBatch(items);
		expect(ui.spinner).toHaveBeenCalledWith('Saving 1 contribution...');
	});

	it('stops on 401', async () => {
		const { items } = validateBatch([item({ clientId: 'a' }), item({ clientId: 'b' })]);
		mockContributionsApi.send.mockRejectedValueOnce(new UnauthorizedError());

		await expect(runBatch(items)).rejects.toThrow(/regenerate/i);
		expect(mockContributionsApi.send).toHaveBeenCalledTimes(1);
	});
});

describe('batch command', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.spyOn(console, 'log').mockImplementation(() => {});
		vi.spyOn(console, 'error').mockImplementation(() => {});
		vi.spyOn(process, 'exit').mockImplementation(() => {
			throw new Error('process.exit');
		});
		mockContributionsApi.send.mockResolvedValue({ status: 201, data: { data: [{ id: 'new-0' }] } });
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('reads a file, sends it, and prints a per-item summary', async () => {
		await batch(writeJson([item({ title: 'Hello' })]), { interactive: false });

		expect(mockContributionsApi.send).toHaveBeenCalledTimes(1);
		expect(output()).toContain('Hello');
		expect(output()).toContain('1 created');
	});

	it('validates everything first and sends nothing when any item is invalid', async () => {
		const file = writeJson([item(), item({ type: 'VIDEO_PODCAST' })]);

		await expect(batch(file, { interactive: false })).rejects.toThrow('process.exit');

		expect(process.exit).toHaveBeenCalledWith(1);
		expect(mockContributionsApi.send).not.toHaveBeenCalled();
		expect(output()).toContain('Nothing was sent');
		expect(output()).toContain('#2');
	});

	it('does not send on --dry-run', async () => {
		await batch(writeJson([item(), item({ clientId: 'x' })]), { dryRun: true, interactive: false });

		expect(mockContributionsApi.send).not.toHaveBeenCalled();
		expect(output()).toContain('Dry run');
		expect(output()).toContain('PUT /x');
	});

	it('fails cleanly on invalid JSON', async () => {
		await expect(batch(writeJson('{not json'), { interactive: false })).rejects.toThrow('process.exit');
		expect(output()).toContain('as JSON');
	});

	it('exits 1 when any item fails', async () => {
		mockContributionsApi.send.mockRejectedValueOnce(new Error('Server error (500)'));

		await expect(batch(writeJson([item()]), { interactive: false })).rejects.toThrow('process.exit');

		expect(process.exit).toHaveBeenCalledWith(1);
		expect(output()).toContain('1 failed');
	});
});
