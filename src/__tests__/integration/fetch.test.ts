/**
 * End to end through the real REST client with a mocked fetch:
 * checks the exact requests the CLI would send to the API.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { add } from '../../commands/add.js';
import { batch } from '../../commands/batch.js';
import { list } from '../../commands/list.js';
import { mkdtempSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

vi.mock('../../utils/token.js', () => ({
	getToken: vi.fn(async () => 'fake-test-token'),
	TOKEN_URL: 'https://stars.github.com/me/token/'
}));

vi.mock('../../utils/banner.js', () => ({ banner: vi.fn() }));

const API = 'https://stars.github.com/api/contributions';

const respond = (status: number, body: unknown) => ({ ok: status < 400, status, json: async () => body }) as Response;

const calls = () =>
	vi.mocked(fetch).mock.calls.map(([url, init]) => ({
		url,
		method: (init as RequestInit)?.method ?? 'GET',
		body: (init as RequestInit)?.body ? JSON.parse(String((init as RequestInit).body)) : undefined
	}));

describe('requests sent to the contributions API (mocked fetch)', () => {
	beforeEach(() => {
		vi.stubGlobal('fetch', vi.fn());
		vi.spyOn(console, 'log').mockImplementation(() => {});
		vi.spyOn(console, 'error').mockImplementation(() => {});
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('gsc add -c ... --private sends PUT /{client-id} matching the documented body', async () => {
		vi.mocked(fetch).mockResolvedValue(respond(201, { data: [{ id: 'srv-1', externalId: 'my-client-id' }] }));

		await add({
			type: 'SPEAKING',
			title: 'Speaking 1',
			description: 'description',
			date: '1967-01-01',
			url: 'http://www.example.com',
			clientId: 'my-client-id',
			private: false,
			public: true,
			interactive: false
		});

		expect(calls()).toEqual([
			{
				url: `${API}/my-client-id`,
				method: 'PUT',
				body: {
					description: 'description',
					date: '1967-01-01T00:00:00.000Z',
					type: 'SPEAKING',
					url: 'http://www.example.com',
					title: 'Speaking 1',
					private: false
				}
			}
		]);
	});

	it('gsc batch sends POST { data: [...] } matching the documented body', async () => {
		vi.mocked(fetch).mockResolvedValue(respond(201, { data: [{ id: 'a' }, { id: 'b' }] }));
		const dir = mkdtempSync(join(tmpdir(), 'gsc-int-'));
		const file = join(dir, 'batch.json');
		writeFileSync(
			file,
			JSON.stringify([
				{
					description: 'description',
					date: '1967-01-01',
					type: 'SPEAKING',
					url: 'http://www.example.com',
					title: 'Speaking 1'
				},
				{
					description: 'description',
					date: '1967-01-02',
					type: 'BLOGPOST',
					url: 'http://www.example.com',
					title: 'Blog Post 1',
					private: true
				}
			])
		);

		await batch(file, { interactive: false });

		expect(calls()).toEqual([
			{
				url: API,
				method: 'POST',
				body: {
					data: [
						{
							description: 'description',
							date: '1967-01-01T00:00:00.000Z',
							type: 'SPEAKING',
							url: 'http://www.example.com',
							title: 'Speaking 1'
						},
						{
							description: 'description',
							date: '1967-01-02T00:00:00.000Z',
							type: 'BLOGPOST',
							url: 'http://www.example.com',
							title: 'Blog Post 1',
							private: true
						}
					]
				}
			}
		]);
	});

	it('gsc list --json GETs every page', async () => {
		vi.mocked(fetch)
			.mockResolvedValueOnce(
				respond(200, {
					data: [{ id: '1', type: 'VIDEO_PODCAST' }],
					pagination: { page: 1, limit: 10, total: 2, totalPages: 2 }
				})
			)
			.mockResolvedValueOnce(
				respond(200, {
					data: [{ id: '2', type: 'PODCAST' }],
					pagination: { page: 2, limit: 10, total: 2, totalPages: 2 }
				})
			);

		await list({ json: true });

		expect(calls().map(c => `${c.method} ${c.url}`)).toEqual([`GET ${API}?page=1`, `GET ${API}?page=2`]);
		expect(JSON.parse(String(vi.mocked(console.log).mock.calls[0][0]))).toHaveLength(2);
	});
});
