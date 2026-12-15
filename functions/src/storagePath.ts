const MESSAGE_MEDIA_PREFIX = 'message_media/';
const STORAGE_OBJECT_RE = /\/v0\/b\/[^/]+\/o\/(.+)$/;

// Extracts a safe Storage object path under message_media/ from a Firebase Storage download URL.
export const extractStoragePath = (fileUrl: string): string | null => {
	try {
		const url = new URL(fileUrl);
		const match = url.pathname.match(STORAGE_OBJECT_RE);
		if (!match) return null;
		const decoded = decodeURIComponent(match[1]);
		if (!decoded.startsWith(MESSAGE_MEDIA_PREFIX)) return null;
		const fileName = decoded.slice(MESSAGE_MEDIA_PREFIX.length);
		if (!fileName || fileName.includes('/') || fileName.includes('..')) return null;
		return decoded;
	} catch {
		return null;
	}
};
