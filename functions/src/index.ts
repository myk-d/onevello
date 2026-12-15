import { getApps, initializeApp } from 'firebase-admin/app';
import { getStorage } from 'firebase-admin/storage';
import { logger } from 'firebase-functions';
import { FirestoreEvent, onDocumentDeleted, QueryDocumentSnapshot } from 'firebase-functions/v2/firestore';
import { extractStoragePath } from './storagePath';

if (getApps().length === 0) {
	initializeApp();
}

const deleteAttachedFile = async (event: FirestoreEvent<QueryDocumentSnapshot | undefined, { messageId: string }>) => {
	const data = event.data?.data();
	const fileUrl = typeof data?.fileUrl === 'string' ? data.fileUrl : null;
	if (!fileUrl) return;

	const storagePath = extractStoragePath(fileUrl);
	if (!storagePath) {
		logger.warn('Skipping file cleanup: unexpected fileUrl format', { messageId: event.params.messageId });
		return;
	}

	await getStorage().bucket().file(storagePath).delete({ ignoreNotFound: true });
};

export const cleanupProductionMessageFile = onDocumentDeleted('production_messages/{messageId}', deleteAttachedFile);

export const cleanupDevelopmentMessageFile = onDocumentDeleted('development_messages/{messageId}', deleteAttachedFile);
