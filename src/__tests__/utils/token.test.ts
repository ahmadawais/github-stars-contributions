import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getToken } from '../../utils/token.js';
import { mockConfig } from '../setup.js';
import * as ui from '../../ui/prompts.js';

describe('getToken utility', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('should return existing token from config', async () => {
		mockConfig.get.mockReturnValue('existing-token');

		const token = await getToken();

		expect(token).toBe('existing-token');
		expect(mockConfig.get).toHaveBeenCalledWith('GitHubStarsContributionsToken');
	});

	it('exits 0 when the token prompt is canceled', async () => {
		mockConfig.get.mockReturnValue(undefined);
		vi.mocked(ui.confirm).mockResolvedValue(false);
		vi.mocked(ui.password).mockResolvedValue(null);
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const exit = vi.spyOn(process, 'exit').mockImplementation(() => {
			throw new Error('process.exit');
		});

		await expect(getToken()).rejects.toThrow('process.exit');
		expect(exit).toHaveBeenCalledWith(0);
		expect(mockConfig.set).not.toHaveBeenCalled();
		exit.mockRestore();
	});

	it('asks for the token as a password, without printing it', async () => {
		mockConfig.get.mockReturnValue(undefined);
		vi.mocked(ui.confirm).mockResolvedValue(false);
		vi.mocked(ui.password).mockResolvedValue('super-secret');
		const log = vi.spyOn(console, 'log').mockImplementation(() => {});
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});

		await getToken();

		const validate = vi.mocked(ui.password).mock.calls[0][0].validate!;
		expect(validate('  ')).toMatch(/required/);
		expect(validate('abc')).toBeUndefined();
		const printed = [...log.mock.calls, ...error.mock.calls].flat().join(' ');
		expect(printed).not.toContain('super-secret');
		log.mockRestore();
		error.mockRestore();
	});

	it('should prompt for new token if not exists', async () => {
		mockConfig.get.mockReturnValue(undefined);
		vi.mocked(ui.confirm).mockResolvedValue(false);
		vi.mocked(ui.password).mockResolvedValue('new-token');

		const token = await getToken();

		expect(token).toBe('new-token');
		expect(mockConfig.set).toHaveBeenCalledWith('GitHubStarsContributionsToken', 'new-token');
	});

	it('should handle cancellation during token setup', async () => {
		mockConfig.get.mockReturnValue(undefined);
		vi.mocked(ui.confirm).mockResolvedValue(null);
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const processExitSpy = vi.spyOn(process, 'exit').mockImplementation(() => {
			throw new Error('process.exit');
		});

		await expect(getToken()).rejects.toThrow('process.exit');
		expect(processExitSpy).toHaveBeenCalledWith(0);

		processExitSpy.mockRestore();
	});
});

describe('token storage helpers', () => {
	beforeEach(() => {
		vi.restoreAllMocks();
		vi.clearAllMocks();
	});

	it('clearToken removes only the stored token', async () => {
		const { clearToken } = await import('../../utils/token.js');
		clearToken();
		expect(mockConfig.delete).toHaveBeenCalledWith('GitHubStarsContributionsToken');
	});

	it('hasToken reflects the stored value', async () => {
		const { hasToken } = await import('../../utils/token.js');
		mockConfig.get.mockReturnValueOnce('x');
		expect(hasToken()).toBe(true);
		mockConfig.get.mockReturnValueOnce(undefined);
		expect(hasToken()).toBe(false);
	});

	it('promptForToken trims and stores the new token', async () => {
		const { promptForToken } = await import('../../utils/token.js');
		vi.mocked(ui.confirm).mockResolvedValue(false);
		vi.mocked(ui.password).mockResolvedValue('  fresh-token  ');

		await expect(promptForToken()).resolves.toBe('fresh-token');
		expect(mockConfig.set).toHaveBeenCalledWith('GitHubStarsContributionsToken', 'fresh-token');
	});
});
