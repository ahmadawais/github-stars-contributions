import { vi } from 'vitest';

export const mockConfig = {
	get: vi.fn(),
	set: vi.fn(),
	delete: vi.fn()
};

export const mockContributionsApi = {
	request: vi.fn(),
	send: vi.fn()
};

vi.mock('conf', () => ({
	default: vi.fn(() => mockConfig)
}));

vi.mock('open', () => ({
	default: vi.fn()
}));

vi.mock('ora', () => ({
	default: vi.fn(() => ({
		start: vi.fn().mockReturnThis(),
		succeed: vi.fn().mockReturnThis(),
		fail: vi.fn().mockReturnThis(),
		stop: vi.fn().mockReturnThis()
	}))
}));

vi.mock('@clack/prompts', () => ({
	intro: vi.fn(),
	outro: vi.fn(),
	cancel: vi.fn(),
	isCancel: vi.fn(() => false),
	note: vi.fn(),
	log: {
		info: vi.fn(),
		warn: vi.fn(),
		error: vi.fn()
	},
	select: vi.fn(),
	text: vi.fn(),
	password: vi.fn(),
	confirm: vi.fn()
}));

// Safety net: tests must never reach the live GitHub Stars API.
// Individual tests stub fetch with their own mock responses.
vi.stubGlobal(
	'fetch',
	vi.fn(async (url: string) => {
		throw new Error(`Unmocked fetch in tests: ${url}`);
	})
);
