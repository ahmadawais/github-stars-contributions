import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as ui from '../../ui/prompts.js';
import { handleCommandError } from '../../utils/errors.js';
import { ApiError, UnauthorizedError } from '../../utils/client.js';
import { mockConfig } from '../setup.js';

describe('handleCommandError', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.spyOn(console, 'error').mockImplementation(() => {});
		vi.spyOn(console, 'log').mockImplementation(() => {});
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
		expect(ui.confirm).not.toHaveBeenCalled();
	});

	it('on 401 offers to enter a new token and stores it', async () => {
		vi.mocked(ui.confirm).mockResolvedValueOnce(true).mockResolvedValueOnce(false);
		vi.mocked(ui.password).mockResolvedValue('new-token');

		await expect(handleCommandError(new UnauthorizedError(), { canPrompt: true })).rejects.toThrow('process.exit');

		expect(console.error).toHaveBeenCalledWith(expect.stringContaining('stars.github.com/me/token'));
		expect(mockConfig.set).toHaveBeenCalledWith('GitHubStarsContributionsToken', 'new-token');
	});

	it('on 401 asks on stderr, so stdout stays clean', async () => {
		vi.mocked(ui.confirm).mockResolvedValueOnce(false);
		await expect(handleCommandError(new UnauthorizedError(), { canPrompt: true })).rejects.toThrow('process.exit');
		expect(ui.confirm).toHaveBeenCalledWith(
			expect.objectContaining({ initialValue: true, output: process.stderr })
		);
	});

	it('on 401 treats a canceled question (null) as no', async () => {
		vi.mocked(ui.confirm).mockResolvedValueOnce(null);
		await expect(handleCommandError(new UnauthorizedError(), { canPrompt: true })).rejects.toThrow('process.exit');
		expect(ui.password).not.toHaveBeenCalled();
		expect(process.exit).toHaveBeenCalledWith(1);
	});

	it('on 401 keeps the stored token when the user declines', async () => {
		vi.mocked(ui.confirm).mockResolvedValueOnce(false);

		await expect(handleCommandError(new UnauthorizedError(), { canPrompt: true })).rejects.toThrow('process.exit');

		expect(mockConfig.set).not.toHaveBeenCalled();
		expect(mockConfig.delete).not.toHaveBeenCalled();
	});

	it('on 401 without a terminal only prints the hint', async () => {
		const confirm = vi.mocked(ui.confirm);

		await expect(handleCommandError(new UnauthorizedError(), { canPrompt: false })).rejects.toThrow('process.exit');

		expect(confirm).not.toHaveBeenCalled();
		expect(console.error).toHaveBeenCalledWith(expect.stringContaining('gsc login'));
	});
});
