import { CONTRIBUTION_TYPES, LEGACY_CONTRIBUTION_TYPES } from '../types.js';
import type { Contribution, ContributionPayload, ContributionType } from '../types.js';

export const CLIENT_ID_PATTERN = /^[a-zA-Z0-9._:-]{1,255}$/;

export const CLIENT_ID_RULES = '1-255 characters using letters, numbers, periods, underscores, hyphens, or colons';

export const isContributionType = (value: string): value is ContributionType =>
	(CONTRIBUTION_TYPES as readonly string[]).includes(value);

export const isLegacyType = (value: string): boolean =>
	(LEGACY_CONTRIBUTION_TYPES as readonly string[]).includes(value);

export type TypeCheck = { ok: true; type: ContributionType } | { ok: false; legacy: boolean; error: string };

/**
 * Check a type given on the command line or in a batch file.
 * Case-insensitive. Legacy types fail with a hint about what to use instead.
 */
export const checkType = (input: unknown): TypeCheck => {
	if (typeof input !== 'string' || !input.trim()) {
		return { ok: false, legacy: false, error: `type is required. Use one of: ${CONTRIBUTION_TYPES.join(', ')}` };
	}

	const value = input.trim().toUpperCase();

	if (isContributionType(value)) return { ok: true, type: value };

	if (value === 'VIDEO_PODCAST') {
		return {
			ok: false,
			legacy: true,
			error: 'type VIDEO_PODCAST was split and is no longer accepted by the API. Use VIDEO or PODCAST instead'
		};
	}

	if (value === 'FORUM') {
		return {
			ok: false,
			legacy: true,
			error: 'type FORUM is no longer accepted by the API. Use OTHER instead'
		};
	}

	return {
		ok: false,
		legacy: false,
		error: `Invalid type "${input}". Must be one of: ${CONTRIBUTION_TYPES.join(', ')}`
	};
};

export const isValidClientId = (value: unknown): value is string =>
	typeof value === 'string' && CLIENT_ID_PATTERN.test(value);

/** Returns an error message, or undefined when the URL is a valid http(s) URL. */
export const checkUrl = (value: unknown): string | undefined => {
	if (typeof value !== 'string' || !value.trim()) {
		return 'URL is required. The GitHub Stars API needs a link for every contribution (the talk, post, video, repo, or event page)';
	}

	try {
		const url = new URL(value.trim());
		if (url.protocol !== 'http:' && url.protocol !== 'https:') {
			return 'URL must start with http:// or https://';
		}
	} catch {
		return 'URL must be a full link starting with http:// or https://';
	}

	return undefined;
};

/**
 * Turn YYYY-MM-DD (or a full ISO timestamp) into the ISO string the API expects.
 * Returns undefined for anything that is not a real date.
 */
export const toApiDate = (value: unknown): string | undefined => {
	if (typeof value !== 'string') return undefined;
	const trimmed = value.trim();

	const dayOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
	if (dayOnly) {
		const date = new Date(`${trimmed}T00:00:00.000Z`);
		if (Number.isNaN(date.getTime())) return undefined;
		// Reject dates that roll over, e.g. 2024-02-31.
		if (date.toISOString().slice(0, 10) !== trimmed) return undefined;
		return date.toISOString();
	}

	if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
		const date = new Date(trimmed);
		if (Number.isNaN(date.getTime())) return undefined;
		return date.toISOString();
	}

	return undefined;
};

export interface PayloadInput {
	type: ContributionType;
	title: string;
	description: string;
	url: string;
	date: string;
	/** Leave undefined to omit `private` (new = public, update = keep visibility). */
	private?: boolean;
}

export const buildPayload = (input: PayloadInput): ContributionPayload => {
	const date = toApiDate(input.date);
	if (!date) throw new Error(`Invalid date "${input.date}". Use YYYY-MM-DD`);

	const payload: ContributionPayload = {
		type: input.type,
		title: input.title.trim(),
		description: input.description.trim(),
		url: input.url.trim(),
		date
	};

	if (typeof input.private === 'boolean') payload.private = input.private;

	return payload;
};

/**
 * Successful responses put records inside `data`. Accept an array, a single
 * record, or a bare record so a small shape change on the server does not
 * break the CLI.
 */
export const recordsFrom = (body: unknown): Contribution[] => {
	if (!body || typeof body !== 'object') return [];
	const data = (body as { data?: unknown }).data;
	if (Array.isArray(data)) return data as Contribution[];
	if (data && typeof data === 'object') return [data as Contribution];
	if ('id' in (body as object)) return [body as Contribution];
	return [];
};
