# Amy’s Kitchen

A local family website with the backstory, a dated meal album, and a list generator. Pick proteins and vegetables to find meals that use them in the main dish. Open a dish and choose **Add ingredients to shopping list** to save it under **Chosen dishes** and add its groceries in this browser. Reopening a chosen dish lets you change its side and add-ins. Removing a dish removes ingredients used only by that dish. Shared ingredients and items from existing shopping lists stay on the list.

## Start the album

From this project folder, run:

```sh
python3 kitchen.py
```

Open [http://127.0.0.1:8765/](http://127.0.0.1:8765/). Use Control-C to stop it. If the port is in use, run `python3 kitchen.py --port 8766` and use port 8766 in the address. The server listens only on this Mac. Restart it after data or design edits, then reload the page.

The app needs Python 3 and a modern browser. On macOS it creates smaller display copies of the selected JPGs using the system's `sips` tool. On systems without `sips`, it copies those JPGs as-is. Both paths preserve the originals.

## Edit site copy

All shared website wording lives in [data/copy.json](data/copy.json), including the homepage, About page, navigation, button labels, and shopping messages. Edit the text between quotes and keep placeholders such as `{count}` in any message that needs them. Individual dish names and notes are catalog records under `data/dishes`. Restart the local server after making edits you want to preview on this Mac. To update the public site, open the same file on GitHub, click the pencil, and choose **Commit changes** on `main`. GitHub Pages applies the new wording on its next deployment.

## Edit the album

- **Change ingredients or notes.** Open the dish’s JSON file in [data/dishes](data/dishes). Edit the relevant observation’s `main` ingredient strings or `addIns` for optional choices. Keep the workbook’s original dish name in `dish` and use `displayTitle` on an observation for its public menu title. Set `vegetarian` to `true` on meals whose recorded ingredients support the label. Use `confirm` for anything the family still wants to verify. Leave uncertain ingredients out until confirmed.
- **Add or change a vegetable.** Edit `vegetableSides` in [data/kitchen.json](data/kitchen.json). Sides are alphabetized in the meal dropdown. The vegetable finder includes only vegetables listed in the mains of at least two visible meals, except names in `vegetablePickerExclusions`. Repeated mentions within a single meal count once. The side dropdown uses its own list. A dish with `"salad": true` skips the side dropdown.
- **Edit shopping rules.** In the same file, use `shoppingCategories` to classify grocery ingredients under `protein` or `vegetables`. Ingredients outside those categories stay in the archival meal data. Use `ingredientAliases` for deliberate whole-ingredient equivalents, such as `sliced beef` and `ground beef` mapping to `beef`. Aliases apply to meal matching and shopping deduplication. Items in `staples` are left out of shopping lists. Use `proteinPickerGroups` to group meats or other proteins under one finder option while keeping the actual ingredients on the shopping list. The **no protein** option includes meals marked vegetarian whose main has no cataloged protein.
- **Hide or restore an observation.** Add `"includeInAlbum": false` inside its observation object to hide it. Change it to `true` or remove that line to restore it. To permanently remove an observation from the catalog data, delete its object from `observations`. To remove a whole dish, delete its JSON file. The originals can stay in the project root. The build discovers dish files and their observations automatically.
- **Add a photo observation.** Copy an observation object into the dish’s `observations` array, give it a unique `photoNumber`, reference the original JPG filename in the project root, and enter the date as `YYYY-MM-DD` using the filename prefix. The album follows photo-number order. Each observation has its own ingredient list, optional add-ins, and notes.

## Proof-of-concept source

The dish files preserve all 94 populated rows of the updated workbook’s Catalog tab in their original photo-number order. The 26 rows marked REMOVE or DUPLICATE, REMOVE use `includeInAlbum` to stay out of the visible album. The album shows 68 meals. Blank pictured-side cells stay blank. Adding ingredients saves only the selected side, selected grocery add-ins, and recorded grocery ingredients in the main, without quantities.

## Build static files

```sh
python3 kitchen.py --build dist
```

Choose a new or empty local output directory. The build contains only the app, generated catalog, and display copies for visible observations. The app uses relative URLs and can run from a directory such as `/amys-kitchen/` when served over HTTP. Building files is a local operation.

## Upload to a private GitHub repository

1. Open [GitHub Desktop](https://desktop.github.com/download/) and sign in.
2. Choose **File → Add Local Repository**. Click **Choose**, select **Documents → amys-kitchen** in Finder, then click **Add Repository**.
3. If GitHub Desktop says the folder is not a repository yet, click **create a repository here** and then **Create Repository**. Leave the optional README, Git ignore, and license settings alone. Check that the location shown ends in a single `amys-kitchen` folder.
4. If files appear under **Changes**, use **Add Amy’s Kitchen** as the summary and click **Commit to main**. Click **Publish repository**, leave **Keep this code private** checked, then click **Publish Repository** again.

## Update the public website

GitHub Pages uses **main / (root)**. It renders the public pages and browser messages from `data/copy.json` automatically. The public subpages use `/about/`, `/album/`, and `/list/`. For changes to the meal catalog, photos, or app assets, refresh the generated assets with the `--pages` option in `kitchen.py` before committing. The public export uses Pillow when making new photo copies. It resizes and orients the visible photos and leaves camera metadata out of the copies. A clone can reuse the published photo copies. Keep the full-size JPGs and workbook on this Mac.

In GitHub Desktop, review the changes, click **Commit to main**, then **Push origin**. Pages publishes the updated site after the push. [GitHub Pages publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
