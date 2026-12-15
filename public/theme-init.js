// Apply the saved theme before first paint (no flash). Keep the key in sync with src/constants/theme.ts.
(function () {
	try {
		var t = localStorage.getItem('onevello-theme');
		if (t !== 'light' && t !== 'dark') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
		document.documentElement.setAttribute('data-theme', t);
	} catch {
		// Ignore storage access errors (e.g. restricted browsing modes).
	}
})();
