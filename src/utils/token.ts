import Conf from 'conf';
import open from 'open';
import chalk from 'chalk';
import * as ui from '../ui/prompts.js';

export const TOKEN_URL = 'https://stars.github.com/me/token/';
const TOKEN_KEY = 'GitHubStarsContributionsToken';

const config = new Conf({ projectName: 'github-stars-contributions' });

export const hasToken = (): boolean => Boolean(config.get(TOKEN_KEY));

/** Forget the stored token. The next command asks for a new one. */
export const clearToken = (): void => {
	config.delete(TOKEN_KEY);
};

/** Ask for a token and store it. Never prints the token. */
export const promptForToken = async (): Promise<string> => {
	// Token prompts draw on stderr, so a first run of `gsc list --json` keeps stdout clean.
	const shouldOpen = await ui.confirm({
		message: 'Open GitHub Stars to copy your token?',
		output: process.stderr
	});

	if (shouldOpen === null) {
		console.error('Operation cancelled.');
		process.exit(0);
	}

	if (shouldOpen) {
		await open(TOKEN_URL);
	}

	const tokenInput = await ui.password({
		message: `Enter the token from ${TOKEN_URL}`,
		validate: value => {
			if (!value || !value.trim()) return 'Token is required';
		}
	});

	if (tokenInput === null) {
		console.error('Operation cancelled.');
		process.exit(0);
	}

	const token = tokenInput.trim();
	config.set(TOKEN_KEY, token);
	return token;
};

export const getToken = async (): Promise<string> => {
	const token = config.get(TOKEN_KEY) as string | undefined;
	if (token) return token;

	console.error(chalk.hex('#36BB09').bold('ONE TIME SETUP'));
	console.error('First time running this CLI. We need a secret GitHub Stars token to authenticate you.');

	return promptForToken();
};
