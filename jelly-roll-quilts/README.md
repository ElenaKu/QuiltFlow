# QuiltFlow: jelly roll quilt previews

Upload a photo of the fabrics in a Jelly Roll, Charm Pack, Layer Cake or Fat Quarter bundle. The site finds each fabric, draws the quilts that can be made from them (151 for a Jelly Roll) and suggests which one looks best. Click a fabric to leave it out. Set a finished size, such as a table runner, and every pattern, cutting list and yardage adapts to it.

Site: https://elenaku.github.io/QuiltFlow/ (updates after every push to `main`, once the tests pass)

Everything runs in the browser. There is no server or secret key, and photos are not uploaded anywhere. Two optional parts talk to other services: payments send the license key to Polar, and accounts keep favorites, their photos and the key in Firebase.

## Run locally

Open `index.html` in a browser, or run `npx serve .`

## Payments

The gallery, sizes, backgrounds, yardage and cutting list are free. The rest of the sewing pattern can be sold: one payment opens every pattern. Polar takes the payment and emails a license key, and the site checks that key in the browser. `pay.js` lists the setup steps.

The site is static and its code is public, so this is a polite lock, not a strong one.

## Accounts

Nobody has to sign in. People who do find their favorites and purchase on every device.

1. Create a Firebase project on the free plan and add a web app. Copy its config to `ACCOUNT.firebase` in `account.js`.
2. Authentication: enable Google, and Facebook with the App ID and secret from developers.facebook.com. Add `elenaku.github.io` to the authorized domains.
3. Firestore: create a database and paste `firestore.rules`.

## Tests

`node --test tests/*.test.js` in the repository root builds every pattern in many sizes and checks geometry, cutting plans and instructions for all four kinds of fabric. It takes about a minute and needs no packages.

## Files

- `index.html`: page and styles
- `engine.js`: fabric detection, quilt layouts (`DESIGNS`), rating (`rate`) and drawing
- `families.js`: most of the collection, drawn with characters or placed by a formula, with instructions made from the drawing
- `sew.js`: sewing instructions (`SEW`), cutting lists and yardage
- `guide.js`: cutting diagrams, the numbered map of the quilt and the small pictures for the steps
- `ideas.js`: quilted look, picture to share, favorites kept in the browser
- `pay.js`: selling the sewing patterns through Polar. Off until `link` and `org` are filled in
- `account.js`: sign-in with Google or Facebook, favorites and the purchase on every device. Off until `firebase` is filled in
- `privacy.html`: privacy page
- `../firestore.rules`: who can read and change the data in Firestore
- `app.js`: interface
- `calculator.js`: fabric amounts for the calculator page
- `../tools/pages.js`: builds the published site in `_site`: the app, one page for each kind of fabric, the calculator and the sitemap. The workflow runs it before publishing
- `sw.js`, `icons/`: offline copy and home screen icon, used only on the published site
- `sample.js`: the drawn sample shown on the first visit

## Add a layout

For a new block, add one `block(...)` line to `families.js`: draw the block with `■ ◤ ◥ ◢ ◣ ·` and name the fabric of every cell. The cutting list, yardage, rating and instructions follow from it.

For anything else, add an object to `DESIGNS` with `id`, `name`, `level`, `note`, `unit`, `base`, `std` and a `make` function that takes the number of repeats across and down and returns the list of pieces. Then add a score with the same `id` in `rate` and instructions in `SEW`.
