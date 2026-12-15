import dayjs from 'dayjs';
import z from 'zod';
import { isTimestamp, MAX_EXPIRATION_DAYS } from '../../utils/expiration';
import { getPassphraseStrength, MIN_PASSPHRASE_LENGTH } from '../../utils/passphrase';
import type { Timestamp } from 'firebase/firestore';

export const MAX_SECRET_LENGTH = 10_000;

const MessageMetadata = {
	createdAt: z.string(),
	oneTime: z.boolean(),
};

// Stored: a Timestamp for new secrets, an ISO string for secrets created before ONE-16.
const StoredExpiration = z.union([z.string(), z.custom<Timestamp>(isTimestamp)]);

// Form value (ISO string): in the future and at most MAX_EXPIRATION_DAYS ahead, as the Firestore rules require.
const FormExpiration = z.string().refine(
	(value) => {
		const date = dayjs(value);
		return date.isValid() && date.isAfter(dayjs()) && !date.isAfter(dayjs().add(MAX_EXPIRATION_DAYS, 'day'));
	},
	{ message: `Expiration must be within ${MAX_EXPIRATION_DAYS} days` },
);

const Argon2idParamsSchema = z.object({
	memorySize: z.number(),
	iterations: z.number(),
	parallelism: z.number(),
	hashLength: z.number(),
});

const Pbkdf2ParamsSchema = z.object({
	iterations: z.number(),
	hash: z.literal('SHA-256'),
});

export const MessageSchema = z.object({
	id: z.string(),
	...MessageMetadata,
	expiration: StoredExpiration,
	ctB64: z.string(),
	tagB64: z.string(),
	ivB64: z.string(),
	saltB64: z.string(),
	passwordSaltB64: z.string(),
	seq: z.number(),
	algo: z.enum(['AES-GCM', 'AES-GCM-DET']),
	ts: z.number(),
	version: z.number().optional(),
	keyLengthBits: z.union([z.literal(128), z.literal(192), z.literal(256)]).optional(),
	kdf: z.enum(['argon2id', 'pbkdf2']).optional(),
	kdfParams: z.union([Argon2idParamsSchema, Pbkdf2ParamsSchema]).optional(),
	fileUrl: z.string().optional(),
	// New secrets: JSON of the encrypted {name, type} package (same passphrase). Legacy secrets: plain fileName/fileType.
	fileMeta: z.string().optional(),
	fileName: z.string().optional(),
	fileType: z.string().optional(),
	attempts: z.number().optional(),
	userId: z.string().optional(),
	opened: z.boolean().optional(),
});

export const CreateMessageSchema = z
	.object({
		text: z
			.string()
			.trim()
			.min(1, { message: 'Secret text is required' })
			.max(MAX_SECRET_LENGTH, { message: `Max ${MAX_SECRET_LENGTH.toLocaleString()} characters` }),
		passphrase: z
			.string()
			.trim()
			.min(MIN_PASSPHRASE_LENGTH, { message: 'form.passphraseTooShort' })
			.refine((value) => getPassphraseStrength(value) >= 2, { message: 'form.passphraseWeak' }),
		...MessageMetadata,
		expiration: FormExpiration,
	})
	.partial({ expiration: true });

export type MessageType = z.infer<typeof MessageSchema>;
export type CreateMessageType = z.infer<typeof CreateMessageSchema>;
