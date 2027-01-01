// Where the game is tried out: on your own computer, from the development server, and on any address with the word "test" in its name
// (test.lowkey74.r8r.in). There one can go anywhere at once, and has every gun from the first, with far more bullets than one could carry.
// It goes by the name of the site and not by what is typed after it, or any player could write ?test behind the real address.
// On your own computer ?real gives the game as players have it (the checks use that: team/tools/drive.mjs); ?fasttravel wins over it.
export const fastAt = (host, search = '', dev = false) => { const q = new URLSearchParams(search), home = dev || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(host); return home ? !q.has('real') || q.has('fasttravel') : /(^|[.-])test([.-]|$)/.test(host); };
export const FAST = typeof location !== 'undefined' && fastAt(location.hostname, location.search, !!import.meta.env?.DEV);
