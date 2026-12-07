# Hatch Your Luck

The GitHub Pages test site for Hatch Your Luck, an Evo Dish experiment. The prototype generates twelve population histories from a fresh random seed with the visitor's optional text appended. The full round code appears in How it works.

The dummy engine in `sample-data.js` generates sigmoid growth and decline curves. Three to five populations cross the hatch threshold of 100, one or two fall to zero, and the rest stay alive beneath the threshold. The five-second round plays the curves back through shell color and state changes. Each round shuffles twelve hand-drawn creatures among the eggs. Successful hatches reveal their creatures. Select an egg afterward to see its population chart.

The preview follows the visitor’s system appearance. The sun and moon button switches between the sunset and moonlight scenes and remembers their choice.

Run `python3 -m http.server 8000` from the repository root and open `http://localhost:8000`. GitHub Pages publishes `main` from the root. All assets use relative paths.
