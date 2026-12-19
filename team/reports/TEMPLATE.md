# T<id>: <short title>

- **Date:** YYYY-MM-DD
- **Tester:** <model / tool name>
- **Build:** `git log --oneline -1` output (and "plus uncommitted changes" if `git status` is not clean)
- **How tested:** browser and version, GPU or software rendering, window size, graphics preset, headless or not

## Summary

Three to five lines: the most important things the lead should know.

## Findings

Worst first. One block per finding.

### F1. <one-line title>

- **Severity:** blocker / major / minor / polish
- **Where:** `x, z` (and travel place if near one), or the screen / menu
- **Steps:** how to see it (for example `__wl.teleport(120, 480); __wl.setTime(12)`)
- **Seen:** what happens
- **Expected:** what should happen (for realism findings: what it looks like in reality)
- **Evidence:** `shots/<file>.png`, numbers, console errors
- **Suggestion (optional):** how you would fix it. The lead decides.

## Measurements (if any)

Tables of numbers, with units.

## Notes

Anything else, such as things you could not test and why.
