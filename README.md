# Random Minecraft Item Generator

Draw a random item or block from your version of **Minecraft Java Edition**. Filter by type or availability in vanilla Survival, copy the exact item ID, and optionally time how long it takes to find an item in-game.

**[Open the generator](https://temmiiee.github.io/Minecraft-Item-Generator/)**

## Versions and data

- Supports Java releases **1.20 through 26.3** and the **26.4 Pre-release 3** preview. The latest stable release is selected by default.
- Each draw uses the chosen version’s vanilla item registry. Technical blocks with no item form and air are excluded. The catalog contains item IDs, so variants that share an ID (such as potion effects) get one entry.
- Survival availability is curated for standard vanilla gameplay and excludes commands, exploits, and experimental datapacks. This classification is separate from Mojang’s registry.
- Sprites are previews based on vanilla textures. Some complex models have a fallback icon.

## Development

Requires Node.js 20+ and Python 3 for the local web server. The site has no npm dependencies.

```sh
npm test
npm run dev
```

Open <http://localhost:8000>. Rerun the command after editing files to rebuild. Run `npm run build` to produce the static site in `dist/`. The GitHub Actions workflow deploys pushes to `main` to GitHub Pages.

### Refresh the catalog

Install Pillow in a Python environment, then run `python3 scripts/sync-catalog.py` from the repository. The script uses curl and downloads the official [Mojang version manifest](https://piston-meta.mojang.com/mc/game/version_manifest_v2.json), versioned [Misode mcmeta registries](https://github.com/misode/mcmeta), and the corresponding Mojang client assets. Review the Survival exclusions in `scripts/catalog.py` for newly added items. Update the version summary above when releases change.

## License and credits

The website code is [MIT licensed](License.md). Minecraft assets belong to Mojang Studios. This is an unofficial fan tool.
