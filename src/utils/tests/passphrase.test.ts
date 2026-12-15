import { describe, expect, it } from 'vitest';
import {
	GENERATED_PASSPHRASE_LENGTH,
	generateRandomPassphrase,
	getPassphraseStrength,
	MIN_PASSPHRASE_LENGTH,
} from '../passphrase';

describe('passphrase strength and generator', () => {
	it('returns 0 for empty or whitespace-only values', () => {
		expect(getPassphraseStrength('')).toBe(0);
		expect(getPassphraseStrength('   ')).toBe(0);
	});

	it('rates passphrases shorter than 12 characters as weak', () => {
		expect(MIN_PASSPHRASE_LENGTH).toBe(12);
		expect(getPassphraseStrength('abc')).toBe(1);
		expect(getPassphraseStrength('Ab1!short')).toBe(1);
		expect(getPassphraseStrength('Abcdef1234!')).toBe(1); // 11 chars
	});

	it('rates 12-15 char single-class passphrases as weak', () => {
		expect(getPassphraseStrength('aaaaaaaaaaaa')).toBe(1);
		expect(getPassphraseStrength('123456789012')).toBe(1);
		expect(getPassphraseStrength('abcdefghijklmno')).toBe(1);
	});

	it('rates 12+ char multi-class passphrases as fair or strong', () => {
		expect(getPassphraseStrength('passphrase12')).toBe(2);
		expect(getPassphraseStrength('CorrectHorse')).toBe(2);
		expect(getPassphraseStrength('Abcdef123456')).toBe(3);
		expect(getPassphraseStrength('Abcdef12345!')).toBe(3);
		expect(getPassphraseStrength('correct horse battery staple')).toBe(3);
	});

	it('generates at least 16 characters always rated strong', () => {
		expect(GENERATED_PASSPHRASE_LENGTH).toBeGreaterThanOrEqual(16);
		for (let i = 0; i < 50; i++) {
			const passphrase = generateRandomPassphrase();
			expect(passphrase.length).toBeGreaterThanOrEqual(16);
			expect(getPassphraseStrength(passphrase)).toBe(3);
		}
	});
});
