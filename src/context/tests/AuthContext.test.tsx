import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

let authCallback: ((u: unknown) => void) | null = null;
vi.mock('firebase/auth', () => ({
	onAuthStateChanged: (_auth: unknown, cb: (u: unknown) => void) => {
		authCallback = cb;
		return () => {};
	},
	signInWithPopup: vi.fn(),
	signOut: vi.fn(),
}));
vi.mock('../../config/firebase.config', () => ({ firebaseAuth: {}, firebaseProvider: {} }));

import { AuthProvider } from '../AuthContext';
import { useAuth } from '../useAuth';

const Probe = () => {
	const { loading, isAdmin } = useAuth();
	return <span>{loading ? 'loading' : isAdmin ? 'admin' : 'user'}</span>;
};

const userWithClaims = (claims: Record<string, unknown>) => ({ uid: 'u1', getIdTokenResult: vi.fn().mockResolvedValue({ claims }) });

describe('AuthProvider isAdmin', () => {
	beforeEach(() => {
		authCallback = null;
	});

	it('is admin only with the admin custom claim', async () => {
		render(<AuthProvider><Probe /></AuthProvider>);
		expect(screen.getByText('loading')).toBeInTheDocument();
		authCallback?.(userWithClaims({ admin: true }));
		await waitFor(() => expect(screen.getByText('admin')).toBeInTheDocument());
	});

	it('is not admin without the claim, even with any email', async () => {
		render(<AuthProvider><Probe /></AuthProvider>);
		authCallback?.({ ...userWithClaims({}), email: 'anyone@example.com' });
		await waitFor(() => expect(screen.getByText('user')).toBeInTheDocument());
	});

	it('is not admin when signed out', async () => {
		render(<AuthProvider><Probe /></AuthProvider>);
		authCallback?.(null);
		await waitFor(() => expect(screen.getByText('user')).toBeInTheDocument());
	});
});
