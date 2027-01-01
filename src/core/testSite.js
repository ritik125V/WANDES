// Fast travel is only for trying the game out: on the test address, by its name and nothing else, so no word in the address bar brings it
// into the real game. On your own computer `?fasttravel` does the same, for the checks.
export const fastAt = (host, search = '') => host === 'test.lowkey74.r8r.in' || /^(localhost|127\.0\.0\.1)$/.test(host) && new URLSearchParams(search).has('fasttravel');
export const FAST = typeof location !== 'undefined' && fastAt(location.hostname, location.search);
