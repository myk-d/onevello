import '@testing-library/jest-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import dayjs from 'dayjs';
import { Timestamp } from 'firebase/firestore';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const getById = vi.fn();
const del = vi.fn();
const deleteIfExists = vi.fn();
const update = vi.fn();
const deleteImage = vi.fn();

vi.mock('../../config/firebase.config', () => ({
	dbMessages: {
		getById: (...a: unknown[]) => getById(...a),
		delete: (...a: unknown[]) => del(...a),
		deleteIfExists: (...a: unknown[]) => deleteIfExists(...a),
		update: (...a: unknown[]) => update(...a),
	},
	deleteImageFromStorage: (...a: unknown[]) => deleteImage(...a),
}));
vi.mock('secure-channel-sdk', () => ({ PasswordChannel: { decrypt: vi.fn() } }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string) => k }) }));

import { getToasts } from '../../components/UI/kit/toastStore';
import SecretID from '../SecretID';

const base = { id: 'abc', expiration: dayjs().add(1, 'day').toISOString(), attempts: 0 };
const renderPage = () =>
	render(
		<MemoryRouter initialEntries={['/secret/abc']}>
			<Routes>
				<Route path="/secret/:id" element={<SecretID />} />
			</Routes>
		</MemoryRouter>,
	);

describe('SecretID sealed gate', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		del.mockResolvedValue(undefined);
		deleteIfExists.mockResolvedValue(true);
	});

	it('shows the gate for a one-time secret and deletes nothing on load or unmount', async () => {
		getById.mockResolvedValue({ ...base, oneTime: true });
		const { unmount } = renderPage();

		expect(await screen.findByRole('button', { name: 'secretId.gate.button' })).toBeInTheDocument();
		expect(screen.queryByPlaceholderText('form.passphrasePlaceholder')).not.toBeInTheDocument();
		unmount();

		expect(del).not.toHaveBeenCalled();
		expect(deleteIfExists).not.toHaveBeenCalled();
		expect(deleteImage).not.toHaveBeenCalled();
	});

	it('deletes exactly once on click, then reveals the passphrase prompt', async () => {
		getById.mockResolvedValue({ ...base, oneTime: true });
		renderPage();

		fireEvent.click(await screen.findByRole('button', { name: 'secretId.gate.button' }));

		expect(await screen.findByPlaceholderText('form.passphrasePlaceholder')).toBeInTheDocument();
		expect(deleteIfExists).toHaveBeenCalledTimes(1);
		expect(deleteIfExists).toHaveBeenCalledWith('abc');
	});

	it('does not reveal when the delete fails and keeps the gate with an error', async () => {
		getById.mockResolvedValue({ ...base, oneTime: true });
		deleteIfExists.mockRejectedValue(new Error('offline'));
		renderPage();

		fireEvent.click(await screen.findByRole('button', { name: 'secretId.gate.button' }));

		expect(await screen.findByRole('alert')).toHaveTextContent('secretId.gate.error');
		expect(screen.queryByPlaceholderText('form.passphrasePlaceholder')).not.toBeInTheDocument();
		await waitFor(() => expect(screen.getByRole('button', { name: 'secretId.gate.button' })).toBeEnabled());
	});

	it('does not reveal when the secret was already deleted by someone else', async () => {
		getById.mockResolvedValue({ ...base, oneTime: true });
		deleteIfExists.mockResolvedValue(false);
		renderPage();

		fireEvent.click(await screen.findByRole('button', { name: 'secretId.gate.button' }));

		expect(await screen.findByText('secretGone.gone.title')).toBeInTheDocument();
		expect(screen.queryByPlaceholderText('form.passphrasePlaceholder')).not.toBeInTheDocument();
	});

	it('skips the gate for regular secrets and deletes nothing', async () => {
		getById.mockResolvedValue({ ...base, oneTime: false });
		renderPage();

		expect(await screen.findByPlaceholderText('form.passphrasePlaceholder')).toBeInTheDocument();
		expect(screen.queryByText('secretId.gate.button')).not.toBeInTheDocument();
		expect(del).not.toHaveBeenCalled();
		expect(deleteIfExists).not.toHaveBeenCalled();
	});
});

describe('SecretID failure states', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		del.mockResolvedValue(undefined);
	});

	it('shows gone when the document is missing', async () => {
		getById.mockResolvedValue(null);
		renderPage();

		expect(await screen.findByRole('heading', { name: 'secretGone.gone.title' })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'secretGone.createOwn' })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'secretGone.home' })).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'secretGone.retry' })).not.toBeInTheDocument();
		expect(del).not.toHaveBeenCalled();
	});

	it('shows expired and cleans up when the expiration is in the past', async () => {
		getById.mockResolvedValue({ ...base, expiration: dayjs().subtract(1, 'hour').toISOString(), oneTime: false });
		renderPage();

		expect(await screen.findByRole('heading', { name: 'secretGone.expired.title' })).toBeInTheDocument();
		expect(del).toHaveBeenCalledWith('abc');
	});

	it('treats a Timestamp expiration in the past as expired (secrets created after ONE-16)', async () => {
		getById.mockResolvedValue({ ...base, expiration: Timestamp.fromDate(dayjs().subtract(1, 'hour').toDate()), oneTime: false });
		renderPage();

		expect(await screen.findByRole('heading', { name: 'secretGone.expired.title' })).toBeInTheDocument();
	});

	it('opens a secret whose Timestamp expiration is in the future', async () => {
		getById.mockResolvedValue({ ...base, expiration: Timestamp.fromDate(dayjs().add(1, 'hour').toDate()), oneTime: false });
		renderPage();

		expect(await screen.findByPlaceholderText('form.passphrasePlaceholder')).toBeInTheDocument();
	});

	it('shows locked out when attempts reached the limit', async () => {
		getById.mockResolvedValue({ ...base, attempts: 5, oneTime: false });
		renderPage();

		expect(await screen.findByRole('heading', { name: 'secretGone.locked.title' })).toBeInTheDocument();
	});

	it('wrong passphrase: danger alert next to a red field with the attempts count, and no toast', async () => {
		const { PasswordChannel } = await import('secure-channel-sdk');
		vi.mocked(PasswordChannel.decrypt).mockRejectedValue(new Error('bad'));
		getById.mockResolvedValue({ ...base, attempts: 1, oneTime: false });
		update.mockResolvedValue(undefined);
		renderPage();

		expect(await screen.findByRole('heading', { level: 1, name: 'secretId.pass.title' })).toBeInTheDocument();
		fireEvent.change(await screen.findByPlaceholderText('form.passphrasePlaceholder'), { target: { value: 'wrong-pass-1' } });
		fireEvent.click(screen.getByRole('button', { name: /secretId.preview/ }));

		const alert = await screen.findByRole('alert');
		expect(alert).toHaveClass('ov-alert--danger');
		expect(alert).toHaveTextContent('secretId.pass.wrong');
		expect(alert).toHaveTextContent('2/5');
		expect(document.querySelector('.ov-pass')).toHaveAttribute('data-invalid', 'true');
		expect(getToasts()).toHaveLength(0);
	});

	it('passphrase screen shows the Show toggle and the attempts row', async () => {
		getById.mockResolvedValue({ ...base, oneTime: false });
		renderPage();
		const input = await screen.findByPlaceholderText('form.passphrasePlaceholder');
		expect(input).toHaveAttribute('type', 'password');
		fireEvent.click(screen.getByRole('button', { name: 'form.show' }));
		expect(input).toHaveAttribute('type', 'text');
		expect(screen.getByText('secretId.pass.attempts').textContent).toContain('0/5');
	});

	it('shows locked out after the 5th wrong passphrase', async () => {
		const { PasswordChannel } = await import('secure-channel-sdk');
		vi.mocked(PasswordChannel.decrypt).mockRejectedValue(new Error('bad'));
		getById.mockResolvedValue({ ...base, attempts: 4, oneTime: false });
		update.mockResolvedValue(undefined);
		renderPage();

		fireEvent.change(await screen.findByPlaceholderText('form.passphrasePlaceholder'), { target: { value: 'wrong-pass-1' } });
		fireEvent.click(screen.getByRole('button', { name: /secretId.preview/ }));

		expect(await screen.findByRole('heading', { name: 'secretGone.locked.title' })).toBeInTheDocument();
	});

	it('shows a load error, never claims gone, deletes nothing, and retry reloads', async () => {
		getById.mockRejectedValueOnce(new Error('offline'));
		renderPage();

		expect(await screen.findByRole('heading', { name: 'secretGone.error.title' })).toBeInTheDocument();
		expect(screen.queryByText('secretGone.gone.title')).not.toBeInTheDocument();
		expect(del).not.toHaveBeenCalled();

		getById.mockResolvedValue({ ...base, oneTime: false });
		fireEvent.click(screen.getByRole('button', { name: 'secretGone.retry' }));

		expect(await screen.findByPlaceholderText('form.passphrasePlaceholder')).toBeInTheDocument();
		expect(getById).toHaveBeenCalledTimes(2);
		expect(del).not.toHaveBeenCalled();
	});
});

describe('SecretID attachment metadata', () => {
	const open = async () => {
		fireEvent.change(await screen.findByPlaceholderText('form.passphrasePlaceholder'), { target: { value: 'right-pass' } });
		fireEvent.click(screen.getByRole('button', { name: /secretId.preview/ }));
	};

	beforeEach(async () => {
		vi.clearAllMocks();
		del.mockResolvedValue(undefined);
		const { PasswordChannel } = await import('secure-channel-sdk');
		// Stand-in package: { p: passphrase, t: plaintext }
		vi.mocked(PasswordChannel.decrypt).mockImplementation(async (pass: string, pkg: unknown) => {
			const { p, t } = pkg as { p: string; t: string };
			if (p !== pass) throw new Error('bad');
			return t;
		});
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => ({ json: async () => ({ p: 'right-pass', t: btoa('hello') }) })),
		);
		URL.createObjectURL = vi.fn(() => 'blob:x');
		URL.revokeObjectURL = vi.fn();
	});

	it('gate shows only that a file is attached, never a name', async () => {
		getById.mockResolvedValue({ ...base, oneTime: true, fileUrl: 'https://s/1_uuid', fileName: 'legacy-name.pdf' });
		renderPage();

		expect(await screen.findByText('secretId.gate.fileAttached')).toBeInTheDocument();
		expect(screen.queryByText('legacy-name.pdf')).not.toBeInTheDocument();
	});

	it('new secret: shows the decrypted name and downloads under it', async () => {
		const fileMeta = JSON.stringify({ p: 'right-pass', t: JSON.stringify({ name: 'secret-plan.pdf', type: 'application/pdf' }) });
		getById.mockResolvedValue({
			...base,
			oneTime: false,
			fileUrl: 'https://s/1_uuid',
			fileMeta,
			p: 'right-pass',
			t: 'the text',
		});
		let downloadName = '';
		const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
			downloadName = this.download;
		});
		renderPage();

		await open();
		expect(await screen.findByText('secret-plan.pdf')).toBeInTheDocument();
		fireEvent.click(screen.getByRole('button', { name: 'decryptedMessage.downloadFile' }));
		await waitFor(() => expect(downloadName).toBe('secret-plan.pdf'));
		click.mockRestore();
	});

	it('legacy secret with plain fileName still opens and downloads', async () => {
		getById.mockResolvedValue({
			...base,
			oneTime: false,
			fileUrl: 'https://s/123_old.txt',
			fileName: 'old.txt',
			fileType: 'text/plain',
			p: 'right-pass',
			t: 'legacy text',
		});
		let downloadName = '';
		const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
			downloadName = this.download;
		});
		renderPage();

		await open();
		expect(await screen.findByText('old.txt')).toBeInTheDocument();
		fireEvent.click(screen.getByRole('button', { name: 'decryptedMessage.downloadFile' }));
		await waitFor(() => expect(downloadName).toBe('old.txt'));
		click.mockRestore();
	});
});
