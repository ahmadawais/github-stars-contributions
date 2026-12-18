import { readFile } from 'fs/promises';
import chalk from 'chalk';
import { restClient, UnauthorizedError } from '../utils/client.js';
import { getToken } from '../utils/token.js';
import * as ui from '../ui/prompts.js';
import { canAnimate, supportsUnicode } from '../ui/motion.js';
import { celebrate, showIntro } from '../ui/effects.js';
import {
	buildPayload,
	checkType,
	checkUrl,
	CLIENT_ID_RULES,
	isValidClientId,
	recordsFrom,
	toApiDate
} from '../utils/contribution.js';
import type { BatchOptions, ContributionPayload, ContributionType } from '../types.js';

/** The API accepts up to 100 contributions per POST. */
export const POST_CHUNK_SIZE = 100;

const ALLOWED_KEYS = new Set([
	'type',
	'title',
	'description',
	'date',
	'url',
	'private',
	'clientId',
	'externalId',
	'id'
]);

export interface BatchItem {
	/** 1-based position in the file. */
	index: number;
	clientId?: string;
	payload: ContributionPayload;
}

export interface BatchResult {
	index: number;
	title: string;
	clientId?: string;
	status: 'created' | 'updated' | 'failed' | 'planned';
	method: 'PUT' | 'POST';
	id?: string;
	error?: string;
}

/** What `runBatch` reports while it works: requests going out, and each item's result. */
export type BatchProgress = { kind: 'sending'; indices: number[] } | { kind: 'result'; result: BatchResult };

export interface RunBatchOptions {
	dryRun?: boolean;
	/** Called as requests go out and results come back. Without it, a spinner shows instead. */
	onProgress?: (event: BatchProgress) => void;
}

const isNonEmptyString = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;

/**
 * Validate a parsed batch file. Accepts a JSON array, or `{ "data": [...] }`
 * (the POST body shape). Returns every error so they can be fixed in one go.
 */
export const validateBatch = (raw: unknown): { items: BatchItem[]; errors: string[] } => {
	const errors: string[] = [];
	const items: BatchItem[] = [];

	const list = Array.isArray(raw)
		? raw
		: raw && typeof raw === 'object' && Array.isArray((raw as { data?: unknown }).data)
			? (raw as { data: unknown[] }).data
			: undefined;

	if (!list) {
		return { items, errors: ['The file must contain a JSON array of contributions (or { "data": [...] })'] };
	}

	if (list.length === 0) {
		return { items, errors: ['The file has no contributions'] };
	}

	const seenClientIds = new Map<string, number>();

	list.forEach((entry, i) => {
		const index = i + 1;
		const itemErrors: string[] = [];
		const push = (message: string) => itemErrors.push(`#${index}: ${message}`);

		if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
			errors.push(`#${index}: must be an object`);
			return;
		}

		const item = entry as Record<string, unknown>;

		for (const key of Object.keys(item)) {
			if (!ALLOWED_KEYS.has(key)) {
				push(`unknown field "${key}" (allowed: type, title, description, date, url, private, clientId)`);
			}
		}

		const type = checkType(item.type);
		if (!type.ok) push(type.error);

		if (!isNonEmptyString(item.title)) push('title is required');
		if (!isNonEmptyString(item.description)) push('description is required');

		if (!toApiDate(item.date)) push(`date must be YYYY-MM-DD (got ${JSON.stringify(item.date)})`);

		const urlError = checkUrl(item.url);
		if (urlError) push(urlError);

		if (item.private !== undefined && typeof item.private !== 'boolean') {
			push('private must be true or false');
		}

		// `externalId` (as printed by `gsc list --json`) is accepted as an alias of clientId.
		const externalId = item.externalId ?? undefined;
		const clientIdValue = item.clientId ?? externalId;
		if (item.clientId !== undefined && externalId !== undefined && item.clientId !== externalId) {
			push('clientId and externalId differ; keep only one');
		}

		let clientId: string | undefined;
		if (clientIdValue !== undefined) {
			if (!isValidClientId(clientIdValue)) {
				push(`clientId must be ${CLIENT_ID_RULES}`);
			} else if (seenClientIds.has(clientIdValue)) {
				push(`clientId "${clientIdValue}" is already used by #${seenClientIds.get(clientIdValue)}`);
			} else {
				clientId = clientIdValue;
				seenClientIds.set(clientIdValue, index);
			}
		}

		if (item.id !== undefined && clientIdValue === undefined) {
			push(
				'has a server "id" but no clientId. The API cannot update a record by its server id, so this would create a duplicate. Remove "id" to add it as new, or set a clientId'
			);
		}

		if (itemErrors.length > 0) {
			errors.push(...itemErrors);
			return;
		}

		items.push({
			index,
			clientId,
			payload: buildPayload({
				type: (type as { type: ContributionType }).type,
				title: item.title as string,
				description: item.description as string,
				url: item.url as string,
				date: item.date as string,
				private: item.private as boolean | undefined
			})
		});
	});

	return { items, errors };
};

const readInput = async (file: string): Promise<string> => {
	if (file === '-') {
		const chunks: Buffer[] = [];
		for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
		return Buffer.concat(chunks).toString('utf-8');
	}
	return readFile(file, 'utf-8');
};

const chunk = <T>(values: T[], size: number): T[][] => {
	const chunks: T[][] = [];
	for (let i = 0; i < values.length; i += size) chunks.push(values.slice(i, i + size));
	return chunks;
};

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** Send validated items: client-ID items via PUT one by one, the rest via POST in chunks of 100. */
export const runBatch = async (
	items: BatchItem[],
	{ dryRun = false, onProgress }: RunBatchOptions = {}
): Promise<BatchResult[]> => {
	const results = new Map<number, BatchResult>();
	const putItems = items.filter(item => item.clientId);
	const postItems = items.filter(item => !item.clientId);

	if (dryRun) {
		for (const item of items) {
			results.set(item.index, {
				index: item.index,
				title: item.payload.title,
				clientId: item.clientId,
				method: item.clientId ? 'PUT' : 'POST',
				status: 'planned'
			});
		}
		return items.map(item => results.get(item.index)!);
	}

	const api = await restClient();
	const spinner = onProgress
		? null
		: ui.spinner(`Saving ${items.length} contribution${items.length === 1 ? '' : 's'}...`);
	const record = (result: BatchResult) => {
		results.set(result.index, result);
		onProgress?.({ kind: 'result', result });
	};

	try {
		for (const item of putItems) {
			const base = {
				index: item.index,
				title: item.payload.title,
				clientId: item.clientId,
				method: 'PUT' as const
			};
			onProgress?.({ kind: 'sending', indices: [item.index] });
			try {
				const response = await api.send<unknown>(`/${encodeURIComponent(item.clientId!)}`, {
					method: 'PUT',
					body: JSON.stringify(item.payload)
				});
				record({
					...base,
					status: response.status === 201 ? 'created' : 'updated',
					id: recordsFrom(response.data)[0]?.id
				});
			} catch (error) {
				if (error instanceof UnauthorizedError) throw error;
				record({ ...base, status: 'failed', error: errorMessage(error) });
			}
		}

		for (const group of chunk(postItems, POST_CHUNK_SIZE)) {
			onProgress?.({ kind: 'sending', indices: group.map(item => item.index) });
			try {
				const response = await api.send<unknown>('', {
					method: 'POST',
					body: JSON.stringify({ data: group.map(item => item.payload) })
				});
				const records = recordsFrom(response.data);
				group.forEach((item, i) => {
					record({
						index: item.index,
						title: item.payload.title,
						method: 'POST',
						status: 'created',
						id: records[i]?.id
					});
				});
			} catch (error) {
				if (error instanceof UnauthorizedError) throw error;
				for (const item of group) {
					record({
						index: item.index,
						title: item.payload.title,
						method: 'POST',
						status: 'failed',
						error: errorMessage(error)
					});
				}
			}
		}
	} catch (error) {
		spinner?.fail('Stopped.');
		throw error;
	}

	spinner?.stop();
	return items.map(item => results.get(item.index)!);
};

const STATUS_LABEL: Record<BatchResult['status'], string> = {
	created: chalk.green('✓ created'),
	updated: chalk.green('✓ updated'),
	failed: chalk.red('✗ failed '),
	planned: chalk.cyan('→ planned')
};

export const formatResult = (result: BatchResult): string => {
	const target = result.clientId ? `PUT /${result.clientId}` : 'POST';
	const id = result.id ? chalk.dim(` (${result.id})`) : '';
	const error = result.error ? chalk.red(` ${result.error}`) : '';
	return `#${String(result.index).padEnd(3)} ${STATUS_LABEL[result.status]} ${chalk.dim(target.padEnd(24))} ${result.title}${id}${error}`;
};

export const batch = async (file: string, options: BatchOptions) => {
	const isInteractive = options.interactive !== false;
	const rich = isInteractive && canAnimate({ interactive: isInteractive, animation: options.animation });
	ui.setRichStyle(rich);

	if (isInteractive) {
		await showIntro(rich);
		ui.intro(options.dryRun ? 'BATCH ADD (DRY RUN)' : 'BATCH ADD');
	}

	let raw: unknown;
	try {
		raw = JSON.parse(await readInput(file));
	} catch (error) {
		console.error(
			chalk.red(`Error: could not read ${file === '-' ? 'stdin' : file} as JSON: ${errorMessage(error)}`)
		);
		process.exit(1);
	}

	const { items, errors } = validateBatch(raw);

	if (errors.length > 0) {
		console.error(
			chalk.red(`Error: ${errors.length} problem${errors.length === 1 ? '' : 's'} found. Nothing was sent.`)
		);
		for (const error of errors) console.error(chalk.red(`  ${error}`));
		process.exit(1);
	}

	const puts = items.filter(item => item.clientId).length;
	const posts = items.length - puts;
	const postRequests = Math.ceil(posts / POST_CHUNK_SIZE);
	console.log(
		chalk.dim(
			`${items.length} valid: ${puts} by client ID (PUT, one request each), ${posts} new (POST, ${postRequests} request${postRequests === 1 ? '' : 's'})`
		)
	);

	let results: BatchResult[];
	if (rich && !options.dryRun) {
		// The progress view lists every item when they fit; print the full list only when they don't.
		const { withBatchProgress, WINDOW } = await import('../ui/batch-progress.js');
		// Ask for a missing token before the view takes the screen.
		await getToken();
		({ results } = await withBatchProgress(items, supportsUnicode(), onProgress =>
			runBatch(items, { onProgress })
		));
		if (results.length > WINDOW) for (const result of results) console.log(formatResult(result));
	} else {
		results = await runBatch(items, { dryRun: options.dryRun });
		for (const result of results) console.log(formatResult(result));
	}

	const count = (status: BatchResult['status']) => results.filter(r => r.status === status).length;
	const failed = count('failed');

	if (options.dryRun) {
		console.log(chalk.cyan(`\nDry run: nothing was sent. Run again without --dry-run to save ${items.length}.`));
		return;
	}

	const summary = `${count('created')} created · ${count('updated')} updated · ${failed} failed`;
	if (failed > 0) {
		console.error(chalk.red(`\n${summary}`));
		process.exit(1);
	}

	await celebrate(`All ${results.length} saved to your GitHub Stars profile!`, 'shower', rich);
	if (isInteractive) ui.outro(chalk.green(summary));
	else console.log(chalk.green(summary));
};
