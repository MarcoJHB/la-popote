# La Popote

My home cooking site: 32 beginner recipes with ingredients you can find in La Rochelle. Plain HTML, CSS and JavaScript. No build step, no accounts, no tracking.

## Put it online (GitHub Pages)

1. Create an empty **public** repo and push these files to the `main` branch.
2. In the repo go to **Settings, Pages**, set **Source** to **Deploy from a branch** and pick `main` and `/ (root)`.
3. Wait a minute or two. Photos for new recipes are copied into `img/` by the "Photos" action.
4. The site is at `https://marcojhb.github.io/la-popote/`. It installs as an app (Install button on the home page or in Settings) and works offline.

## Run it on your own computer

    python3 -m http.server 8000

Then open http://localhost:8000. Double-clicking `index.html` won't work, browsers block that.

## Where your stuff is saved

Favourites, ticks, ratings, your food diary and targets, your photos, your own recipes and the shopping list stay in the browser on that device. Use **Settings, Download backup** to move them to another device.

## Adding recipes

- **In the app:** Add tab. Copy the instructions, give them to Claude with a link, photo or text, paste the code back.
- **For good, on every device:** add the recipe to `tools/recipes.src.json` (new ingredients go in `tools/ingredients.src.json`, nutrition codes in `tools/ciqual.json`), run `python3 tools/build.py`, then push. It stops with an error if anything doesn't add up.

Recipe format in `recipes.src.json`:

- `ing`: `[ingredient id, quantity, "g" | "ml" | "pc", "note"]`
- `steps`: `["text", minutes]`. `{butter}` in the text becomes "50 g unsalted butter" and follows the servings and units.
- `img`: a Wikimedia Commons file name. Its width goes in `W` in `build.py` if it's narrower than 960 px.
- `batch`: `true` for things made whole (cakes, quiche, dips). They ignore the "how many of you" setting.
- `history`: one short true sentence, French dishes only.

Checks: `node tools/test-core.mjs`

## Sources

- Nutrition: Anses, Ciqual table 2025, per 100 g of raw ingredient. Baking powder salt is my estimate, Ciqual has no figure.
- Diary targets: EU reference intakes by default, Mifflin-St Jeor when you calculate your own, 30 g fibre (Anses), 5 g salt at most (WHO).
- Photos: Wikimedia Commons. Author and licence are linked under each photo and listed in Settings.
- Fonts: Gabarito and Figtree (SIL Open Font License). Icons: Lucide (ISC). PDF: jsPDF (MIT).
