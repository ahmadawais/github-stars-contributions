import { getToken } from './token.js';

const REST_ENDPOINT = 'https://stars.github.com/api/contributions';

/**
 * REST contributions API client.
 * Docs: https://stars.github.com/me/token/
 */
export interface ContributionsApi {
	request<T>(path: string, init?: RequestInit): Promise<T>;
}

export const restClient = async (): Promise<ContributionsApi> => {
	const token = await getToken();

	return {
		request: async <T>(path: string, init: RequestInit = {}): Promise<T> => {
			const response = await fetch(`${REST_ENDPOINT}${path}`, {
				...init,
				headers: {
					authorization: `Bearer ${token}`,
					...(init.body ? { 'content-type': 'application/json' } : {}),
					...(init.headers ?? {})
				}
			});

			if (!response.ok) {
				let message = `Request failed with status ${response.status}`;
				try {
					const body = (await response.json()) as { message?: string };
					if (body.message) message = body.message;
				} catch {
					// ignore non-JSON error bodies
				}
				throw new Error(message);
			}

			if (response.status === 204) return undefined as T;
			return (await response.json()) as T;
		}
	};
};
