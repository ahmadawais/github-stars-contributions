/** Text that has to fit a box: wrapped and cut by display width, never by string length. */
import { truncate, widthOf, wrap } from 'tui';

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
