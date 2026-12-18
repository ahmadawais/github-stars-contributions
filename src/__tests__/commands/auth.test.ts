import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as ui from '../../ui/prompts.js';
import { login, logout } from '../../commands/auth.js';
import { mockConfig } from '../setup.js';

describe('login / logout', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.spyOn(console, 'log').mockImplementation(() => {});
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('logout deletes the stored token', async () => {
		mockConfig.get.mockReturnValue('old-token');
		await logout();
		expect(mockConfig.delete).toHaveBeenCalledWith('GitHubStarsContributionsToken');
	});

	it('logout does nothing when no token is stored', async () => {
		mockConfig.get.mockReturnValue(undefined);
		await logout();
		expect(mockConfig.delete).not.toHaveBeenCalled();
	});

	it('logout never prints the token', async () => {
		mockConfig.get.mockReturnValue('secret-token-value');
		await logout();
		const printed = vi.mocked(console.log).mock.calls.flat().join(' ');
		expect(printed).not.toContain('secret-token-value');
	});

	it('login replaces the stored token', async () => {
		mockConfig.get.mockReturnValue('old-token');
		vi.mocked(ui.confirm).mockResolvedValue(false);
		vi.mocked(ui.password).mockResolvedValue('new-token');

		await login();

		expect(mockConfig.set).toHaveBeenCalledWith('GitHubStarsContributionsToken', 'new-token');
	});
});
