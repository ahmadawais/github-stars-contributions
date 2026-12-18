import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as clack from '@clack/prompts';
import { login, logout } from '../../commands/auth.js';
import { mockConfig } from '../setup.js';

describe('login / logout', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.spyOn(console, 'log').mockImplementation(() => {});
		vi.spyOn(clack, 'isCancel').mockReturnValue(false);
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
		vi.spyOn(clack, 'confirm').mockResolvedValue(false);
		vi.spyOn(clack, 'password').mockResolvedValue('new-token');

		await login();

		expect(mockConfig.set).toHaveBeenCalledWith('GitHubStarsContributionsToken', 'new-token');
	});
});
