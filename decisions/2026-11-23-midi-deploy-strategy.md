# Decision: How to keep the deploy small while still hosting 3,370 MIDIs

**Date:** 2026-11-23  
**Status:** Option D was attempted (bucket + partial upload), then abandoned after the transfer was stopped. The bucket and all objects were deleted, the R2 binding/route/upload code was removed, and the final state is **Option C**: 419 launch/beta charts deployed locally, 2,951 queue charts kept in `midi_queue/` for arrangement and not deployed.  
**Context:** The consolidated `public/kalimba_pd_clean/` is 62 MB on disk: 419 launch/beta MIDIs
(1.94 MB) plus 2,951 queue MIDIs (56.12 MB). The URL
`https://anyhero.org/kalimba_pd_clean/15SCARBOROUGHFAIR_2.mid` is the
**existing Worker's static asset** from an older `dist` deployment, not an R2 bucket; the file no
longer exists locally, and `wrangler.toml` has only `[assets]` + KV, no `r2_buckets` binding. This is **deploy/upload size**, not what a visitor
downloads: the app shell is 2.8 MB JS + 63 kB CSS, and each MIDI is fetched only when its song
is selected (~5–20 kB). If deploy size is still a concern, the queue can be hosted separately
without deleting it.

## Quick Comparison

| Option | Core Approach | Complexity | Key Trade-Off |
| :--- | :--- | :--- | :--- |
| Option A | Keep all 3,370 MIDIs in `public/` | Low | 62 MB deploy, but zero extra infrastructure and normal on-demand loading |
| Option B | Main app ships 419 launch/beta; queue becomes a second static deployment (Worker/Pages) | Medium | 2.7 MB main deploy; queue lives at a second origin and needs its own deploy step |
| Option C | Main app ships 419 launch/beta only; keep the 2,951 queue locally for arrangement | Low | 2.7 MB deploy and simple app; queue is not playable in the app until promoted |
| Option D | Main app ships 419; queue lives in Cloudflare R2 behind the existing Worker | High | 2.7 MB deploy, one Worker, best long-term; needs bucket creation and upload tooling |

---

## Option A: Keep everything local

**Overview:** Leave the current consolidated `public/kalimba_pd_clean/` as is. Vite copies all
3,370 MIDIs into `dist`, so the deploy is ~62 MB, but the browser only fetches a MIDI when a
song is selected.

- **Pros:**
  - No new infrastructure, no second deploy, no CORS/proxy work.
  - Simplest catalog: every song is a local `/kalimba_pd_clean/...` URL.
  - Page load remains ~2.8 MB; playback fetches only the chosen MIDI.
  - Offline-friendly once cached.
- **Cons:**
  - Hosting/upload artifact is 62 MB; some deploy providers have limits or slow uploads.
  - Every deploy re-uploads the 56 MB queue even when only code changed.
  - CDN cache may need invalidation for unchanged MIDIs.
- **Best suited if:** Deploy size is only a cosmetic concern and page-load speed is what matters.

## Option B: Split deployment — queue on a second static origin

**Overview:** Keep the 419 launch/beta MIDIs in the main `public/` (2.7 MB deploy). Move the 2,951
queue MIDIs to a separate folder (e.g. `midi_queue/`) and deploy that folder as a second
Cloudflare Worker/Pages static site (or any static host). **No R2 bucket is required**; it uses
the same `[assets]` mechanism as the existing Worker. Catalog queue entries use the remote
base URL; the app’s existing remote-MIDI path (`/api/proxy-midi`) already handles fetching.

- **Pros:**
  - Main app deploy returns to **~2.7 MB**; queue deploy is independent and can be updated only
    when queue files change.
  - Queue remains playable in the app under the **Queue** filter.
  - No new runtime dependency: `fetchMidiBuffer()` already supports `http(s)` URLs.
  - Can use a different host/CDN/access policy for the queue.
- **Cons:**
  - Two deploy targets and a queue base URL to configure.
  - Remote fetch goes through the Worker proxy (or direct CORS-enabled host); first play adds a
    round trip.
  - Queue URLs must stay stable (worker subdomain or custom domain).
- **Best suited if:** You want the app small but still want the queue browsable/playable.

## Option C: Lean app, queue stays out of the app

**Overview:** Put only the 419 launch/beta MIDIs in `public/` (2.7 MB deploy); keep the 2,951 queue
files in a working folder (e.g. `midi_queue/`) for the arrangement pipeline. Remove the Queue
filter from the shipped catalog.

- **Pros:**
  - Smallest and simplest deploy; no remote infrastructure.
  - The app only exposes charts that are physically viable or labelled beta.
  - Queue remains available locally for the melody/bass reduction pass.
- **Cons:**
  - Queue charts cannot be played in the app until arranged and promoted.
  - Two locations again (`public/` for shipped, `midi_queue/` for work).
- **Best suited if:** The queue is a production backlog, not a listening feature.

## Option D: R2/object storage behind the existing Worker

**Overview:** Keep 419 MIDIs in the main deploy (2.7 MB). Upload the 2,951 queue MIDIs to a
Cloudflare R2 bucket, add an R2 binding and a `/api/midi-queue/*` route to the existing Worker,
and point queue catalog URLs there. The Worker streams the requested object.

- **Pros:**
  - 2.7 MB static deploy; queue stored in object storage with one Worker.
  - Strong caching, range requests, and independent lifecycle management.
  - No second public site; queue access can be private/signed if needed.
- **Cons:**
  - Requires creating a bucket, an R2 binding, and an upload script.
  - Needs Cloudflare credentials and a deploy; local dev needs a fallback.
  - More moving parts than B.
- **Best suited if:** This is going to production and the queue should scale independently.

---

## What the numbers mean

| Component | Size |
|---|---|
| App shell (JS + CSS) | **2.8 MB + 63 kB** |
| Launch + beta MIDIs (419) | **1.94 MB** |
| Queue MIDIs (2,951) | **56.12 MB** |
| Full `public/` deploy | **~62 MB on disk** |
| Typical MIDI fetched per song | **~5–20 kB** |

The 62 MB is not downloaded on page load. A visitor downloads the 2.8 MB app shell and only the
MIDIs they actually play.
