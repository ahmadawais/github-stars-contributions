import { getToken, TOKEN_URL } from './token.js';

export const REST_ENDPOINT = 'https://stars.github.com/api/contributions';

/** An error response from the contributions API (400/401/403/500). */
export class ApiError extends Error {
	status: number;

	constructor(status: number, message: string) {
		super(message);
		this.name = 'ApiError';
		this.status = status;
	}
}

/** The stored token was rejected (401). */
export class UnauthorizedError extends ApiError {
	constructor(serverMessage?: string) {
		super(
			401,
			`Your GitHub Stars token was rejected (401${serverMessage ? `: ${serverMessage}` : ''}). ` +
				`Regenerate it at ${TOKEN_URL} and run \`gsc login\` to save the new one.`
		);
		this.name = 'UnauthorizedError';
	}
}

const describeStatus = (status: number): string => {
	if (status === 400) return 'Bad request';
	if (status === 403) return 'Forbidden: your account is not allowed to access contributions';
	if (status >= 500) return 'GitHub Stars server error, try again later';
	return `Request failed with status ${status}`;
};

export interface ApiResponse<T> {
	status: number;
	data: T;
}

/**
 * REST contributions API client.
 * Docs: https://stars.github.com/me/token/
 */
export interface ContributionsApi {
	/** Returns the parsed JSON body. */
	request<T>(path: string, init?: RequestInit): Promise<T>;
	/** Returns the HTTP status with the parsed JSON body (PUT: 201 created, 200 updated). */
	send<T>(path: string, init?: RequestInit): Promise<ApiResponse<T>>;
}

export const restClient = async (): Promise<ContributionsApi> => {
	const token = await getToken();

	const send = async <T>(path: string, init: RequestInit = {}): Promise<ApiResponse<T>> => {
		const response = await fetch(`${REST_ENDPOINT}${path}`, {
			...init,
			headers: {
				authorization: `Bearer ${token}`,
				...(init.body ? { 'content-type': 'application/json' } : {}),
				...(init.headers ?? {})
			}
		});

		if (!response.ok) {
			let serverMessage: string | undefined;
			try {
				const body = (await response.json()) as { message?: string };
				if (body?.message) serverMessage = body.message;
			} catch {
				// ignore non-JSON error bodies
			}

			if (response.status === 401) throw new UnauthorizedError(serverMessage);

			throw new ApiError(
				response.status,
				serverMessage ? `${serverMessage} (${response.status})` : describeStatus(response.status)
			);
		}

		if (response.status === 204) return { status: response.status, data: undefined as T };
		return { status: response.status, data: (await response.json()) as T };
	};

	return {
		send,
		request: async <T>(path: string, init: RequestInit = {}): Promise<T> => (await send<T>(path, init)).data
	};
};
