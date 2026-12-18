import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { stats } from '../../commands/stats.js';
import { mockContributionsApi } from '../setup.js';
import * as ui from '../../ui/prompts.js';

vi.mock('../../utils/client.js', () => ({
	restClient: vi.fn(async () => mockContributionsApi)
}));

vi.mock('../../utils/token.js', () => ({
	getToken: vi.fn(async () => 'mock-token'),
	hasToken: vi.fn(() => true)
}));

vi.mock('../../utils/banner.js', () => ({
	banner: vi.fn()
}));

const strip = (value: string) => value.replace(/\x1b\[[0-9;]*m/g, '');

const page = {
	data: [
		{ id: '1', type: 'SPEAKING', title: 'Keynote', description: '', date: '2026-05-10T00:00:00.000Z' },
		{ id: '2', type: 'BLOGPOST', title: 'Post', description: '', date: '2025-09-01T00:00:00.000Z', private: true }
	],
	pagination: { limit: 10, page: 1, total: 2, totalPages: 1 }
};

const printed = () =>
	vi
		.mocked(console.log)
		.mock.calls.map(call => strip(String(call[0] ?? '')))
		.join('\n');

describe('stats command', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.spyOn(console, 'log').mockImplementation(() => {});
		vi.spyOn(console, 'error').mockImplementation(() => {});
		vi.spyOn(process, 'exit').mockImplementation(() => {
			throw new Error('process.exit');
		});
		mockContributionsApi.request.mockResolvedValue(page);
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('--json prints only the stats as JSON (GET only)', async () => {
		await stats({ json: true, year: '2026' });
		expect(console.log).toHaveBeenCalledTimes(1);
		const output = JSON.parse(String(vi.mocked(console.log).mock.calls[0][0]));
		expect(output).toMatchObject({ total: 2, private: 1, year: { year: 2026, total: 1 } });
		expect(mockContributionsApi.request).toHaveBeenCalledWith('?page=1');
		expect(mockContributionsApi.send).not.toHaveBeenCalled();
		expect(ui.intro).not.toHaveBeenCalled();
	});

	it('-x prints the plain review without a banner or animation', async () => {
		const { banner } = await import('../../utils/banner.js');
		await stats({ interactive: false, year: '2025' });
		expect(banner).not.toHaveBeenCalled();
		expect(ui.spinner).toHaveBeenCalledWith('Fetching contributions...', { animate: false });
		expect(printed()).toContain('Year in review 2025');
		expect(printed()).toContain('1 contribution in 2025 · 2 all time · 1 private');
	});

	it('interactive without a TTY shows the banner and the plain review', async () => {
		const { banner } = await import('../../utils/banner.js');
		await stats({ year: '2026' });
		expect(banner).toHaveBeenCalled();
		expect(ui.intro).toHaveBeenCalledWith('YEAR IN REVIEW');
		expect(printed()).toContain('Busiest month   May (1)');
	});

	it('rejects a bad year', async () => {
		await expect(stats({ interactive: false, year: '26' })).rejects.toThrow('process.exit');
		expect(console.error).toHaveBeenCalledWith(expect.stringContaining('Invalid year'));
		expect(mockContributionsApi.request).not.toHaveBeenCalled();
	});
});
