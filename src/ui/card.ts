import chalk from 'chalk';
import { truncate, widthOf, wrap } from 'tui';
import { GH, glyph, typeMeta } from './palette.js';

export interface CardInput {
	type: string;
	title: string;
	description: string;
	url: string;
	date: string;
	/** true: private, false: public, undefined: public on create / unchanged on update. */
	private?: boolean;
	clientId?: string;
}

const pad = (value: string, width: number) => value + ' '.repeat(Math.max(0, width - widthOf(value)));

/**
 * A preview of the contribution as a card, the way it will read on the profile.
 * Returns plain lines with ANSI colour; `width` is the whole card, border included.
 */
export const renderCard = (card: CardInput, width: number, unicode: boolean): string[] => {
	const g = glyph(unicode);
	const meta = typeMeta(card.type);
	const inner = Math.max(20, width - 4);
	const b = unicode
		? { tl: '╭', tr: '╮', bl: '╰', br: '╯', h: '─', v: '│' }
		: { tl: '+', tr: '+', bl: '+', br: '+', h: '-', v: '|' };
	const border = chalk.hex(GH.border);

	const row = (left: string, leftStyle: (s: string) => string, right = '', rightStyle = (s: string) => s) => {
		const rightWidth = widthOf(right);
		const room = Math.max(1, inner - rightWidth - (right ? 1 : 0));
		const shown = truncate(left, room);
		return `${border(b.v)} ${leftStyle(pad(shown, inner - rightWidth))}${rightStyle(right)} ${border(b.v)}`;
	};

	const badge = unicode ? `${meta.icon} ${card.type}` : `[${meta.ascii}] ${card.type}`;
	const visibility =
		card.private === true
			? `${unicode ? '🔒 ' : ''}private`
			: card.private === false
				? 'public'
				: card.clientId
					? 'visibility unchanged'
					: 'public';
	const description = wrap(card.description.replace(/\s+/g, ' ').trim(), inner).slice(0, 3);
	if (wrap(card.description.replace(/\s+/g, ' ').trim(), inner).length > 3 && description.length === 3) {
		description[2] = truncate(`${description[2]}…`, inner);
	}

	const title = ` ${g.star} Preview `;
	const top = `${border(b.tl + b.h)}${chalk.hex(GH.gold)(title)}${border(b.h.repeat(Math.max(0, inner + 1 - widthOf(title))) + b.tr)}`;

	const lines = [
		top,
		row(badge, chalk.hex(meta.color).bold, card.date.slice(0, 10), chalk.hex(GH.green)),
		row(
			card.title,
			chalk.hex(GH.bright).bold,
			visibility,
			card.private ? chalk.hex(GH.purple) : chalk.hex(GH.muted)
		),
		...description.map(line => row(line, chalk.hex(GH.fg))),
		row(card.url, chalk.hex(GH.blue).underline),
		...(card.clientId ? [row(`client:${card.clientId}`, chalk.hex(GH.muted))] : []),
		border(b.bl + b.h.repeat(inner + 2) + b.br)
	];
	// Truncation adds "…"; keep the ASCII card pure ASCII (same width).
	return unicode ? lines : lines.map(line => line.replace(/…/g, '.'));
};
