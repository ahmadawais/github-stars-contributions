import { describe, it, expect } from 'vitest';
import {
	buildPayload,
	checkType,
	checkUrl,
	isValidClientId,
	recordsFrom,
	toApiDate
} from '../../utils/contribution.js';

describe('contribution helpers', () => {
	it('checkType accepts the nine API types, case-insensitively', () => {
		for (const type of [
			'SPEAKING',
			'BLOGPOST',
			'ARTICLE_PUBLICATION',
			'HACKATHON',
			'OPEN_SOURCE_PROJECT',
			'VIDEO',
			'PODCAST',
			'EVENT_ORGANIZATION',
			'OTHER'
		]) {
			expect(checkType(type)).toEqual({ ok: true, type });
		}
		expect(checkType(' podcast ')).toEqual({ ok: true, type: 'PODCAST' });
	});

	it('checkType flags legacy types with hints', () => {
		expect(checkType('VIDEO_PODCAST')).toMatchObject({
			ok: false,
			legacy: true,
			error: expect.stringContaining('VIDEO or PODCAST')
		});
		expect(checkType('forum')).toMatchObject({ ok: false, legacy: true, error: expect.stringContaining('OTHER') });
		expect(checkType('NOPE')).toMatchObject({ ok: false, legacy: false });
		expect(checkType(undefined)).toMatchObject({ ok: false });
	});

	it('checkUrl requires an http(s) URL', () => {
		expect(checkUrl(undefined)).toMatch(/required/);
		expect(checkUrl('')).toMatch(/required/);
		expect(checkUrl('ftp://x.com')).toMatch(/http/);
		expect(checkUrl('not a url')).toMatch(/http/);
		expect(checkUrl('http://www.example.com')).toBeUndefined();
	});

	it('isValidClientId follows the API rules', () => {
		expect(isValidClientId('my-client-id')).toBe(true);
		expect(isValidClientId('a:b.c_d-e')).toBe(true);
		expect(isValidClientId('a'.repeat(255))).toBe(true);
		expect(isValidClientId('a'.repeat(256))).toBe(false);
		expect(isValidClientId('')).toBe(false);
		expect(isValidClientId('has space')).toBe(false);
		expect(isValidClientId('slash/no')).toBe(false);
	});

	it('toApiDate converts dates and rejects bad ones', () => {
		expect(toApiDate('1967-01-01')).toBe('1967-01-01T00:00:00.000Z');
		expect(toApiDate('2024-01-15T10:00:00.000Z')).toBe('2024-01-15T10:00:00.000Z');
		expect(toApiDate('2024-02-31')).toBeUndefined();
		expect(toApiDate('01/15/2024')).toBeUndefined();
		expect(toApiDate(20240115)).toBeUndefined();
	});

	it('buildPayload only includes private when it is a boolean', () => {
		const base = {
			type: 'SPEAKING' as const,
			title: ' T ',
			description: ' D ',
			url: 'https://x.com',
			date: '2024-01-15'
		};
		expect(buildPayload(base)).toEqual({
			type: 'SPEAKING',
			title: 'T',
			description: 'D',
			url: 'https://x.com',
			date: '2024-01-15T00:00:00.000Z'
		});
		expect(buildPayload({ ...base, private: false }).private).toBe(false);
		expect(buildPayload({ ...base, private: true }).private).toBe(true);
	});

	it('recordsFrom reads data arrays, single records, and bare records', () => {
		expect(recordsFrom({ data: [{ id: 'a' }] })).toEqual([{ id: 'a' }]);
		expect(recordsFrom({ data: { id: 'b' } })).toEqual([{ id: 'b' }]);
		expect(recordsFrom({ id: 'c' })).toEqual([{ id: 'c' }]);
		expect(recordsFrom(undefined)).toEqual([]);
	});
});
