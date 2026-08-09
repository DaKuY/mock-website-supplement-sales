# Mock Website Supplement Sales

A one-page mock supplement storefront with **prompt-style catalog management**: add products, remove items, update prices, and rebrand bundles using plain English in a text box (rule-based demo parser, no external AI API).

Inspired by wellness e-commerce layouts (product grids, trust cues, bundle highlights).

## Live demo

After GitHub Pages is enabled, the site is published from the `main` branch root:

**https://\<your-github-username\>.github.io/mock-website-supplement-sales/**

## Local preview

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8080
```

Then visit `http://localhost:8080`.

## Example prompts

- `add Magnesium Glycinate supplement for $29.99`
- `Vitamin C 1000mg is no longer for sale, remove it from the website`
- `set Probiotic Complex price to $34.50`
- `rebrand Daily Wellness bundle to Back2School pack`
- `bundle Omega-3 and Vitamin D3 as Holi-Pack for $49.99`

Catalog changes persist in your browser (`localStorage`).

## Stack

Static HTML, CSS, and JavaScript — suitable for GitHub Pages with no build step.
