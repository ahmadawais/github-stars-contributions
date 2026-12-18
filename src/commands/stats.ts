import chalk from 'chalk';
import { fetchAllContributions } from './list.js';
import { computeStats } from '../utils/stats.js';
import * as ui from '../ui/prompts.js';
import { canAnimate, supportsUnicode } from '../ui/motion.js';
import { showIntro } from '../ui/effects.js';
import type { StatsOptions } from '../types.js';

const fail = (message: string): never => {
	console.error(chalk.red(`Error: ${message}`));
	process.exit(1);
};

/** `gsc stats`: a year in review of your contributions (GET only). */
export const stats = async (options: StatsOptions) => {
	const isInteractive = options.interactive !== false && !options.json;
	const rich = isInteractive && canAnimate({ interactive: isInteractive, animation: options.animation });
	ui.setRichStyle(rich);

	let year = new Date().getFullYear();
	if (options.year !== undefined) {
		if (!/^\d{4}$/.test(options.year)) fail(`Invalid year "${options.year}". Use YYYY`);
		year = Number(options.year);
	}

	if (options.json) {
		console.log(JSON.stringify(computeStats(await fetchAllContributions(), year), null, 2));
		return;
	}

	if (isInteractive) {
		await showIntro(rich);
		ui.intro('YEAR IN REVIEW');
	}

	const spinner = ui.spinner('Fetching contributions...', { animate: rich });
	let result;
	try {
		result = computeStats(await fetchAllContributions(), year);
	} catch (error) {
		spinner.fail('Could not fetch contributions.');
		throw error;
	}
	spinner.succeed(`Fetched ${result.total} contribution${result.total === 1 ? '' : 's'}!`);

	const unicode = supportsUnicode();
	const { statsLines, statsScene, statsHeight } = await import('../ui/stats-view.js');

	// Animate the panel when it fits on screen; otherwise print it.
	if (rich && statsHeight(result, unicode) < (process.stdout.rows ?? 24) - 1) {
		const { play } = await import('../ui/play.js');
		const { starDepth } = await import('../ui/star.js');
		await play(statsScene(result, unicode, starDepth(process.env, unicode)));
		return;
	}

	console.log('');
	for (const line of statsLines(result, unicode)) console.log(line);
};
