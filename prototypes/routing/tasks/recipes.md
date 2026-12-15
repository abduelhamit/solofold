Build a recipe box Page in this project. People open the built Page by double-clicking the HTML file, not from a web server.

- A nav bar on every view with two links: "Recipes" and "Settings".
- Recipes view, shown first: an `h1` "Recipes" and a list of the three recipes below. Each recipe name is a link to that recipe's view.
- One view per recipe: an `h1` with the recipe name and its ingredients as a list, one `li` per ingredient.
  - Pancakes: flour, milk, eggs
  - Tomato Soup: tomatoes, onion, stock
  - Guacamole: avocados, lime, salt
- Settings view: an `h1` "Settings" and a checkbox labeled "Metric units" (it doesn't need to do anything yet).
- Only one view shows at a time.
- Each view has its own address: copying the address from the address bar and opening it in a new tab opens that same view directly.
- The browser's Back button returns to the previous view.

Run `pnpm build` and fix every error before you finish.
