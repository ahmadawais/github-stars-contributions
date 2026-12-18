import chalk from 'chalk';
import * as ui from '../ui/prompts.js';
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
		const replace = await ui.confirm({
			message: 'Enter a new token now?',
			initialValue: true,
			output: process.stderr
		});

		if (replace) {
			await promptForToken();
			console.log(chalk.green('✓ Token saved. Run the command again.'));
		}
	}

	process.exit(1);
};
