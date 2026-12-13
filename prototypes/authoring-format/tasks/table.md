Build a product table Page in this project. The data is in `src/data/products.json`: an array of `{ id, name, category, price, stock }`. Import it so it's embedded in the Page.

- An `h1` heading "Products".
- A search field labeled "Search". Typing filters the rows to those whose name contains the text, case-insensitive.
- A select labeled "Category" with the option "All categories" (the default) followed by one option per distinct category, sorted alphabetically. It filters the rows. Search and category filters combine.
- A table with the columns Name, Category, Price and Stock, in that order. Show the price as US dollars with two decimals, for example "$1,234.50", and the stock as a plain integer.
- Each column header contains a button labeled with the column name. Clicking it sorts the rows ascending by that column, and clicking the same button again toggles to descending. The sorted column's `th` has `aria-sort="ascending"` or `aria-sort="descending"`. The other headers have no `aria-sort`, or `aria-sort="none"`. At first, rows are in file order and no column is sorted. Sort numeric columns numerically and text columns with `localeCompare`.
- A status text "Showing <n> of <total> products".
- When no rows match, the table body shows a single row with the text "No products match".

Run `pnpm build` and fix every error before you finish.
