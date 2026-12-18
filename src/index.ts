#!/usr/bin/env node

import { Command } from 'commander';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { CONTRIBUTION_TYPES } from './types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const packageJson = JSON.parse(readFileSync(join(__dirname, '../package.json'), 'utf-8'));

/** Run a command and turn errors into a clean message + exit code 1. */
const run = async (fn: () => Promise<void>, canPrompt: boolean) => {
	try {
		await fn();
	} catch (error) {
		const { handleCommandError } = await import('./utils/errors.js');
		await handleCommandError(error, { canPrompt: canPrompt && Boolean(process.stdin.isTTY) });
	}
};

const program = new Command();

program
	.name('github-stars-contributions')
	.description('Log your GitHub Stars Contributions with the ease of a command line CLI')
	.version(packageJson.version, '-v, --version', 'output the version number')
	.helpOption('-h, --help', 'display help for command');

program
	.command('add')
	.alias('a')
	.description('Add a new contribution, or update one by its client ID (interactive by default)')
	.option('-t, --type <type>', `contribution type (${CONTRIBUTION_TYPES.join(', ')})`)
	.option('-u, --url <url>', 'contribution URL (required by the API)')
	.option('-d, --date <date>', 'contribution date (YYYY-MM-DD)', new Date().toISOString().split('T')[0])
	.option('-T, --title <title>', 'contribution title (required in non-interactive mode)')
	.option('-D, --description <description>', 'contribution description (required in non-interactive mode)')
	.option(
		'-c, --client-id <client-id>',
		'your own stable ID: creates the contribution, or updates the one with this ID (PUT). Only contributions added with a client ID can be updated from the CLI'
	)
	.option('-p, --private', 'make the contribution private (hidden on your public profile)')
	.option('-P, --public', 'make the contribution public (useful to un-hide when updating with --client-id)')
	.option('-x, --no-interactive', 'disable interactive mode (requires -t, -u, -T, -D)')
	.option('--no-animation', 'disable animations and the rich terminal UI (or set GSC_NO_ANIMATION=1)')
	.addHelpText(
		'after',
		`
Notes:
  New contributions are public unless you pass --private.
  When updating with --client-id, visibility is kept unless you pass --private or --public.
  VIDEO_PODCAST and FORUM are no longer accepted: use VIDEO or PODCAST, or OTHER.`
	)
	.action(async options => {
		const { add } = await import('./commands/add.js');
		await run(() => add(options), options.interactive !== false);
	});

program
	.command('batch')
	.alias('b')
	.argument('<file>', 'JSON file with an array of contributions (use - for stdin)')
	.description(
		'Add many contributions from a JSON file (client-ID items via PUT, the rest via POST in batches of 100)'
	)
	.option('-n, --dry-run', 'validate and show what would be sent, without sending anything')
	.option('-x, --no-interactive', 'disable the banner and prompts')
	.option('--no-animation', 'disable animations and the progress view (or set GSC_NO_ANIMATION=1)')
	.addHelpText(
		'after',
		`
Each item: { "type", "title", "description", "date": "YYYY-MM-DD", "url", "private"?, "clientId"? }
Everything is validated before anything is sent.`
	)
	.action(async (file, options) => {
		const { batch } = await import('./commands/batch.js');
		await run(() => batch(file, options), options.interactive !== false);
	});

program
	.command('list')
	.alias('l')
	.description('List your contributions with their client IDs and visibility (interactive by default)')
	.option('-j, --json', 'print all contributions as JSON (for scripting)')
	.option('-x, --no-interactive', 'disable interactive mode')
	.option('--no-animation', 'disable animations and the full-screen browser (or set GSC_NO_ANIMATION=1)')
	.action(async options => {
		const { list } = await import('./commands/list.js');
		await run(() => list(options), options.interactive !== false && !options.json);
	});

program
	.command('stats')
	.alias('s')
	.description('Your year in review: contributions by type, year, and month (interactive by default)')
	.option('-y, --year <year>', 'year to review (YYYY)', String(new Date().getFullYear()))
	.option('-j, --json', 'print the stats as JSON (for scripting)')
	.option('-x, --no-interactive', 'disable interactive mode')
	.option('--no-animation', 'disable animations (or set GSC_NO_ANIMATION=1)')
	.action(async options => {
		const { stats } = await import('./commands/stats.js');
		await run(() => stats(options), options.interactive !== false && !options.json);
	});

program
	.command('login')
	.description('Save a new GitHub Stars API token (replaces the stored one)')
	.action(async () => {
		const { login } = await import('./commands/auth.js');
		await run(() => login(), false);
	});

program
	.command('logout')
	.description('Remove the stored GitHub Stars API token from this machine')
	.action(async () => {
		const { logout } = await import('./commands/auth.js');
		await run(() => logout(), false);
	});

if (process.argv.length === 2) {
	// No command given — jump straight into the interactive add flow.
	const { add } = await import('./commands/add.js');
	await run(() => add({ interactive: true }), true);
} else {
	await program.parseAsync();
}
