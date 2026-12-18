/** Test helpers for boxes drawn on a tui screen, measured in display columns. */
import { expect } from 'vitest';
import { widthOf } from 'tui';

/**
 * The character at a display column, or '' when that column is the second half of a wide one.
 * Code points are enough here: the test text has no joined emoji sequences.
 */
export const charAt = (line: string, column: number): string => {
	let at = 0;
	for (const segment of Array.from(line)) {
		if (at === column) return segment;
		at += widthOf(segment);
		if (at > column) return '';
	}
	return ' ';
};
const columnOf = (line: string, char: string, from = 0) => {
	let at = 0;
	for (const segment of Array.from(line)) {
		if (segment === char && at >= from) return at;
		at += widthOf(segment);
	}
	return -1;
};

/**
 * Every rounded box on screen: its left and right borders sit in the same column on every row,
 * and its corners close. Returns how many boxes it checked.
 */
export const expectBoxesAligned = (screen: string[], title?: string) => {
	let boxes = 0;
	screen.forEach((line, top) => {
		let left = columnOf(line, '╭');
		while (left >= 0) {
			const right = columnOf(line, '╮', left);
			// A dialog may cover part of another box; check only the one asked for.
			if (title && !line.includes(`╭ ${title}`)) {
				left = columnOf(line, '╭', right + 1);
				continue;
			}
			expect(right, `no ╮ for the box at row ${top}`).toBeGreaterThan(left);
			let y = top + 1;
			while (y < screen.length && charAt(screen[y], left) !== '╰') {
				expect(charAt(screen[y], left), `left border, row ${y}:\n${screen[y]}`).toBe('│');
				expect(charAt(screen[y], right), `right border, row ${y}:\n${screen[y]}`).toBe('│');
				y++;
			}
			expect(y, 'box never closes').toBeLessThan(screen.length);
			expect(charAt(screen[y], right), `bottom right corner, row ${y}`).toBe('╯');
			boxes++;
			left = columnOf(line, '╭', right + 1);
		}
	});
	return boxes;
};
