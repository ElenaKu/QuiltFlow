# QuiltFlow: jelly roll quilt previews

Upload a photo of the fabrics in a jelly roll. The site finds each fabric, draws 21 quilts made from them and suggests which one looks best. Click a fabric to leave it out.

Site: https://elenaku.github.io/QuiltFlow/ (updates after every push to `main`)

Everything runs in the browser. There is no server, build step or API key, and photos are not uploaded anywhere.

## Run locally

Open `index.html` in a browser, or run `npx serve .`

## Files

- `index.html`: page and styles
- `engine.js`: fabric detection, quilt layouts (`DESIGNS`), rating (`rate`) and drawing
- `sew.js`: sewing instructions (`SEW`), cutting lists and yardage
- `app.js`: interface
- `sample.js`: the drawn sample shown on the first visit

## Add a layout

Add an object to `DESIGNS` with `id`, `name`, `level`, `note` and a `make` function that returns the quilt size in inches and the list of pieces. Then add a score with the same `id` in `rate` and instructions in `SEW`.
