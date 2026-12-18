import { describe, it, expect } from 'vitest';
import { widthOf } from 'tui';
import { renderCard } from '../../ui/card.js';

const strip = (value: string) => value.replace(/\x1b\[[0-9;]*m/g, '');

const card = {
	type: 'SPEAKING',
	title: 'Node.js CLIs at Some Conf',
	description: 'Talk about building CLIs. '.repeat(12),
	url: 'https://example.com/talk',
	date: '2026-05-10'
};

describe('preview card', () => {
	it('draws a box with the type, date, title, description and URL', () => {
		const lines = renderCard(card, 60, true).map(strip);
		expect(lines[0]).toContain('★ Preview');
		expect(lines[1]).toContain('🎤 SPEAKING');
		expect(lines[1]).toContain('2026-05-10');
		expect(lines[2]).toContain('Node.js CLIs at Some Conf');
		expect(lines[2]).toContain('public');
		expect(lines.join('\n')).toContain('https://example.com/talk');
		// Every line is exactly as wide as the card.
		expect(lines.every(line => widthOf(line) === 60)).toBe(true);
		// Long descriptions are cut to three lines with an ellipsis.
		expect(lines.filter(line => line.includes('Talk about'))).toHaveLength(3);
		expect(lines.join('\n')).toContain('…');
	});

	it('shows private, and "visibility unchanged" for an update by client ID', () => {
		expect(renderCard({ ...card, private: true }, 60, true).map(strip)[2]).toContain('🔒 private');
		const update = renderCard({ ...card, clientId: 'talk:conf' }, 60, true).map(strip);
		expect(update[2]).toContain('visibility unchanged');
		expect(update.join('\n')).toContain('client:talk:conf');
	});

	it('has an ASCII fallback', () => {
		const lines = renderCard(card, 50, false).map(strip);
		expect(lines.every(line => /^[\x20-\x7e]*$/.test(line))).toBe(true);
		expect(lines[1]).toContain('[SPK] SPEAKING');
	});
});
