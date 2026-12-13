Build a three-step sign-up form Page in this project.

- An `h1` heading "Sign up", and a progress text "Step <n> of 3".
- Step 1 has an `h2` "Account", fields labeled "Email" and "Password", and a button "Next".
  - An email is valid when it has exactly one "@" with text before it, and the part after it contains a "." with text on both sides.
  - A password is valid when it has at least 8 characters.
  - Clicking "Next" with invalid fields stays on step 1, sets `aria-invalid="true"` on each invalid field, and shows an error message for each one, linked to its field with `aria-describedby`: "Enter a valid email address." or "Password must be at least 8 characters." Valid fields show no error and don't have `aria-invalid="true"`.
- Step 2 has an `h2` "Profile", a field labeled "Full name" (required, not empty after trimming) and a select labeled "Plan" with the options Free, Pro and Team (Free by default), and the buttons "Back" and "Next". An invalid name gets the same treatment as on step 1, with the error "Enter your name."
- Step 3 has an `h2` "Review". It shows the entered email, full name and plan, never the password, and the buttons "Back" and "Create account".
- "Back" returns to the previous step and keeps every entered value.
- "Create account" replaces the form with an `h2` "Welcome, <full name>!".
- Only the current step's fields are on the page.

Run `pnpm build` and fix every error before you finish.
