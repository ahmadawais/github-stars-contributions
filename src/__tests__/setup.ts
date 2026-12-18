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

// The CLI's prompts (built on tui). Tests answer them with mockResolvedValue; null = canceled.
// src/__tests__/ui/prompts.test.ts tests the real module.
vi.mock('../ui/prompts.js', () => ({
	text: vi.fn(),
	select: vi.fn(),
	confirm: vi.fn(),
	password: vi.fn(),
	spinner: vi.fn(() => ({ update: vi.fn(), succeed: vi.fn(), fail: vi.fn(), stop: vi.fn() })),
	intro: vi.fn(),
	outro: vi.fn(),
	info: vi.fn(),
	warn: vi.fn(),
	note: vi.fn(),
	cancel: vi.fn(),
	setRichStyle: vi.fn()
}));

// Safety net: tests must never reach the live GitHub Stars API.
// Individual tests stub fetch with their own mock responses.
vi.stubGlobal(
	'fetch',
	vi.fn(async (url: string) => {
		throw new Error(`Unmocked fetch in tests: ${url}`);
	})
);
