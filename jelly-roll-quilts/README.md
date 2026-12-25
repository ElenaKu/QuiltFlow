# QuiltFlow: jelly roll quilt previews

Upload a photo of the fabrics in a jelly roll. The site finds each fabric, draws 151 quilts made from them and suggests which one looks best. Click a fabric to leave it out. Set a finished size, such as a table runner, and every pattern, cutting list and yardage adapts to it.

Site: https://elenaku.github.io/QuiltFlow/ (updates after every push to `main`, once the tests pass)

Everything runs in the browser. There is no server, build step or API key, and photos are not uploaded anywhere.

## Run locally

Open `index.html` in a browser, or run `npx serve .`

## Tests

`node --test tests/*.test.js` in the repository root builds every pattern in many sizes and checks geometry, strip counts and instructions. It takes about a minute and needs no packages.

## Files

- `index.html`: page and styles
- `engine.js`: fabric detection, quilt layouts (`DESIGNS`), rating (`rate`) and drawing
- `families.js`: most of the collection, drawn with characters or placed by a formula, with instructions made from the drawing
- `sew.js`: sewing instructions (`SEW`), cutting lists and yardage
- `ideas.js`: quilted look, picture to share, favorites kept in the browser
- `app.js`: interface
- `sample.js`: the drawn sample shown on the first visit

## Add a layout

For a new block, add one `block(...)` line to `families.js`: draw the block with `■ ◤ ◥ ◢ ◣ ·` and name the fabric of every cell. The cutting list, yardage, rating and instructions follow from it.

For anything else, add an object to `DESIGNS` with `id`, `name`, `level`, `note`, `unit`, `base`, `std` and a `make` function that takes the number of repeats across and down and returns the list of pieces. Then add a score with the same `id` in `rate` and instructions in `SEW`.
