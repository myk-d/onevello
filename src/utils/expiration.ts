import { Timestamp } from 'firebase/firestore';

/** Longest lifetime of a secret. The Firestore rules allow 30 days (+1 h for clock skew). */
export const MAX_EXPIRATION_DAYS = 30;

/** New secrets store a Firestore Timestamp; secrets created before ONE-16 store an ISO string. */
export type StoredExpiration = string | Timestamp;

export const isTimestamp = (value: unknown): value is Timestamp =>
	typeof value === 'object' && value !== null && typeof (value as Timestamp).toDate === 'function';

export const expirationToDate = (value: StoredExpiration | undefined): Date =>
	isTimestamp(value) ? value.toDate() : new Date(value ?? Number.NaN);

export const toStoredExpiration = (iso: string): Timestamp => Timestamp.fromDate(new Date(iso));
