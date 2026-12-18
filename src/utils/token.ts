import Conf from 'conf';
import open from 'open';
import * as clack from '@clack/prompts';
import chalk from 'chalk';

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
	const shouldOpen = await clack.confirm({
		message: 'Open GitHub Stars to copy your token?'
	});

	if (clack.isCancel(shouldOpen)) {
		clack.cancel('Operation cancelled.');
		process.exit(0);
	}

	if (shouldOpen) {
		await open(TOKEN_URL);
	}

	const tokenInput = await clack.password({
		message: `Enter the token from ${chalk.dim(TOKEN_URL)}`,
		validate: value => {
			if (!value || !value.trim()) return 'Token is required';
		}
	});

	if (clack.isCancel(tokenInput)) {
		clack.cancel('Operation cancelled.');
		process.exit(0);
	}

	const token = (tokenInput as string).trim();
	config.set(TOKEN_KEY, token);
	return token;
};

export const getToken = async (): Promise<string> => {
	const token = config.get(TOKEN_KEY) as string | undefined;
	if (token) return token;

	clack.intro(chalk.hex('#36BB09')('ONE TIME SETUP'));
	clack.log.info('First time running this CLI. We need a secret GitHub Stars token to authenticate you.');

	return promptForToken();
};
