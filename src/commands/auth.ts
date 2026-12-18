import chalk from 'chalk';
import * as ui from '../ui/prompts.js';
import { clearToken, hasToken, promptForToken, TOKEN_URL } from '../utils/token.js';

/** `gsc login`: replace the stored token with a new one. */
export const login = async () => {
	ui.intro('LOGIN');
	if (hasToken()) {
		ui.info('A token is already stored. The one you enter now replaces it.');
	}
	await promptForToken();
	ui.outro(chalk.green('✓ Token saved.'));
};

/** `gsc logout`: forget the stored token. */
export const logout = async () => {
	if (!hasToken()) {
		console.log(chalk.dim('No token stored. Nothing to do.'));
		return;
	}
	clearToken();
	console.log(chalk.green('✓ Token removed from this machine.'));
	console.log(chalk.dim(`Run \`gsc login\` or any command to enter a new one. Tokens live at ${TOKEN_URL}`));
};
