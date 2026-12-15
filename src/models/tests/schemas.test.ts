import dayjs from 'dayjs';
import { Timestamp } from 'firebase/firestore';
import { describe, expect, it } from 'vitest';
import { BannerSchema } from '../Banner/banner';
import { CreateMessageSchema, MessageSchema } from '../Message/message';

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

describe('MessageSchema expiration', () => {
	const base = {
		id: 'x', createdAt: '2026-12-04T10:00:00.000Z', oneTime: false,
		ctB64: 'a', tagB64: 'b', ivB64: 'c', saltB64: 'd', passwordSaltB64: 'e', seq: 1, algo: 'AES-GCM', ts: 1,
	};
	it('accepts a Timestamp (new) and an ISO string (legacy)', () => {
		expect(MessageSchema.safeParse({ ...base, expiration: Timestamp.now() }).success).toBe(true);
		expect(MessageSchema.safeParse({ ...base, expiration: '2026-12-05T10:00:00.000Z' }).success).toBe(true);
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
