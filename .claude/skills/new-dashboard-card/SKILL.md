---
name: new-dashboard-card
description: Add or revise a manager dashboard metric in the AI Use-Case Tracker. Use for totals, counts, rankings, and grouped breakdowns.
---

# Add a dashboard metric

1. **Define the calculation.** Read `CLAUDE.md`, the migrations in `supabase/migrations/`, and any existing dashboard code. Specify the label, unit, eligible rows, grouping, and formula. For rankings, define how ties are handled.

2. **Check manager access.** Follow the Review route in `src/App.jsx`. Show navigation and mount the dashboard only after the signed-in user's `profiles.role` resolves to `manager`. Redirect signed-out visitors to `/login` and employees to `/my-use-cases`. Keep queries blocked while access is pending or failed. Clear dashboard state on account changes.

3. **Load complete data.** Use the authenticated client from `src/supabase.js`. RLS lets managers read all `use_cases` and employees read their own. Omit the author filter for company metrics. Never expose a service role key or weaken RLS. Any new aggregate view or RPC must enforce manager access in the database.

   Reuse shared dashboard rows when possible. Select only required columns. Follow `readAll` in `src/Review.jsx` for stable ordering, exact counts, and paginated `.range()` requests. Abort on effect cleanup and discard incomplete results if any page fails. Apply query filters only when every consumer needs them.

4. **Calculate the metric.** Use a pure function over the loaded rows. Filter before grouping or summing. Group departments by `department_id` and display `departments(name)`. Preserve decimals until display. Keep all four statuses available for status counts.

5. **Render the card.** Reuse the dashboard layout and components when available. Follow the named React function exports in `src/`. Use the `panel` class from `src/styles.css`, a descriptive heading, visible units, and responsive Tailwind spacing. Derive values from loaded data instead of storing a second copy in state.

   Show loading with `role="status"`. On failure, show `role="alert"` and a `secondary-button` retry. Explain when no rows qualify. Display zero for empty sums and counts. Keep a valid zero visible when matching rows exist. For an undefined average or ratio, show “No data”.

6. **Verify the result.** Compare against a hand calculation across authors and departments. Include excluded rows, fractions, zero, empty results, and multiple pages. Test a failed request and retry. Check direct URLs for all roles and confirm an employee's direct Supabase query cannot read another author's rows. Run `npm run build`.

## Example — total hours saved per week

Select `status, hours_saved_per_week` from `use_cases` across all pages. Include only the exact status `In use`.

```js
function weeklyHours(rows) {
  return rows
    .filter((row) => row.status === 'In use')
    .reduce((sum, row) => sum + Number(row.hours_saved_per_week), 0);
}
```

With 2.5 hours in IT and 1.25 in Sales both marked `In use`, plus 8 in `Testing`, expect **3.75 hours per week**. Change Sales to `Idea` and expect **2.5**. Apply the same eligibility rule to departmental hours and verify their unrounded sum matches the total.
