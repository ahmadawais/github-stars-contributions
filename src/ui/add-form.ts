/**
 * `gsc add` in a terminal: a full-screen form on the alternate screen.
 *
 * Every field is visible at once, with a live preview card of the contribution beside it (or
 * under it on narrow terminals). Ctrl+S asks to confirm, then the form saves, shows the result
 * with a star burst, and gives the terminal back.
 *
 *   tab / shift+tab (or ↑/↓)  move between fields     enter  next field (a new line in Description)
 *   ←/→ or space              change Type and Visibility  ctrl+s  submit     esc  cancel
 */
import {
	type AppOptions,
	asciiGlyphs,
	controllable,
	definePrimitive,
	Dialog,
	drawBox,
	type Frame,
	Input,
	type Key,
	matchesShortcut,
	mergeStyles,
	paint,
	type PrimitiveContext,
	type Rect,
	type RootProps,
	runApp,
	type StyleInput,
	text,
	Textarea,
	type Theme,
	truncate,
	widthOf,
	wrap,
	wrapTextRows,
	type ChangeDetails
} from 'tui';
import { CONTRIBUTION_TYPES, type ContributionType } from '../types.js';
import { checkUrl, isValidClientId, toApiDate, CLIENT_ID_RULES } from '../utils/contribution.js';
import type { PageMetadata } from '../utils/fetch-metadata.js';
import { GH, glyph, type Hex, mix, surface, theme, typeMeta } from './palette.js';
import { STAR_SMALL } from './star-art.js';
import { drawStar, STAR_DONE, type StarDepth, starLook } from './star.js';
import { terminalInput } from './stdin.js';

export type Visibility = 'keep' | 'public' | 'private';

export interface AddFormValues {
	type: ContributionType | '';
	url: string;
	date: string;
	title: string;
	description: string;
	visibility: Visibility;
	clientId: string;
}

export interface SubmitOutcome {
	/** "Added", "Created" or "Updated". */
	verb: string;
	/** The summary line printed after the form closes. */
	message: string;
}

export type FormExit =
	| { status: 'done'; outcome: SubmitOutcome }
	| { status: 'cancelled' }
	| { status: 'error'; error: unknown };

export interface AddFormOptions {
	initial: AddFormValues;
	/** The types offered (VIDEO and PODCAST only, for the retired VIDEO_PODCAST). */
	types?: readonly ContributionType[];
	/** A note shown under Type, e.g. why VIDEO_PODCAST is not offered. */
	typeNote?: string;
	/** Sends the contribution. Called after the confirm dialog. */
	submit: (values: AddFormValues) => Promise<SubmitOutcome>;
	/** Fills an empty title, description and untouched date from the URL's page. */
	fetchMetadata?: (url: string) => Promise<PageMetadata>;
	onExit: (exit: FormExit) => void;
	unicode?: boolean;
	depth?: StarDepth;
}

type FieldId = 'type' | 'url' | 'date' | 'title' | 'description' | 'visibility' | 'clientId';

interface FieldDef {
	id: FieldId;
	label: string;
	short: string;
	kind: 'choice' | 'line' | 'area';
	/** Most rows the field grows to before it scrolls. */
	maxRows: number;
	placeholder?: string;
}

export const FIELDS: FieldDef[] = [
	{ id: 'type', label: 'Type', short: 'Type', kind: 'choice', maxRows: 1 },
	{ id: 'url', label: 'URL', short: 'URL', kind: 'line', maxRows: 2, placeholder: 'https://…' },
	{ id: 'date', label: 'Date', short: 'Date', kind: 'line', maxRows: 1, placeholder: 'YYYY-MM-DD' },
	{ id: 'title', label: 'Title', short: 'Title', kind: 'line', maxRows: 3 },
	{ id: 'description', label: 'Description', short: 'Desc', kind: 'area', maxRows: 6 },
	{ id: 'visibility', label: 'Visibility', short: 'Show', kind: 'choice', maxRows: 1 },
	{
		id: 'clientId',
		label: 'Client ID',
		short: 'Client',
		kind: 'line',
		maxRows: 2,
		placeholder: 'optional, lets you update it later'
	}
];

/** Problems with the values, by field. Empty when the form can be submitted. */
export const validateForm = (values: AddFormValues): Partial<Record<FieldId, string>> => {
	const problems: Partial<Record<FieldId, string>> = {};
	if (!values.type) problems.type = 'Pick a type';
	const url = checkUrl(values.url);
	if (url) problems.url = values.url.trim() ? url : 'URL is required';
	if (!/^\d{4}-\d{2}-\d{2}$/.test(values.date.trim()) || !toApiDate(values.date.trim())) {
		problems.date = 'A real date as YYYY-MM-DD';
	}
	if (!values.title.trim()) problems.title = 'Title is required';
	if (!values.description.trim()) problems.description = 'Description is required';
	if (values.clientId.trim() && !isValidClientId(values.clientId.trim()))
		problems.clientId = `Use ${CLIENT_ID_RULES}`;
	return problems;
};

// A horizontal choice: ‹ value › that ←/→ (or space) change.

interface ChoiceItem {
	value: string;
	label: string;
	color?: Hex;
}

interface ChoiceProps extends RootProps {
	items: readonly ChoiceItem[];
	value?: string;
	onValueChange?: (value: string, details: ChangeDetails) => void;
	unicode?: boolean;
}

export const Choice = definePrimitive({
	name: 'choice',
	state: (context: PrimitiveContext<ChoiceProps>) => ({
		value: controllable(
			context,
			'value',
			props => props.value,
			context.props().value ?? context.props().items[0]?.value ?? '',
			(props, value, details) => props.onValueChange?.(value, details)
		)
	}),
	api: () => ({}),
	slots: (slot, Root) => {
		const Field = slot('field', {
			focusable: true,
			keys: (key, part) => {
				const items = part.props.items;
				if (items.length === 0) return false;
				const current = items.findIndex(item => item.value === part.state.value.get());
				const char = key.name === 'char' && !key.ctrl && !key.alt ? key.text : '';
				let by = 0;
				if (key.name === 'left' || char === 'h') by = -1;
				else if (key.name === 'right' || char === 'l' || char === ' ') by = 1;
				if (by === 0) return false;
				// Nothing picked yet: → takes the first item, ← the last.
				const next =
					current < 0
						? items[by > 0 ? 0 : items.length - 1]
						: items[(current + by + items.length) % items.length];
				part.state.value.set(next.value, 'item-press', key);
				return true;
			},
			draw: part => {
				const { frame, rect } = part;
				const unicode = part.props.unicode !== false;
				const item = part.props.items.find(candidate => candidate.value === part.state.value.get());
				const arrow = { fg: part.focused ? GH.blue : GH.border, bold: true };
				let x = text(frame, rect.x, rect.y, unicode ? '‹ ' : '< ', arrow);
				const label = truncate(item?.label ?? 'choose', Math.max(1, rect.columns - 4));
				x = text(frame, x, rect.y, label, { fg: item?.color ?? GH.muted, bold: part.focused });
				text(frame, x, rect.y, unicode ? ' ›' : ' >', arrow);
			}
		});
		return { Root, Field };
	}
});

// The preview card, drawn with tui so every line wraps to the card's inner width.

export interface PreviewInput {
	type: string;
	title: string;
	description: string;
	url: string;
	date: string;
	visibility: Visibility;
	clientId: string;
}

/** Wrapped lines, at most `max`; the last one ends with … when more were cut. */
export const clampLines = (value: string, columns: number, max: number, ellipsis = '…'): string[] => {
	if (max <= 0 || columns <= 0) return [];
	const lines = value
		.split('\n')
		.flatMap(paragraph => (paragraph ? wrap(paragraph, columns) : ['']))
		.map(line => truncate(line, columns, ellipsis));
	if (lines.length <= max) return lines;
	const kept = lines.slice(0, max);
	kept[max - 1] = truncate(`${kept[max - 1].trimEnd()}${ellipsis}`, columns, ellipsis);
	if (widthOf(kept[max - 1]) > columns || !kept[max - 1].endsWith(ellipsis)) {
		kept[max - 1] = `${truncate(kept[max - 1], Math.max(0, columns - widthOf(ellipsis)), '')}${ellipsis}`;
	}
	return kept;
};

/** Draw the card inside `rect` (border included). Returns the rows it used. */
export const drawPreviewCard = (frame: Frame, rect: Rect, card: PreviewInput, unicode: boolean): number => {
	if (rect.rows < 3 || rect.columns < 12) return 0;
	const g = glyph(unicode);
	const ellipsis = unicode ? '…' : '.';
	const meta = typeMeta(card.type);
	const box = drawBox(frame.cells, rect, {
		border: unicode ? 'rounded' : 'ascii',
		title: `${g.star} Preview`,
		style: frame.styles.style({ fg: GH.border }),
		titleStyle: frame.styles.style({ fg: GH.gold, bold: true })
	});
	const inner = { x: box.x + 1, y: box.y, columns: box.columns - 2, rows: box.rows };
	if (inner.columns < 4 || inner.rows < 1) return rect.rows;
	let y = inner.y;
	const last = inner.y + inner.rows;
	const line = (value: string, style: StyleInput) => {
		if (y >= last) return;
		text(frame, inner.x, y++, truncate(value, inner.columns, ellipsis), style);
	};

	// Type badge on the left, date on the right.
	const badge = card.type ? `${unicode ? meta.icon : `[${meta.ascii}]`} ${card.type}` : 'No type yet';
	const date = card.date.trim().slice(0, 10);
	const dateWidth = widthOf(date);
	text(frame, inner.x, y, truncate(badge, Math.max(1, inner.columns - dateWidth - 1), ellipsis), {
		fg: card.type ? meta.color : GH.muted,
		bold: true
	});
	if (date && dateWidth < inner.columns - 4)
		text(frame, inner.x + inner.columns - dateWidth, y, date, { fg: GH.green });
	y++;

	const visibility =
		card.visibility === 'private'
			? `${unicode ? '🔒 ' : ''}private`
			: card.visibility === 'public'
				? 'public'
				: card.clientId.trim()
					? 'visibility unchanged'
					: 'public';

	// Room left for the description after the fixed rows below it.
	const urlLines = clampLines(card.url.trim() || 'no URL yet', inner.columns, 2, ellipsis);
	const tail = urlLines.length + (card.clientId.trim() ? 1 : 0);
	const titleLines = clampLines(card.title.trim() || 'Untitled', inner.columns, 3, ellipsis);
	for (const value of titleLines) line(value, { fg: card.title.trim() ? GH.bright : GH.muted, bold: true });
	line(visibility, { fg: card.visibility === 'private' ? GH.purple : GH.muted });
	if (y < last - tail - 1) y++;
	const room = Math.max(0, last - y - tail - (tail > 0 ? 1 : 0));
	const description = card.description.trim() || 'No description yet';
	for (const value of clampLines(description, inner.columns, room, ellipsis)) {
		line(value, { fg: card.description.trim() ? GH.fg : GH.muted });
	}
	if (room > 0 && y < last - tail) y++;
	for (const value of urlLines)
		line(value, { fg: card.url.trim() ? GH.blue : GH.muted, underline: !!card.url.trim() });
	if (card.clientId.trim()) line(`client:${card.clientId.trim()}`, { fg: GH.muted });
	return rect.rows;
};

/** Rows a card wants at `columns` wide. */
export const previewHeight = (card: PreviewInput, columns: number) => {
	const inner = Math.max(4, columns - 4);
	const lines = (value: string, max: number) => Math.min(max, clampLines(value || ' ', inner, max).length);
	return (
		2 + // border
		1 + // type and date
		lines(card.title, 3) +
		1 + // visibility
		1 +
		lines(card.description, 8) +
		1 +
		lines(card.url, 2) +
		(card.clientId.trim() ? 1 : 0)
	);
};

const firstParagraph = (value: string) => value.split(/\n\s*\n/)[0]?.trim() ?? '';

type Phase = 'editing' | 'confirm' | 'saving' | 'done';

/** Rows the form leaves for the preview card under it, when it can. */
const PREVIEW_MIN = 8;

const formTheme: Theme = { ...theme, surface: { bg: GH.raised, fg: GH.bright } };

const on = (base: StyleInput, over: StyleInput) => mergeStyles(base, over);

/** The form as a tui app, so tests can drive it with `createTestApp`. */
export const addFormApp = (options: AddFormOptions) => {
	const unicode = options.unicode ?? true;
	const depth = options.depth ?? 'plain';
	const g = glyph(unicode);
	const ellipsis = unicode ? '…' : '.';
	const types = options.types ?? CONTRIBUTION_TYPES;
	const values: AddFormValues = { ...options.initial };
	const touched = new Set<FieldId>();
	const state = {
		values,
		phase: 'editing' as Phase,
		focus: 'type' as FieldId,
		submitted: false,
		fetching: false,
		outcome: null as SubmitOutcome | null,
		toast: ''
	};
	const cursorToEnd = new Set<FieldId>();
	let lastFetched = '';
	let dateEdited = false;
	let redraw = () => {};
	let doneAt = -1;
	let exited = false;

	const exit = (result: FormExit) => {
		if (exited) return;
		exited = true;
		options.onExit(result);
	};

	const problems = () => validateForm(values);
	const shown = (id: FieldId) => (state.submitted || touched.has(id) ? problems()[id] : undefined);

	const fetchMeta = () => {
		const url = values.url.trim();
		if (!options.fetchMetadata || checkUrl(url) || url === lastFetched) return;
		lastFetched = url;
		state.fetching = true;
		redraw();
		options
			.fetchMetadata(url)
			.then(meta => {
				if (!values.title.trim() && meta.title) values.title = meta.title.replace(/\s+/g, ' ').trim();
				if (!values.description.trim() && meta.description)
					values.description = firstParagraph(meta.description);
				if (!dateEdited && meta.date && toApiDate(meta.date)) values.date = meta.date;
			})
			.catch(() => undefined)
			.finally(() => {
				state.fetching = false;
				redraw();
			});
	};

	const visibilityItems = (): ChoiceItem[] =>
		values.clientId.trim()
			? [
					{ value: 'keep', label: 'Keep current (public if new)', color: GH.fg },
					{ value: 'public', label: 'Public', color: GH.fg },
					{
						value: 'private',
						label: `${unicode ? '🔒 ' : ''}Private (hidden on your profile)`,
						color: GH.purple
					}
				]
			: [
					{ value: 'public', label: 'Public', color: GH.fg },
					{
						value: 'private',
						label: `${unicode ? '🔒 ' : ''}Private (hidden on your profile)`,
						color: GH.purple
					}
				];

	const typeItems: ChoiceItem[] = types.map(type => {
		const meta = typeMeta(type);
		return { value: type, label: `${unicode ? meta.icon : `[${meta.ascii}]`} ${type}`, color: meta.color };
	});

	/** Focus a field from code. tui does not always call onFocus for that, so track it here too. */
	const focusTo = (frame: Frame, id: FieldId) => {
		frame.focus(id);
		state.focus = id;
	};

	const focusField = (frame: Frame, by: number) => {
		const index = FIELDS.findIndex(field => field.id === state.focus);
		focusTo(frame, FIELDS[(index + by + FIELDS.length) % FIELDS.length].id);
	};

	const trySubmit = (frame: Frame) => {
		state.submitted = true;
		const first = FIELDS.find(field => problems()[field.id]);
		if (first) {
			focusTo(frame, first.id);
			state.toast = `${Object.keys(problems()).length} to fix before submitting`;
			return;
		}
		state.phase = 'confirm';
	};

	const save = () => {
		state.phase = 'saving';
		redraw();
		options
			.submit({ ...values })
			.then(outcome => {
				state.outcome = outcome;
				state.phase = 'done';
				redraw();
			})
			.catch(error => exit({ status: 'error', error }));
	};

	const fieldRows = (field: FieldDef, columns: number, maxRows: number) => {
		if (field.kind === 'choice') return 1;
		const value = values[field.id] as string;
		const rows = wrapTextRows(value, Math.max(1, columns)).length;
		return Math.max(field.kind === 'area' ? 3 : 1, Math.min(maxRows, rows));
	};

	/** Text fields: a tui Textarea while editing; unfocused ones show their start, with … when cut. */
	const drawTextField = (frame: Frame, field: FieldDef, rect: Rect, maxRows: number) => {
		const value = values[field.id] as string;
		const focused = state.focus === field.id;
		paint(frame, rect, surface.raised);
		Textarea.Root(
			frame,
			{
				id: field.id,
				label: field.label,
				value,
				placeholder: field.placeholder ?? '',
				submitShortcut: field.kind === 'area' ? 'mod+enter' : 'enter',
				onValueChange: next => {
					(values as unknown as Record<string, string>)[field.id] =
						field.kind === 'area' ? next : next.replace(/\r?\n/g, ' ');
					if (field.id === 'date') dateEdited = true;
					state.toast = '';
				},
				onSubmit: () => {
					if (field.id === 'clientId') trySubmit(frame);
					else focusField(frame, 1);
					frame.redraw();
				},
				// Focus callbacks are not change callbacks: redraw so the pointer and errors follow.
				onFocus: () => {
					state.focus = field.id;
					cursorToEnd.add(field.id);
					frame.redraw();
				},
				onBlur: () => {
					touched.add(field.id);
					if (field.id === 'url') fetchMeta();
					frame.redraw();
				}
			},
			root => {
				// Arriving in a field (often filled from flags or the page) types after its text.
				if (cursorToEnd.delete(field.id)) root.state.cursor = root.state.value.get().length;
				Textarea.Field(root, rect);
			}
		);
		const total = value ? wrapTextRows(value, rect.columns).length : 0;
		if (!focused && value) {
			// Show the start of the value, not wherever the cursor left it.
			paint(frame, rect, surface.raised);
			clampLines(value, rect.columns, rect.rows, ellipsis).forEach((line, i) =>
				text(frame, rect.x, rect.y + i, line, on(surface.raised, { fg: GH.bright }))
			);
		}
		return total > maxRows ? total : 0;
	};

	const drawLabel = (frame: Frame, field: FieldDef, x: number, y: number, width: number, hidden: number) => {
		const focused = state.focus === field.id;
		const label = width < 12 ? field.short : field.label;
		text(frame, x, y, focused ? g.pointer : ' ', { fg: GH.blue, bold: true });
		text(frame, x + 2, y, truncate(label, width - 2), { fg: focused ? GH.blue : GH.muted, bold: focused });
		// A field taller than it can show says so under its label.
		if (hidden > 0) text(frame, x + 2, y + 1, truncate(`${hidden} lines`, width - 2), { fg: GH.yellow });
	};

	const drawForm = (frame: Frame, rect: Rect, compact: boolean): number => {
		const labelWidth = compact ? 8 : 15;
		const fieldX = rect.x + labelWidth;
		const fieldWidth = Math.max(4, rect.columns - labelWidth);
		const descriptionMax = Math.max(3, Math.min(FIELDS[4].maxRows, rect.rows - 12));
		const heights = FIELDS.map(field =>
			fieldRows(field, fieldWidth, field.id === 'description' ? descriptionMax : field.maxRows)
		);
		const errorRows = FIELDS.filter(field => shown(field.id)).length;
		const notes = options.typeNote ? 1 : 0;
		const needed = heights.reduce((sum, rows) => sum + rows, 0) + errorRows + notes;
		const gap = needed + FIELDS.length - 1 <= rect.rows ? 1 : 0;
		let y = rect.y;

		FIELDS.forEach((field, i) => {
			const rows = heights[i];
			const fieldRect = { x: fieldX, y, columns: fieldWidth, rows };
			if (field.kind === 'choice') {
				const items = field.id === 'type' ? typeItems : visibilityItems();
				const value = field.id === 'type' ? values.type : values.visibility;
				if (field.id === 'visibility' && !items.some(item => item.value === value))
					values.visibility = 'public';
				Choice.Root(
					frame,
					{
						id: field.id,
						label: field.label,
						items,
						value: field.id === 'type' ? values.type : values.visibility,
						unicode,
						onValueChange: next => {
							if (field.id === 'type') values.type = next as ContributionType;
							else values.visibility = next as Visibility;
						},
						onFocus: () => {
							state.focus = field.id;
							frame.redraw();
						},
						onBlur: () => {
							touched.add(field.id);
							frame.redraw();
						}
					},
					root => Choice.Field(root, fieldRect)
				);
				drawLabel(frame, field, rect.x, y, labelWidth, 0);
			} else {
				const hidden = drawTextField(frame, field, fieldRect, rows);
				drawLabel(frame, field, rect.x, y, labelWidth, hidden);
			}
			y += rows;
			if (field.id === 'url' && state.fetching) {
				const spin = g.spinner[Math.floor(frame.time / 110) % g.spinner.length];
				text(frame, fieldX, y, truncate(`${spin} reading the page for a title and description`, fieldWidth), {
					fg: GH.gold
				});
				y++;
				frame.animate();
			} else if (field.id === 'type' && options.typeNote) {
				text(frame, fieldX, y++, truncate(options.typeNote, fieldWidth, ellipsis), { fg: GH.yellow });
			}
			const problem = shown(field.id);
			if (problem) {
				text(frame, fieldX, y++, truncate(`${g.cross} ${problem}`, fieldWidth, ellipsis), { fg: GH.red });
			}
			y += gap;
		});
		return y - rect.y;
	};

	const drawHeader = (frame: Frame, tall: boolean): number => {
		const { columns } = frame.rect;
		const clientId = values.clientId.trim();
		const mode = clientId ? `client:${clientId} ${g.dot} updates by client ID` : 'new contribution';
		const vis =
			values.visibility === 'private' ? 'private' : values.visibility === 'keep' ? 'visibility kept' : 'public';
		const status = `${mode} ${g.dot} ${vis}`;
		if (tall) {
			drawStar(frame, 2, 0, STAR_SMALL, frame.time < 900 ? starLook(frame.time, 0, 800) : STAR_DONE, depth);
			if (frame.time < 900) frame.animate();
			const x = 2 + STAR_SMALL.columns + 3;
			text(frame, x, 2, 'GitHub Stars', { fg: GH.muted });
			text(frame, x, 3, 'Add contribution', { fg: GH.bright, bold: true });
			text(frame, x, 5, truncate(status, columns - x - 1, ellipsis), { fg: clientId ? GH.purple : GH.muted });
			return STAR_SMALL.rows + 1;
		}
		paint(frame, { x: 0, y: 0, columns, rows: 1 }, surface.raised);
		let x = text(frame, 1, 0, `${g.star} `, on(surface.raised, { fg: GH.gold, bold: true }));
		x = text(frame, x, 0, 'Add contribution', on(surface.raised, { fg: GH.bright, bold: true }));
		const room = columns - x - 3;
		if (room > 10) {
			const right = truncate(status, room, ellipsis);
			text(
				frame,
				columns - widthOf(right) - 1,
				0,
				right,
				on(surface.raised, { fg: clientId ? GH.purple : GH.muted })
			);
		}
		return 2;
	};

	const drawFooter = (frame: Frame) => {
		const { columns, rows } = frame.rect;
		paint(frame, { x: 0, y: rows - 1, columns, rows: 1 }, surface.raised);
		const count = Object.keys(problems()).length;
		const field = FIELDS.find(candidate => candidate.id === state.focus);
		const d = ` ${g.dot} `;
		const keys =
			state.phase === 'done'
				? 'any key to close'
				: field?.kind === 'area'
					? ['enter new line', 'tab next field', 'ctrl+s submit', 'esc cancel'].join(d)
					: field?.kind === 'choice'
						? [`${unicode ? '←/→' : 'left/right'} change`, 'tab next', 'ctrl+s submit', 'esc cancel'].join(
								d
							)
						: ['enter next', 'tab/shift+tab move', 'ctrl+s submit', 'esc cancel'].join(d);
		const right = state.toast || (count === 0 ? 'ready to submit' : `${count} to fix`);
		const rightWidth = widthOf(right);
		const room = columns - rightWidth - 4;
		text(frame, 1, rows - 1, truncate(keys, Math.max(0, room), ellipsis), on(surface.raised, { fg: GH.muted }));
		if (rightWidth + 2 < columns) {
			text(
				frame,
				columns - rightWidth - 1,
				rows - 1,
				right,
				on(surface.raised, {
					fg: state.toast ? GH.yellow : count === 0 ? GH.green : GH.muted
				})
			);
		}
	};

	const centered = (frame: Frame, width: number, height: number): Rect => ({
		x: Math.max(0, Math.floor((frame.rect.columns - width) / 2)),
		y: Math.max(0, Math.floor((frame.rect.rows - height) / 2)),
		columns: Math.min(width, frame.rect.columns),
		rows: Math.min(height, frame.rect.rows)
	});

	const drawConfirm = (frame: Frame) => {
		const rect = centered(frame, Math.min(64, frame.rect.columns - 4), 8);
		Dialog.Root(
			frame,
			{
				id: 'confirm',
				label: 'Submit',
				title: 'Submit',
				open: state.phase === 'confirm',
				onOpenChange: open => {
					if (!open && state.phase === 'confirm') state.phase = 'editing';
				},
				keys: (key: Key) => {
					const char = key.name === 'char' ? key.text.toLowerCase() : '';
					if (char === 'y' || key.name === 'enter') {
						save();
						return true;
					}
					if (char === 'n') {
						state.phase = 'editing';
						return true;
					}
					return false;
				}
			},
			root =>
				Dialog.Content(root, rect, () => {
					const inner = { x: rect.x + 2, y: rect.y + 1, columns: rect.columns - 4 };
					const style = (over: StyleInput) => on(surface.overlay, over);
					const meta = typeMeta(values.type);
					const verb = values.clientId.trim()
						? `Save to client ID ${values.clientId.trim()}?`
						: 'Add it to your GitHub Stars profile?';
					text(
						frame,
						inner.x,
						inner.y + 1,
						truncate(verb, inner.columns, ellipsis),
						style({ fg: GH.bright, bold: true })
					);
					const summary = `${unicode ? meta.icon : `[${meta.ascii}]`} ${values.type} ${g.dot} ${values.title.trim()}`;
					text(
						frame,
						inner.x,
						inner.y + 2,
						truncate(summary, inner.columns, ellipsis),
						style({ fg: meta.color })
					);
					text(
						frame,
						inner.x,
						inner.y + 4,
						truncate(`y/enter submit ${g.dot} n/esc back`, inner.columns, ellipsis),
						style({ fg: GH.muted })
					);
				})
		);
	};

	const drawOverlay = (frame: Frame, lines: { value: string; style: StyleInput }[], art: boolean, since: number) => {
		const width = Math.min(frame.rect.columns - 2, Math.max(40, ...lines.map(line => widthOf(line.value) + 6)));
		const withArt = art && depth !== 'plain' && unicode && frame.rect.rows >= STAR_SMALL.rows + lines.length + 6;
		const height = lines.length + 4 + (withArt ? STAR_SMALL.rows + 1 : 0);
		const rect = centered(frame, width, height);
		paint(frame, rect, surface.overlay);
		const inner = drawBox(frame.cells, rect, {
			border: unicode ? 'rounded' : 'ascii',
			style: frame.styles.style(on(surface.overlay, { fg: GH.border }))
		});
		let y = inner.y + 1;
		if (withArt) {
			const sx = inner.x + Math.floor((inner.columns - STAR_SMALL.columns) / 2);
			drawStar(frame, sx, y, STAR_SMALL, since < 700 ? starLook(since, 0, 600) : STAR_DONE, depth);
			// A ring of sparkles bursts out of the star.
			if (since < 900) {
				const p = since / 900;
				const colors: Hex[] = [GH.gold, GH.yellow, GH.purple, GH.blue, GH.green, GH.pink];
				for (let i = 0; i < 14; i++) {
					const angle = (i / 14) * Math.PI * 2;
					const r = 7 + p * Math.min(18, inner.columns / 2 - 8);
					const px = Math.round(sx + STAR_SMALL.columns / 2 + Math.cos(angle) * r * 1.2);
					const py = Math.round(y + STAR_SMALL.rows / 2 + Math.sin(angle) * r * 0.4);
					if (
						px <= inner.x ||
						px >= inner.x + inner.columns - 1 ||
						py < inner.y ||
						py >= inner.y + inner.rows
					)
						continue;
					text(
						frame,
						px,
						py,
						g.sparkles[(i + Math.floor(since / 120)) % g.sparkles.length],
						on(surface.overlay, {
							fg: mix(colors[i % colors.length], GH.overlay, p * 0.7)
						})
					);
				}
			}
			y += STAR_SMALL.rows + 1;
		}
		for (const line of lines) {
			const value = truncate(line.value, inner.columns - 2, ellipsis);
			text(
				frame,
				inner.x + Math.max(1, Math.floor((inner.columns - widthOf(value)) / 2)),
				y++,
				value,
				on(surface.overlay, line.style)
			);
		}
	};

	const view = (frame: Frame) => {
		redraw = () => frame.redraw();
		const { columns, rows } = frame.rect;
		paint(frame, frame.rect, surface.background);
		const compact = columns < 60;
		const sideBySide = columns >= 100;
		// The big star only beside a preview: under 100 columns the rows go to the preview.
		const tall = sideBySide && rows >= 32 && depth !== 'plain' && unicode;
		const top = drawHeader(frame, tall);
		const bottom = rows - 1;
		const page = {
			x: compact ? 0 : 1,
			y: top,
			columns: columns - (compact ? 0 : 2),
			rows: Math.max(1, bottom - top - 1)
		};
		const card: PreviewInput = { ...values, type: values.type };

		if (sideBySide) {
			const formWidth = Math.floor(page.columns * 0.58);
			const form = { ...page, columns: formWidth };
			drawForm(frame, form, compact);
			const preview = { x: page.x + formWidth + 2, y: page.y, columns: page.columns - formWidth - 2, rows: 0 };
			preview.rows = Math.min(page.rows, previewHeight(card, preview.columns));
			drawPreviewCard(frame, preview, card, unicode);
		} else {
			// Leave the preview a few rows: the gaps between fields go first.
			const used = drawForm(frame, { ...page, rows: Math.max(1, page.rows - PREVIEW_MIN) }, compact);
			const rest = page.rows - used;
			const preview = { x: page.x, y: page.y + used, columns: page.columns, rows: 0 };
			preview.rows = Math.min(rest, previewHeight(card, preview.columns));
			if (preview.rows >= 5) drawPreviewCard(frame, preview, card, unicode);
			else if (rest > 0) {
				text(
					frame,
					page.x + 2,
					page.y + used,
					truncate(
						`${unicode ? '▾' : 'v'} make the terminal taller to see the preview`,
						page.columns - 2,
						ellipsis
					),
					{
						fg: GH.muted
					}
				);
			}
		}

		drawFooter(frame);
		drawConfirm(frame);

		if (state.phase === 'saving') {
			const spin = g.spinner[Math.floor(frame.time / 110) % g.spinner.length];
			const verb = values.clientId.trim() ? 'Saving' : 'Adding';
			drawOverlay(
				frame,
				[{ value: `${spin} ${verb} your contribution${ellipsis}`, style: { fg: GH.gold, bold: true } }],
				false,
				0
			);
			frame.animate();
		}
		if (state.phase === 'done' && state.outcome) {
			if (doneAt < 0) doneAt = frame.time;
			const since = frame.time - doneAt;
			drawOverlay(
				frame,
				[
					{
						value: `${g.check} ${state.outcome.verb} on your GitHub Stars profile!`,
						style: { fg: GH.green, bold: true }
					},
					{ value: state.outcome.message.replace(/^✓ /, ''), style: { fg: GH.muted } }
				],
				true,
				since
			);
			if (since > 2400) exit({ status: 'done', outcome: state.outcome });
			else frame.animate();
		}
	};

	const keys = (key: Key, frame: Frame): boolean => {
		if (state.phase === 'done') {
			if (state.outcome) exit({ status: 'done', outcome: state.outcome });
			return true;
		}
		if (matchesShortcut(key, 'ctrl+c')) {
			exit({ status: 'cancelled' });
			return true;
		}
		if (state.phase === 'saving') return true;
		if (state.phase !== 'editing') return false;
		if (key.name === 'escape') {
			exit({ status: 'cancelled' });
			return true;
		}
		if (matchesShortcut(key, 'ctrl+s')) {
			trySubmit(frame);
			return true;
		}
		if (key.name === 'down') {
			focusField(frame, 1);
			return true;
		}
		if (key.name === 'up') {
			focusField(frame, -1);
			return true;
		}
		if (key.name === 'enter') {
			// Enter on Type or Visibility goes to the next field.
			focusField(frame, 1);
			return true;
		}
		return false;
	};

	// Flags can bring a URL: read its page straight away, as leaving the URL field would.
	if (values.url.trim()) fetchMeta();

	const app: AppOptions = { view, keys, theme: formTheme, ...(unicode ? {} : { glyphs: asciiGlyphs }) };
	return { app, state };
};

/** Run the form full screen until it is done, cancelled, or fails. Gives the terminal back first. */
export const runAddForm = (options: Omit<AddFormOptions, 'onExit'>): Promise<FormExit> =>
	new Promise(resolve => {
		let running: ReturnType<typeof runApp> | null = null;
		let result: FormExit | null = null;
		const { app } = addFormApp({
			...options,
			onExit: exit => {
				result = exit;
				running?.stop();
			}
		});
		running = runApp({ ...app, output: process.stdout, input: terminalInput() });
		// Stopped some other way (e.g. the terminal went away): treat it as cancelled.
		running.done().then(() => resolve(result ?? { status: 'cancelled' }));
	});

/** Display width check used by tests and callers: true when no line is wider than `columns`. */
export const fits = (lines: string[], columns: number) => lines.every(line => widthOf(line) <= columns);

/** Inputs are re-exported for tests that type into fields. */
export { Input };
