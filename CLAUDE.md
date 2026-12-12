# AI Use-Case Tracker

Brainster AI Implementers Academy project. Employees log how they use AI at work, and managers review those entries and see how many hours per week AI saves the company. Use the assignment brief at `../Project Instructions.pdf` as the source of truth. Keep this file current as the project changes.

## Stack and local development

The app uses Vite, React, React Router, Tailwind CSS, and `@supabase/supabase-js` with Supabase Auth and Postgres. Deploy on Netlify using the free tiers.

- `src/` contains the auth form, protected My use cases page, manager-only Review page (`/review`), routing, and Supabase client. Review reads author names from `use_case_authors` because profiles are self-readable only.
- `public/_redirects` contains the Netlify SPA fallback.
- `supabase/migrations/` contains the SQL for the schema, constraints, triggers, and RLS policies so the database can be rebuilt from source.
- Use `.claude/skills/new-dashboard-card/SKILL.md` for manager dashboard metrics. The manager-only `/dashboard` page in `src/Dashboard.jsx` shares pagination with Review through `src/readAll.js` and calculates metrics in `src/dashboardMetrics.js`.
- `.env.example` lists the two public Supabase configuration variables. Git ignores `.env` and `.env.local`.

From the repository root, run `npm install` and copy `.env.example` to `.env.local`. Set `VITE_SUPABASE_URL` to your Supabase project URL and `VITE_SUPABASE_ANON_KEY` to its publishable key or legacy anon key. Start the app with `npm run dev` and restart Vite after changing the environment file. Run `npm run build` to build into `dist/`, and `npm run preview` to preview the build.

Before testing signup, confirm the first migration is applied to the Supabase project. Signup sends the trimmed name as `options.data.full_name`. The database trigger creates the employee profile. Supabase persists the session across refreshes. Visiting `/my-use-cases` while signed out redirects to `/login`.

## Product requirements

- **Authentication.** Use Supabase Auth for email/password signup, login, and logout. Collect the user's full name at signup. Redirect unauthenticated visitors from protected pages to login.
- **My use cases.** List the signed-in user's entries newest first with title, AI tool, weekly hours saved, and status. Let users create, edit, and delete their own entries. The form requires a title and multiline problem description, offers an AI tool dropdown and a department dropdown sourced from the database, and accepts weekly hours saved of zero or more. New entries start at `Idea`. Show the status and manager comment to the author.
- **Manager review.** Managers have all employee capabilities. They can also see every entry with the author's name, filter by status and department, change status, and add or edit a short manager comment.
- **Manager dashboard.** Show total weekly hours saved for `In use` entries, counts by status, weekly hours saved by department, and the most-used AI tools. Use the same `In use` filter for the departmental hours breakdown so it reconciles with the total. Cards or tables are sufficient.
- **Sample data and links.** Include at least 10 sample use cases across at least 3 departments and a footer link to the GitHub repository.

## Database contract

- `departments` has `id` (UUID primary key) and `name` (text).
- `profiles` has `id` (UUID primary key referencing `auth.users`), `full_name` (text), `department_id` (UUID referencing `departments`), `role` (`employee` or `manager`, default `employee`), and `created_at` (timestamptz, default `now()`).
- `use_cases` has `id` (UUID primary key), `user_id` (UUID referencing the author's profile), required `title` and `problem` (text), `ai_tool` (`ChatGPT`, `Claude`, `Copilot`, `Gemini`, or `Other`), `department_id` (UUID referencing `departments`), `hours_saved_per_week` (numeric, at least zero), `status` (`Idea`, `Testing`, `In use`, or `Rejected`, default `Idea`), optional `manager_comment` (text), `created_at` (timestamptz, default `now()`), and `updated_at` (timestamptz, updated on every change).

## Security rules

- Enable RLS on all three tables. Allow authenticated users to read departments.
- Allow employees to select, insert, update, and delete only their own use cases. Enforce ownership and review field restrictions through the database, including requests made directly through the Supabase API. Employee inserts must start at `Idea` with no manager comment, and employee updates must preserve both review fields.
- Before implementing the review field restriction, explain trigger and database function options for review. RLS controls access to rows. Use a database trigger or function to enforce who can change review fields.
- Allow managers to read all use cases and update status and manager comments. Restrict changes to another author's entry to those review fields. Give managers access to the author names needed for review.
- Create all new profiles as employees regardless of signup input. Assign the manager role manually in the Supabase dashboard and prevent users from changing their own role.
- Use only the anon or publishable key in the frontend. Keep the Supabase `service_role` key out of frontend code, Git, and Netlify.
- Test each access rule using the relevant role. In particular, verify that an employee cannot read another employee's entry or change their own status or manager comment using direct requests.

## Workflow and deployment

- Build with Claude Code. Plan and review the schema and RLS before writing migrations. Apply the migration to Supabase after review.
- Keep one GitHub repository and a deployable `main`. Use a branch per feature, such as `feature/auth`, `feature/use-case-form`, `feature/manager-review`, and `feature/dashboard`. Commit often with descriptive messages and merge through GitHub pull requests.
- Write and commit at least one custom skill for a repeated task, such as adding a dashboard card. Use the skill at least once during development.
- Connect Netlify to GitHub so merges into `main` deploy automatically. Deploy the auth flow early. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Netlify and put `/* /index.html 200` in `public/_redirects`.
- Set the Supabase Auth Site URL to the Netlify URL and disable email confirmation for the assignment. Keep the Supabase project active through grading.
- Create a dedicated demo manager and show its email and password on the login page for the grader. The grader signs up separately as an employee.

## Submission checks

In a private browser window, verify that the live HTTPS login page loads without errors, a new employee can sign up, log in and log out, and protected pages redirect when signed out. Create an entry and verify it appears under My use cases as `Idea`. Verify that the employee can edit and delete their own entries and cannot see entries from other employees.

Log in as the demo manager and confirm the review list includes the new employee's entry. Test both filters, change its status, and add a comment. Return to the employee account to confirm those updates are visible. Check that the dashboard matches the sample and review data, refreshing protected routes while signed in works, and the footer links to GitHub. Submit only the live Netlify URL.

## Optional stretch goals

- Auto-categorize new entries using a `categorize-use-case` Edge Function that receives title and problem. Save its result in `use_cases.category` and show category counts on the dashboard. Use the fixed categories Writing, Analysis, Customer support, Coding, Research, Automation, and Other. Keep the function under `supabase/functions/`, deploy it with the Supabase CLI, and store the LLM API key as a Supabase secret.
- Support one screenshot per use case in a private Supabase Storage bucket. Limit viewing to the author and managers with Storage policies.
