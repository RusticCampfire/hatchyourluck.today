# Hatch Your Luck

The GitHub Pages test site for Hatch Your Luck, an Evo Dish experiment. The prototype draws twelve egg outcomes from a deterministic sample pool. A visitor can enter a seed, watch the eggs hatch, compare the count with 96 sample rounds, and inspect each dish.

The reference distribution and egg metrics use illustrative fixtures in `sample-data.js`. The dish view animates the sample population for inspection.

Run `python3 -m http.server 8000` from the repository root and open `http://localhost:8000`. GitHub Pages publishes `main` from the root. All assets use relative paths.
