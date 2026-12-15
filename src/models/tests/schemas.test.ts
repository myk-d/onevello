import dayjs from 'dayjs';
import { Timestamp } from 'firebase/firestore';
import { describe, expect, it } from 'vitest';
import { BannerSchema } from '../Banner/banner';
import { CreateMessageSchema, MessageSchema } from '../Message/message';
import { PassphraseSchema } from '../Passphrase/passphrase';

const form = (expiration: string) => ({
	text: 'secret',
	passphrase: 'long-enough-passphrase',
	createdAt: dayjs().toISOString(),
	oneTime: true,
	expiration,
});

describe('CreateMessageSchema expiration', () => {
	it('accepts a date within 30 days', () => {
		expect(CreateMessageSchema.safeParse(form(dayjs().add(30, 'day').subtract(1, 'minute').toISOString())).success).toBe(true);
		expect(CreateMessageSchema.safeParse(form(dayjs().add(1, 'hour').toISOString())).success).toBe(true);
	});

	it('rejects a date beyond 30 days or in the past', () => {
		expect(CreateMessageSchema.safeParse(form(dayjs().add(31, 'day').toISOString())).success).toBe(false);
		expect(CreateMessageSchema.safeParse(form(dayjs().subtract(1, 'minute').toISOString())).success).toBe(false);
	});
});

describe('CreateMessageSchema passphrase policy', () => {
	const withPassphrase = (passphrase: string) => ({
		...form(dayjs().add(1, 'hour').toISOString()),
		passphrase,
	});

	it('rejects passphrases shorter than 12 characters', () => {
		const res = CreateMessageSchema.safeParse(withPassphrase('Ab1!short'));
		expect(res.success).toBe(false);
		if (!res.success) {
			expect(res.error.issues[0].message).toBe('form.passphraseTooShort');
		}
	});

	it('blocks weak passphrases even at 12+ characters', () => {
		const res = CreateMessageSchema.safeParse(withPassphrase('abcdefghijkl'));
		expect(res.success).toBe(false);
		if (!res.success) {
			expect(res.error.issues[0].message).toBe('form.passphraseWeak');
		}
	});

	it('accepts fair and strong passphrases of 12+ characters', () => {
		expect(CreateMessageSchema.safeParse(withPassphrase('passphrase12')).success).toBe(true);
		expect(CreateMessageSchema.safeParse(withPassphrase('Abcdef12345!')).success).toBe(true);
	});
});

describe('PassphraseSchema (reveal)', () => {
	it('accepts any non-empty passphrase so legacy short secrets still open', () => {
		expect(PassphraseSchema.safeParse({ passphrase: 'a' }).success).toBe(true);
		expect(PassphraseSchema.safeParse({ passphrase: 'abc' }).success).toBe(true);
		expect(PassphraseSchema.safeParse({ passphrase: 'long-enough-passphrase' }).success).toBe(true);
	});

	it('rejects empty or whitespace-only passphrases', () => {
		expect(PassphraseSchema.safeParse({ passphrase: '' }).success).toBe(false);
		expect(PassphraseSchema.safeParse({ passphrase: '   ' }).success).toBe(false);
	});
});

describe('MessageSchema expiration', () => {
	const base = {
		id: 'x', createdAt: '2026-12-04T10:00:00.000Z', oneTime: false,
		ctB64: 'a', tagB64: 'b', ivB64: 'c', saltB64: 'd', passwordSaltB64: 'e', seq: 1, algo: 'AES-GCM', ts: 1,
	};
	it('accepts a Timestamp (new) and an ISO string (legacy), with or without SDK 4.0 kdf fields', () => {
		expect(MessageSchema.safeParse({ ...base, expiration: Timestamp.now() }).success).toBe(true);
		expect(MessageSchema.safeParse({ ...base, expiration: '2026-12-05T10:00:00.000Z' }).success).toBe(true);
		expect(
			MessageSchema.safeParse({
				...base,
				expiration: Timestamp.now(),
				kdf: 'argon2id',
				kdfParams: { memorySize: 65536, iterations: 3, parallelism: 1, hashLength: 32 },
			}).success,
		).toBe(true);
	});
});

describe('BannerSchema link', () => {
	const banner = (link: string) => ({
		id: 'b', link, imageUrl: { en: 'https://x/i.png', uk: 'https://x/i.png' }, text: { en: 't', uk: 't' }, appName: 'App', isActive: true,
	});
	it('accepts https links only', () => {
		expect(BannerSchema.safeParse(banner('https://example.com/app')).success).toBe(true);
		expect(BannerSchema.safeParse(banner('http://example.com/app')).success).toBe(false);
		expect(BannerSchema.safeParse(banner('javascript:alert(1)')).success).toBe(false);
	});
});
