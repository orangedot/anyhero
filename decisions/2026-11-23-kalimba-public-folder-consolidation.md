# Decision: Where should the 2,951 queue charts and 419 launch/beta charts live?

**Date:** 2026-11-23  
**Status:** Option A selected and implemented on 2026-11-23.  
**Context:** `midi_broken/` has been deleted. The user wants to delete `public/kalimba_pd_clean`
and move `midi_queue/` back under `public/`, then update the catalog. Today `public/kalimba_pd_clean`
holds **419 cleaned launch/beta charts**, while `midi_queue/` holds **2,951 cleaned
needs-arrangement charts**; deleting the public folder without first preserving the 419 would
remove the curated launch set from the deployed app.

## Quick Comparison

| Option | Core Approach | Complexity | Key Trade-Off |
| :--- | :--- | :--- | :--- |
| Option A | Merge all 3,370 cleaned charts into `public/kalimba_pd_clean`, keep launch/beta as the default view and queue behind a filter | Medium | One folder, nothing lost, but the deployed MIDI footprint grows from 2.7 MB to ~59 MB |
| Option B | Delete the 419 launch/beta charts, move the 2,951 queue charts into `public/kalimba_pd_clean`, catalog only the queue | Low | Literal request, but the playable launch/beta set disappears from the app |
| Option C | Keep the current split: 419 in `public/`, 2,951 in `midi_queue/` | Low | Lean 2.7 MB deploy and clean launch experience, but contradicts the requested move |
| Option D | Merge all 3,370 into `public/kalimba_pd_clean` and expose everything by default | Medium | Full archive, but the library is dominated by unplayable charts and the deploy is ~59 MB |

---

## Option A: Consolidate all charts, keep launch/beta as default

**Overview:** Move the 419 launch/beta files into `midi_queue/`, delete the old
`public/kalimba_pd_clean`, rename `midi_queue/` to `public/kalimba_pd_clean`. Regenerate the
catalog with all **3,370** charts and `releaseChannel` (`launch` 31, `beta` 388, `queue` 2,951).
The Menu keeps launch/beta as the default library and exposes the queue under a separate
"Queue" filter.

- **Pros:**
  - No chart is lost; one folder satisfies the "move `midi_queue` back to public" request.
  - Launch/beta remain the curated first-run experience; the queue is still accessible for
    arrangement work.
  - Catalog, manifests, and queue CSV can be regenerated from one clean folder.
- **Cons:**
  - The web build ships ~59 MB of MIDI instead of 2.7 MB.
  - The catalog grows to 3,370 entries (still small enough for the current bundle).
  - Queue charts are playable but not physically viable; they need clear "Queue" labeling.
- **Best suited if:** You want one folder and want to keep both the launch set and the queue
  available in the app.

## Option B: Queue-only public folder

**Overview:** Delete the 419 launch/beta MIDIs, move the 2,951 queue files from `midi_queue/` to
`public/kalimba_pd_clean`, and regenerate the catalog with those 2,951 charts only.

- **Pros:**
  - Exactly matches the literal "delete `kalimba_pd_clean` and move `midi_queue` back" request.
  - One folder, one catalog, no hidden channels.
  - Simplest code and UI (no launch/beta channel logic).
- **Cons:**
  - The 31 playable and 388 beta charts are removed from the deployed app; the library becomes
    the 2,951 charts that were explicitly deferred for arrangement.
  - The launch/beta files are recoverable from git and the manifests, but their cleaned
    working-tree versions are gone unless backed up first.
  - Deploy still grows to ~59 MB.
- **Best suited if:** The launch/beta split is being abandoned and the next focus is arranging
  the queue, not playing it.

## Option C: Keep the current split

**Overview:** Leave 419 launch/beta files in `public/kalimba_pd_clean`, keep 2,951 queue files in
`midi_queue/`, and keep the 419-entry catalog. Only update documentation or catalog metadata if
needed.

- **Pros:**
  - Lean 2.7 MB deploy; the app only ships physically playable / adapted charts.
  - Queue remains isolated for the arranger and cannot be mistaken for launch content.
  - No destructive move.
- **Cons:**
  - Does not satisfy the requested folder consolidation.
  - Two folders and two path conventions (`public/...` for catalog, `midi_queue/...` for queue).
- **Best suited if:** The launch/beta split is working and the queue should stay out of the web
  app.

## Option D: Consolidate all and expose everything by default

**Overview:** Same folder/catalog merge as Option A, but the default library shows all 3,370
charts; launch/beta/queue are only tags, not filters that hide anything.

- **Pros:**
  - Full archive browsable in one place; no hidden content.
  - One folder and one catalog.
- **Cons:**
  - First-run experience is dominated by unplayable 4+ chord arrangements.
  - ~59 MB deploy and a noisier library/filter experience.
- **Best suited if:** The app is an archive browser first and a playable game second.

---

## Recommendation

**Option A** preserves all cleaned work, satisfies the "one public folder" request, and keeps a
playable launch/beta default while leaving the queue accessible. Option B is the literal reading
but deletes the curated launch set from the app.
