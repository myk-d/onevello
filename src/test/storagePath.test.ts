import { describe, expect, it } from 'vitest';
import { extractStoragePath } from '../../functions/src/storagePath';

describe('extractStoragePath (Cloud Function storage cleanup)', () => {
	it('extracts message_media path from Firebase Storage download URLs', () => {
		expect(
			extractStoragePath(
				'https://firebasestorage.googleapis.com/v0/b/my-proj.appspot.com/o/message_media%2F1733330000000_uuid-1234?alt=media&token=abc',
			),
		).toBe('message_media/1733330000000_uuid-1234');

		expect(
			extractStoragePath(
				'https://firebasestorage.googleapis.com/v0/b/my-proj.firebasestorage.app/o/message_media%2F1733330000000_legacy%20file.pdf?alt=media',
			),
		).toBe('message_media/1733330000000_legacy file.pdf');
	});

	it('rejects paths outside message_media, nested paths, traversal, and invalid URLs', () => {
		expect(extractStoragePath('https://firebasestorage.googleapis.com/v0/b/my-proj/o/other_dir%2Ffile.json?alt=media')).toBeNull();
		expect(extractStoragePath('https://firebasestorage.googleapis.com/v0/b/my-proj/o/message_media%2Fsub%2Ffile.json?alt=media')).toBeNull();
		expect(extractStoragePath('https://firebasestorage.googleapis.com/v0/b/my-proj/o/message_media%2F..%2Fsecret.json?alt=media')).toBeNull();
		expect(extractStoragePath('https://example.com/message_media/file.json')).toBeNull();
		expect(extractStoragePath('not-a-url')).toBeNull();
	});
});
