import chalk from 'chalk';
import { restClient } from '../utils/client.js';
import { hasToken } from '../utils/token.js';
import { isContributionType } from '../utils/contribution.js';
import * as ui from '../ui/prompts.js';
import { canAnimate } from '../ui/motion.js';
import { showIntro } from '../ui/effects.js';
import type { Contribution, ListOptions } from '../types.js';

interface ContributionsResponse {
	data: Contribution[];
	pagination: {
		limit: number;
		page: number;
		total: number;
		totalPages: number;
	};
}

/** Fetch every page of your contributions. */
export const fetchAllContributions = async (): Promise<Contribution[]> => {
	const api = await restClient();
	const contributions: Contribution[] = [];
	let page = 1;
	let totalPages = 1;

	do {
		const response = await api.request<ContributionsResponse>(`?page=${page}`);
		contributions.push(...(response.data ?? []));
		totalPages = response.pagination?.totalPages ?? 1;
		page += 1;
	} while (page <= totalPages);

	return contributions;
};

export const formatContribution = (contribution: Contribution): string => {
	const type = String(contribution.type ?? '');
	// Old records may still carry types the API no longer accepts (VIDEO_PODCAST, FORUM).
	const typeLabel = isContributionType(type) ? chalk.dim(type.padEnd(20)) : chalk.yellow(`${type}*`.padEnd(20));
	const date = chalk.green(
		String(contribution.date ?? '')
			.slice(0, 10)
			.padEnd(10)
	);
	const visibility = contribution.private ? ` ${chalk.magenta('[private]')}` : '';
	const clientId = contribution.externalId ? ` ${chalk.cyan(`client:${contribution.externalId}`)}` : '';

	return `${date} ${typeLabel} ${contribution.title}${visibility} ${chalk.dim(`(${contribution.id})`)}${clientId}`;
};

export const list = async (options: ListOptions) => {
	const isInteractive = options.interactive !== false && !options.json;
	const rich = isInteractive && canAnimate({ interactive: isInteractive, animation: options.animation });
	ui.setRichStyle(rich);

	// In the rich UI, fetch while the intro plays (when no token prompt is needed).
	let pending: Promise<Contribution[]> | undefined;
	if (rich && hasToken()) {
		pending = fetchAllContributions();
		pending.catch(() => {});
	}

	if (isInteractive) {
		await showIntro(rich);
		ui.intro('LIST CONTRIBUTIONS');
	}

	// Plain JSON on stdout for scripting: no banner, no spinner.
	if (options.json) {
		const contributions = await fetchAllContributions();
		console.log(JSON.stringify(contributions, null, 2));
		return;
	}

	const spinner = ui.spinner('Fetching contributions...', { animate: rich });
	let contributions: Contribution[];
	try {
		contributions = await (pending ?? fetchAllContributions());
	} catch (error) {
		spinner.fail('Could not fetch contributions.');
		throw error;
	}
	spinner.succeed(`Fetched ${contributions.length} contribution${contributions.length === 1 ? '' : 's'}!`);

	if (contributions.length === 0) {
		ui.warn('No contributions found.');
		return;
	}

	if (rich) {
		const { browseContributions } = await import('../ui/list-browser.js');
		await browseContributions(contributions);
	} else {
		for (const contribution of contributions) {
			console.log(formatContribution(contribution));
		}
	}

	const privateCount = contributions.filter(c => c.private).length;
	const withClientId = contributions.filter(c => c.externalId).length;
	const legacy = contributions.filter(c => !isContributionType(String(c.type))).length;

	console.log('');
	console.log(
		chalk.dim(
			`${contributions.length} total · ${privateCount} private · ${withClientId} with a client ID (updatable with \`gsc add -c <client-id>\`)`
		)
	);
	if (legacy > 0) {
		console.log(
			chalk.dim(
				`* ${legacy} use a legacy type the API no longer accepts for new contributions (use VIDEO, PODCAST, or OTHER).`
			)
		);
	}
};
