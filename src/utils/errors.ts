import * as clack from '@clack/prompts';
import chalk from 'chalk';
import { UnauthorizedError } from './client.js';
import { promptForToken } from './token.js';

/**
 * Print an error from a command and exit 1.
 * On 401 in a terminal, offer to replace the stored token right away.
 */
export const handleCommandError = async (error: unknown, { canPrompt }: { canPrompt: boolean }) => {
	const message = error instanceof Error ? error.message : String(error);
	console.error(chalk.red(`Error: ${message}`));

	if (error instanceof UnauthorizedError && canPrompt) {
		const replace = await clack.confirm({
			message: 'Enter a new token now?',
			initialValue: true
		});

		if (!clack.isCancel(replace) && replace) {
			await promptForToken();
			console.log(chalk.green('✓ Token saved. Run the command again.'));
		}
	}

	process.exit(1);
};
