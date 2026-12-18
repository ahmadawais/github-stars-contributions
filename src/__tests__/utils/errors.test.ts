import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as clack from '@clack/prompts';
import { handleCommandError } from '../../utils/errors.js';
import { ApiError, UnauthorizedError } from '../../utils/client.js';
import { mockConfig } from '../setup.js';

describe('handleCommandError', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.spyOn(console, 'error').mockImplementation(() => {});
		vi.spyOn(console, 'log').mockImplementation(() => {});
		vi.spyOn(clack, 'isCancel').mockReturnValue(false);
		vi.spyOn(process, 'exit').mockImplementation(() => {
			throw new Error('process.exit');
		});
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('prints the message and exits 1', async () => {
		await expect(
			handleCommandError(new ApiError(400, 'Please choose a type (400)'), { canPrompt: true })
		).rejects.toThrow('process.exit');
		expect(console.error).toHaveBeenCalledWith(expect.stringContaining('Please choose a type'));
		expect(process.exit).toHaveBeenCalledWith(1);
		expect(clack.confirm).not.toHaveBeenCalled();
	});

	it('on 401 offers to enter a new token and stores it', async () => {
		vi.spyOn(clack, 'confirm').mockResolvedValueOnce(true).mockResolvedValueOnce(false);
		vi.spyOn(clack, 'password').mockResolvedValue('new-token');

		await expect(handleCommandError(new UnauthorizedError(), { canPrompt: true })).rejects.toThrow('process.exit');

		expect(console.error).toHaveBeenCalledWith(expect.stringContaining('stars.github.com/me/token'));
		expect(mockConfig.set).toHaveBeenCalledWith('GitHubStarsContributionsToken', 'new-token');
	});

	it('on 401 keeps the stored token when the user declines', async () => {
		vi.spyOn(clack, 'confirm').mockResolvedValueOnce(false);

		await expect(handleCommandError(new UnauthorizedError(), { canPrompt: true })).rejects.toThrow('process.exit');

		expect(mockConfig.set).not.toHaveBeenCalled();
		expect(mockConfig.delete).not.toHaveBeenCalled();
	});

	it('on 401 without a terminal only prints the hint', async () => {
		const confirm = vi.spyOn(clack, 'confirm');

		await expect(handleCommandError(new UnauthorizedError(), { canPrompt: false })).rejects.toThrow('process.exit');

		expect(confirm).not.toHaveBeenCalled();
		expect(console.error).toHaveBeenCalledWith(expect.stringContaining('gsc login'));
	});
});
