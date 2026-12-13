Build a todo list Page in this project.

- An `h1` heading "Todos".
- A text field labeled "New todo" and a button "Add". Clicking "Add", or pressing Enter in the field, adds the trimmed text as a new todo at the end of the list and clears the field. Empty or whitespace-only text adds nothing.
- Each todo is a list item (`li`) with a checkbox whose accessible name is the todo's text (checked means completed) and a button whose accessible name is "Delete <text>", which removes the todo.
- Filter buttons "All", "Active" and "Completed". The selected one has `aria-pressed="true"`, the others `aria-pressed="false"`. "All" is selected at first. The list shows only the todos that match the filter.
- A status text that always shows "<n> items left", where n counts the todos not completed, or "1 item left" when n is 1.
- Completed todos look different, for example struck through.
- Todos (text and completed state) persist in `localStorage`: after a reload the same todos appear in the same order. The filter doesn't need to persist.

Run `pnpm build` and fix every error before you finish.
