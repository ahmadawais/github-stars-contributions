import * as clack from '@clack/prompts';
import chalk from 'chalk';
import ora from 'ora';
import { restClient } from '../utils/client.js';
import { getISODate } from '../utils/date.js';
import { fetchMetadata } from '../utils/fetch-metadata.js';
import { banner } from '../utils/banner.js';
import {
	buildPayload,
	checkType,
	checkUrl,
	CLIENT_ID_RULES,
	isValidClientId,
	recordsFrom,
	toApiDate
} from '../utils/contribution.js';
import { CONTRIBUTION_TYPES } from '../types.js';
import type { AddOptions, ContributionType } from '../types.js';

const fail = (message: string): never => {
	console.error(chalk.red(`Error: ${message}`));
	process.exit(1);
};

const cancelled = (): never => {
	clack.cancel('Operation cancelled.');
	process.exit(0);
};

const guard = <T>(value: T | symbol): T => {
	if (clack.isCancel(value)) cancelled();
	return value as T;
};

export const add = async (options: AddOptions) => {
	const isInteractive = options.interactive !== false;

	if (options.private && options.public) {
		fail('Use either --private or --public, not both');
	}

	if (options.clientId !== undefined && !isValidClientId(options.clientId)) {
		fail(`--client-id must be ${CLIENT_ID_RULES}`);
	}

	// undefined = do not send `private` (new: public, update: keep current visibility).
	let isPrivate: boolean | undefined = options.private ? true : options.public ? false : undefined;

	let type: ContributionType;
	let url: string;
	let date: string;
	let title: string;
	let description: string;

	if (isInteractive) {
		banner();
		clack.intro(chalk.hex('#36BB09')('ADD CONTRIBUTION'));
		clack.log.info('Help us understand the community contributions you have made over the past 12 months.');

		const given = options.type ? checkType(options.type) : undefined;

		if (options.type?.trim().toUpperCase() === 'VIDEO_PODCAST') {
			// Deprecated alias: the API split it into VIDEO and PODCAST.
			type = guard(
				await clack.select({
					message: 'VIDEO_PODCAST was split. Is this a VIDEO or a PODCAST?',
					options: [
						{ value: 'VIDEO' as ContributionType, label: 'VIDEO' },
						{ value: 'PODCAST' as ContributionType, label: 'PODCAST' }
					]
				})
			);
		} else {
			if (given && !given.ok) clack.log.warn(given.error);
			type = guard(
				await clack.select({
					message: 'Select contribution type',
					initialValue: given?.ok ? given.type : undefined,
					options: CONTRIBUTION_TYPES.map(t => ({ value: t, label: t }))
				})
			);
		}

		url = guard(
			await clack.text({
				message: 'Enter URL',
				placeholder: 'https://...',
				initialValue: options.url ?? '',
				validate: value => checkUrl(value)
			})
		).trim();

		let metadata = { title: '', description: '', date: '' };
		if (url) {
			const spinner = ora('Fetching metadata...').start();
			metadata = await fetchMetadata(url);
			spinner.succeed('Metadata fetched!');
		}

		date = guard(
			await clack.text({
				message: 'Enter date (YYYY-MM-DD)',
				initialValue: metadata.date || options.date || getISODate(),
				validate: value => {
					if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !toApiDate(value)) {
						return 'Date must be a real date in YYYY-MM-DD format';
					}
				}
			})
		);

		title = guard(
			await clack.text({
				message: 'Enter title',
				initialValue: options.title || metadata.title,
				validate: value => {
					if (!value || !value.trim()) return 'Title is required';
				}
			})
		);

		// Keep the description to the first paragraph: the text input is
		// single-line, so that is what lands in the field.
		const descriptionPreview = metadata.description.split(/\n\s*\n/)[0];

		if (descriptionPreview) {
			clack.note(descriptionPreview, 'Description preview');
		}

		description = guard(
			await clack.text({
				message: 'Enter description',
				initialValue: options.description || descriptionPreview,
				validate: value => {
					if (!value || !value.trim()) return 'Description is required';
				}
			})
		);

		if (isPrivate === undefined) {
			if (options.clientId) {
				// Updating via client ID: default to keeping the current visibility.
				const visibility = guard(
					await clack.select({
						message: 'Visibility',
						initialValue: 'keep',
						options: [
							{ value: 'keep', label: 'Keep current', hint: 'public if this creates a new contribution' },
							{ value: 'public', label: 'Public' },
							{ value: 'private', label: 'Private', hint: 'hidden on your public profile' }
						]
					})
				);
				isPrivate = visibility === 'keep' ? undefined : visibility === 'private';
			} else {
				const makePrivate = guard(
					await clack.confirm({
						message: 'Make this contribution private? (hidden on your public profile)',
						initialValue: false
					})
				);
				isPrivate = makePrivate ? true : undefined;
			}
		}

		const shouldSubmit = await clack.confirm({
			message: 'Submit this contribution?'
		});

		if (clack.isCancel(shouldSubmit) || !shouldSubmit) cancelled();
	} else {
		if (!options.type || !options.title || !options.description || !options.date || !options.url) {
			fail('--type, --title, --description, --date, and --url are required with --no-interactive');
		}

		const checked = checkType(options.type);
		if (!checked.ok) fail(checked.error);
		type = (checked as { type: ContributionType }).type;

		const urlError = checkUrl(options.url);
		if (urlError) fail(urlError);
		url = options.url!.trim();

		if (!toApiDate(options.date)) fail(`Invalid date "${options.date}". Use YYYY-MM-DD`);
		date = options.date!;
		title = options.title!;
		description = options.description!;
	}

	const payload = buildPayload({ type, title, description, url, date, private: isPrivate });

	const api = await restClient();
	const spinner = ora(options.clientId ? 'Saving contribution...' : 'Adding contribution...').start();

	let message: string;
	try {
		if (options.clientId) {
			const response = await api.send<unknown>(`/${encodeURIComponent(options.clientId)}`, {
				method: 'PUT',
				body: JSON.stringify(payload)
			});
			const record = recordsFrom(response.data)[0];
			const verb = response.status === 201 ? 'Created' : 'Updated';
			spinner.succeed(`Contribution ${verb.toLowerCase()}!`);
			message = `✓ ${verb} contribution! ID: ${record?.id ?? '?'} (client ID: ${options.clientId})`;
		} else {
			const response = await api.send<unknown>('', {
				method: 'POST',
				body: JSON.stringify({ data: [payload] })
			});
			const record = recordsFrom(response.data)[0];
			spinner.succeed('Contribution added!');
			message = `✓ Added contribution! ID: ${record?.id ?? '?'}`;
		}
	} catch (error) {
		spinner.fail('Could not save the contribution.');
		throw error;
	}

	if (payload.private) message += ' [private]';

	if (isInteractive) {
		if (!options.clientId) {
			clack.log.info(
				chalk.dim('Tip: add with --client-id <id> to be able to update a contribution from the CLI later.')
			);
		}
		clack.outro(chalk.green(message));
	} else {
		console.log(chalk.green(message));
	}
};
