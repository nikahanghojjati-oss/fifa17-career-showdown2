# Career Mode Showdown 3.1.1 (r101 music hotfix)

Application version: `v3.1.1`  
Runtime asset revision: `3.1.1-r101` (Nik: "Merge 1697", 2026-12-02 13:36 UTC, after the 3.1.1 bump was offered)  
Previous known-good runtime: `3.1.0-r101`

Date: 2026-12-02. Previous live build: 3.1.0-r101 (main 1d2ce718). Merge asked by Nik in words ("Merge 1697", 2026-12-02 13:36 UTC).

## What players notice
- The music plays again. On 3.1.0 no song played.

## Cause
Audius's stream address (`api.audius.co/v1/tracks/{id}/stream`) sent every song to one node, `creatornode.audius.co`, whose own health check reported its storage unhealthy (database connection refused). The same songs sit on other healthy nodes listed in each track's `stream` object.

## Fix
`visual-assets/v10_1/home/soundtrack.js`: Play still starts on the normal stream address inside the tap. After a stream error the player asks Audius once for that song's `stream` object (`GET /v1/tracks/{id}`) and tries `stream.url`, then the same path on each https mirror, before it shows STREAM UNAVAILABLE. No new hard-coded host, nothing requested before Play, no Firestore.

## Version
- 3.1.1-r101 everywhere it is pinned; PREVIOUS is 3.1.0-r101 (fixture `tests/fixtures/shell-paths/3.1.0-r101.json`, 275 paths, the same list as 3.0.0). No shell path added or removed.
- Firestore Rules unchanged; pairing, joining and the Remote Joining protocol are untouched. Firebase remains Spark-only, billing remains OFF and App Check enforcement remains OFF. Billed reads unchanged (the music never touches Firestore).
- Story (chronicle) not updated for this hotfix; the next release's volume covers it.

## Proof
- `tests/contracts/v10-home-contracts.cjs` new r102 check (order, https only, one lookup per failure, no hijack after a song change); release contracts re-pinned.
- Real Chromium (local, network routed): failing redirect, then lookup, then dead node, then working mirror, then audio playing.
- Not proven here: real Audius nodes (the build container cannot reach them). Nik's Chromebook is the final check.

## Acceptance
SSJR-1.1 remains frozen at `0/100`. SSJR-2.1 is `100/100`, earned on r85 (`1.9.9-r85`). No SSJR credit comes from this source,
CI or deployment, and no new physical acceptance is claimed for 3.1.1. Its real-device proof is Nik pressing Play on his own device.
