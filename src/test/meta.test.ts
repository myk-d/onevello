import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(__dirname, '../..');
const html = readFileSync(resolve(root, 'index.html'), 'utf8');

describe('index.html meta and icons', () => {
	it('sets og and twitter tags with the English image', () => {
		for (const tag of ['og:title', 'og:description', 'og:image']) expect(html).toContain(`property="${tag}"`);
		expect(html).toContain('name="twitter:card" content="summary_large_image"');
		expect(html).toMatch(/og:image" content="https?:\/\/[^"]+\/og-en\.png"/);
	});

	it('links only icon files that exist in public/', () => {
		const hrefs = [...html.matchAll(/<link rel="(?:icon|apple-touch-icon)"[^>]*href="\/([^"]+)"/g)].map((m) => m[1]);
		expect(hrefs).toEqual(expect.arrayContaining(['favicon.svg', 'icon-32.png', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png']));
		for (const h of hrefs) expect(existsSync(resolve(root, 'public', h))).toBe(true);
		expect(existsSync(resolve(root, 'public/og-en.png'))).toBe(true);
	});

	it('uses external theme-init.js instead of inline scripts', () => {
		expect(html).toContain('<script src="/theme-init.js"></script>');
		expect(existsSync(resolve(root, 'public/theme-init.js'))).toBe(true);
		const inlineScripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>/g)];
		expect(inlineScripts).toHaveLength(0);
	});
});

describe('firebase.json security headers', () => {
	const config = JSON.parse(readFileSync(resolve(root, 'firebase.json'), 'utf8')) as {
		hosting: { headers?: { source: string; headers: { key: string; value: string }[] }[] };
	};
	const globalRule = config.hosting.headers?.find((rule) => rule.source === '**');
	const byKey = new Map((globalRule?.headers ?? []).map((h) => [h.key, h.value]));

	it('sets framing, referrer, nosniff and permissions headers on all routes', () => {
		expect(byKey.get('X-Frame-Options')).toBe('DENY');
		expect(byKey.get('Referrer-Policy')).toBe('no-referrer');
		expect(byKey.get('X-Content-Type-Options')).toBe('nosniff');
		expect(byKey.get('Permissions-Policy')).toContain('camera=()');
		expect(byKey.get('Permissions-Policy')).toContain('microphone=()');
		expect(byKey.get('Permissions-Policy')).toContain('geolocation=()');
	});

	it('enforces CSP with required directives, wasm-unsafe-eval for Argon2id, and no unsafe-inline for scripts', () => {
		expect(byKey.has('Content-Security-Policy-Report-Only')).toBe(false);
		const csp = byKey.get('Content-Security-Policy') ?? '';
		expect(csp).toContain("default-src 'self'");
		expect(csp).toContain("frame-ancestors 'none'");
		expect(csp).toContain("base-uri 'self'");
		expect(csp).toContain("form-action 'self'");
		expect(csp).toContain("object-src 'none'");
		expect(csp).toContain('https://firestore.googleapis.com');
		expect(csp).toContain('https://firebasestorage.googleapis.com');
		const scriptSrc = csp.split(';').find((d) => d.trim().startsWith('script-src')) ?? '';
		expect(scriptSrc).toContain("'wasm-unsafe-eval'");
		expect(scriptSrc).not.toContain("'unsafe-inline'");
	});
});
