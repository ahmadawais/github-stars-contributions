import { describe, it, expect, vi, beforeEach } from 'vitest';
import { restClient, ApiError, UnauthorizedError } from '../../utils/client.js';

vi.mock('../../utils/token.js', () => ({
	getToken: vi.fn(async () => 'test-token-123'),
	TOKEN_URL: 'https://stars.github.com/me/token/'
}));

const respond = (status: number, body?: unknown) =>
	({
		ok: status >= 200 && status < 300,
		status,
		json: async () => {
			if (body === undefined) throw new Error('no body');
			return body;
		}
	}) as Response;

describe('REST client', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.stubGlobal('fetch', vi.fn());
	});

	it('creates a REST client', async () => {
		const client = await restClient();

		expect(client.request).toBeDefined();
		expect(client.send).toBeDefined();
	});

	it('sends the Bearer token and JSON headers', async () => {
		vi.mocked(fetch).mockResolvedValue(respond(201, { data: [] }));

		const client = await restClient();
		await client.request('', { method: 'POST', body: '{}' });

		expect(fetch).toHaveBeenCalledWith(
			'https://stars.github.com/api/contributions',
			expect.objectContaining({
				method: 'POST',
				headers: expect.objectContaining({
					authorization: 'Bearer test-token-123',
					'content-type': 'application/json'
				})
			})
		);
	});

	it('does not send a content-type on GET', async () => {
		vi.mocked(fetch).mockResolvedValue(respond(200, { data: [] }));

		const client = await restClient();
		await client.request('?page=2');

		const [url, init] = vi.mocked(fetch).mock.calls[0];
		expect(url).toBe('https://stars.github.com/api/contributions?page=2');
		expect((init as RequestInit).headers).not.toHaveProperty('content-type');
	});

	it('returns the status from send (PUT 201 created vs 200 updated)', async () => {
		vi.mocked(fetch)
			.mockResolvedValueOnce(respond(201, { data: [{ id: 'a' }] }))
			.mockResolvedValueOnce(respond(200, { data: [{ id: 'a' }] }));

		const client = await restClient();
		const created = await client.send('/x', { method: 'PUT', body: '{}' });
		const updated = await client.send('/x', { method: 'PUT', body: '{}' });

		expect(created.status).toBe(201);
		expect(updated.status).toBe(200);
		expect(updated.data).toEqual({ data: [{ id: 'a' }] });
	});

	it('throws UnauthorizedError on 401 pointing to the token page', async () => {
		vi.mocked(fetch).mockResolvedValue(respond(401, { message: 'Unauthorized' }));

		const client = await restClient();
		const error: any = await client.request('').catch((e: any) => e);

		expect(error).toBeInstanceOf(UnauthorizedError);
		expect(error.status).toBe(401);
		expect(error.message).toContain('https://stars.github.com/me/token/');
		expect(error.message).toContain('gsc login');
		expect(error.message).not.toContain('test-token-123');
	});

	it('uses the server message on 400', async () => {
		vi.mocked(fetch).mockResolvedValue(respond(400, { message: 'Please choose a type' }));

		const client = await restClient();
		const error: any = await client.request('', { method: 'POST', body: '{}' }).catch((e: any) => e);

		expect(error).toBeInstanceOf(ApiError);
		expect(error.status).toBe(400);
		expect(error.message).toBe('Please choose a type (400)');
	});

	it('explains 403 and 500 without a JSON body', async () => {
		vi.mocked(fetch).mockResolvedValueOnce(respond(403)).mockResolvedValueOnce(respond(500));

		const client = await restClient();

		await expect(client.request('')).rejects.toThrow(/Forbidden/);
		await expect(client.request('')).rejects.toThrow(/server error/);
	});

	it('handles 204 with no body', async () => {
		vi.mocked(fetch).mockResolvedValue(respond(204));

		const client = await restClient();
		await expect(client.send('')).resolves.toEqual({ status: 204, data: undefined });
	});
});
