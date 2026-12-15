import { Timestamp } from 'firebase/firestore';
import { describe, expect, it } from 'vitest';
import { expirationToDate, isTimestamp, toStoredExpiration } from '../expiration';

describe('expiration', () => {
	it('stores new expirations as a Firestore Timestamp', () => {
		const stored = toStoredExpiration('2026-12-05T10:00:00.000Z');
		expect(stored).toBeInstanceOf(Timestamp);
		expect(stored.toDate().toISOString()).toBe('2026-12-05T10:00:00.000Z');
	});

	it('reads both a Timestamp and a legacy ISO string', () => {
		const iso = '2026-12-05T10:00:00.000Z';
		expect(expirationToDate(Timestamp.fromDate(new Date(iso))).toISOString()).toBe(iso);
		expect(expirationToDate(iso).toISOString()).toBe(iso);
	});

	it('tells a Timestamp from a string', () => {
		expect(isTimestamp(Timestamp.now())).toBe(true);
		expect(isTimestamp('2026-12-05T10:00:00.000Z')).toBe(false);
		expect(isTimestamp(null)).toBe(false);
	});

	it('gives an invalid date for a missing value', () => {
		expect(Number.isNaN(expirationToDate(undefined).getTime())).toBe(true);
	});
});
