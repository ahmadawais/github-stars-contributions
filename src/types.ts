/**
 * Contribution types accepted by the GitHub Stars REST contributions API.
 * Docs: https://stars.github.com/me/token/
 */
export const CONTRIBUTION_TYPES = [
	'SPEAKING',
	'BLOGPOST',
	'ARTICLE_PUBLICATION',
	'HACKATHON',
	'OPEN_SOURCE_PROJECT',
	'VIDEO',
	'PODCAST',
	'EVENT_ORGANIZATION',
	'OTHER'
] as const;

export type ContributionType = (typeof CONTRIBUTION_TYPES)[number];

/**
 * Types the API no longer accepts on PUT/POST. Older records may still
 * come back from GET with these, so `gsc list` has to display them.
 */
export const LEGACY_CONTRIBUTION_TYPES = ['VIDEO_PODCAST', 'FORUM'] as const;

export type LegacyContributionType = (typeof LEGACY_CONTRIBUTION_TYPES)[number];

/** A contribution record as returned by the API. */
export interface Contribution {
	/** Server-generated ID. */
	id: string;
	/** Client-provided stable ID (only set for records created via PUT). */
	externalId?: string | null;
	type: ContributionType | LegacyContributionType | string;
	title: string;
	description: string;
	url?: string;
	date: string;
	private?: boolean;
}

/** The body sent to PUT and POST. */
export interface ContributionPayload {
	type: ContributionType;
	title: string;
	description: string;
	url: string;
	date: string;
	private?: boolean;
}

export interface AddOptions {
	type?: string;
	url?: string;
	date?: string;
	title?: string;
	description?: string;
	clientId?: string;
	private?: boolean;
	public?: boolean;
	interactive?: boolean;
	/** False with --no-animation. */
	animation?: boolean;
}

export interface ListOptions {
	interactive?: boolean;
	json?: boolean;
	/** False with --no-animation. */
	animation?: boolean;
}

export interface BatchOptions {
	dryRun?: boolean;
	interactive?: boolean;
	/** False with --no-animation. */
	animation?: boolean;
}

export interface StatsOptions {
	/** Year to review (YYYY). Defaults to the current year. */
	year?: string;
	interactive?: boolean;
	json?: boolean;
	/** False with --no-animation. */
	animation?: boolean;
}
