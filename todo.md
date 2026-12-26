# QuiltFlow work plan

Started on 2026-12-25 from a product audit, then rewritten around one idea:

> **As simple as possible: upload a picture, get inspired.**

Every feature has to pass this test: does it help someone go from a photo to "I want to sew that one"? If not, it stays out of sight until a quilt is chosen, or it waits.

Steps go in order, and each one can go live on its own. Size: S small, M medium, L large.

## 0. Safety net

- [x] Tests for all 153 patterns and every block arrangement: 11 finished sizes with 40 fabrics, 4 sizes with 27, 20 and 8 fabrics
- [x] The site is published only when the tests pass
- [x] The example from the audit is a test: Sawtooth Stars, 36 × 48 in

## 1. Strip counts you can trust

- [x] One cutting plan for every quilt. The summary, the list by fabric and the "to buy" number all come from it
- [x] The page shows strips you cut, strips left whole, and the fewest strips possible
- [x] One inch of every strip is kept for trimming the ends
- [x] Written steps are compared with the drawn pieces: automatically for block patterns and the hand-written ones with fixed blocks
- [x] Read through one pattern of each other kind by eye, step by step (S)

## 2. Photo, then quilts

- [x] First screen: one sentence, one button for the photo, and quilts right below it (M)
- [x] Quilts first, details later: size, background, fabrics and sewing instructions appear only after a quilt is chosen (M)
- [x] The browser's Back button returns to the gallery (S)
- [x] Light colors as the default look, readable in daylight (S)
- [x] One main button on the quilt page: Get sewing pattern (S)
- [x] The whole path works well on a phone (M)

**Done when** a new visitor sees quilts without scrolling and needs one click to try their own photo.

## 3. More inspiration

- [x] Heart a quilt and find it again later (S)
- [x] The chosen quilt on several backgrounds, as small pictures (S)
- [x] A finished look with quilting texture (M)
- [x] A picture to share: one fabric collection, several quilts (M)
- [x] Check fabric detection on shop pictures of real collections: 30 of 30 fabrics found in two of them, the name plates were skipped
- [ ] Check fabric detection on real phone photos, when they arrive (M)
- [x] Pick a first background that suits warm collections better, navy wins too often (S)

## 4. Instructions you can sew from

- [x] Numbered fabrics, the same number everywhere (S)
- [x] Cutting diagram for every strip, drawn from the cutting plan (M)
- [x] Map of the quilt with fabric numbers (M)
- [x] Small drawings and pressing directions for the steps (L)
- [x] Print layout checked on Letter and A4 (M)

**Done when** the printout is enough to sew the quilt without the site.

## 5. More people, more fabrics

- [x] Layouts that stay the same after site updates, needed before saved quilts can be shared (S)
- [x] Phone version: camera, buttons within reach, swipe, enlarged map, home screen icon, works offline (M)
- [x] Pages for common searches, such as "jelly roll quilt generator" (M)
- [x] Charm Pack, Layer Cake and Fat Quarter, one at a time (L)

## Waiting

Good ideas from the audit that add screens and choices. Each one waits until people ask for it.

- Fabric stash: how many strips you own, what you can sew from them
- Side-by-side comparison, several saved projects, project files
- Locking, swapping and replacing single fabrics
- Fabric-saving modes and layout styles
- Quilts shown in a room
- Paid features and shop integration, after someone has sewn a quilt from the instructions
- Black and white view

## Needs Elena

Nothing here blocks the steps above.

- [ ] Phone photos of 3 to 5 real fabric sets, for step 3
- [ ] One trial block sewn from the instructions, step 4 is ready
