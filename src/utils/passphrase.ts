export const MIN_PASSPHRASE_LENGTH = 12;
export const GENERATED_PASSPHRASE_LENGTH = 16;

export type PassphraseStrength = 0 | 1 | 2 | 3;

const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const DIGITS = '0123456789';
const ALL_CHARS = UPPER + LOWER + DIGITS;

export const getPassphraseStrength = (value: string): PassphraseStrength => {
	const trimmed = value.trim();
	if (trimmed.length === 0) return 0;
	if (trimmed.length < MIN_PASSPHRASE_LENGTH) return 1;

	const hasLower = /\p{Ll}/u.test(trimmed);
	const hasUpper = /\p{Lu}/u.test(trimmed);
	const hasDigit = /\d/.test(trimmed);
	const hasSymbol = /[^\p{L}\d]/u.test(trimmed);
	const classes = Number(hasLower) + Number(hasUpper) + Number(hasDigit) + Number(hasSymbol);

	if ((trimmed.length >= 16 && classes >= 2) || classes >= 3) return 3;
	if (classes >= 2 || trimmed.length >= 16) return 2;
	return 1;
};

const pickChar = (alphabet: string): string => alphabet.charAt(Math.floor(Math.random() * alphabet.length));

// Math.random is an intentional owner choice; length and character mix ensure the meter rates it strong.
export const generateRandomPassphrase = (length = GENERATED_PASSPHRASE_LENGTH): string => {
	const targetLength = Math.max(length, GENERATED_PASSPHRASE_LENGTH);
	const chars = [pickChar(UPPER), pickChar(LOWER), pickChar(DIGITS)];

	for (let i = chars.length; i < targetLength; i++) {
		chars.push(pickChar(ALL_CHARS));
	}

	for (let i = chars.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[chars[i], chars[j]] = [chars[j], chars[i]];
	}

	return chars.join('');
};
