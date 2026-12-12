-- Run the whole file in the Supabase SQL Editor as postgres after the schema migration.
-- The editor role can supply stable primary keys. The review trigger also needs auth.uid().
begin;

do $seed$
declare
    manager_id uuid;
    manager_role text;
    dept_id uuid;
    sample record;
    inserted_id uuid;
    added integer := 0;
begin
    begin
        select id, role into strict manager_id, manager_role
        from public.profiles
        where lower(btrim(full_name)) = 'demo manager'
        for share;
    exception
        when no_data_found then
            raise exception 'No profile named Demo Manager was found.';
        when too_many_rows then
            raise exception 'Multiple profiles named Demo Manager were found. The author must be unique.';
    end;

    if manager_role <> 'manager' then
        raise exception 'The Demo Manager profile does not have the manager role.';
    end if;

    -- Set the caller only for this transaction. Keep the existing write trigger active.
    perform set_config('request.jwt.claim.sub', manager_id::text, true);
    perform set_config('request.jwt.claims', json_build_object('sub', manager_id)::text, true);
    if auth.uid() is distinct from manager_id or not tracker_private.is_manager() then
        raise exception 'Could not verify the Demo Manager review identity.';
    end if;

    -- Keep sample keys stable even when titles or review decisions change.
    for sample in
        select * from (values
            (1, 'Sales', 'ChatGPT', 4.5, 'In use',
             'Draft follow-up emails after sales calls',
             'Account executives spend the last hour of each day turning call notes into recap emails. A draft based on approved notes lists open questions, agreed deadlines and the owner of each next step for the rep to verify before sending.',
             'Keep the rep sign-off. The pilot caught two incorrect delivery dates before sending.'),
            (2, 'Marketing', 'Claude', 6, 'In use',
             'Turn webinar transcripts into campaign briefs',
             'Editors replay hour-long webinars to find quotes and examples for newsletters and social posts. A first pass groups highlights by audience and links each proposed quote to a timestamp so editors can check the original recording.',
             'Use the timestamped format for every webinar and confirm speaker permissions before publication.'),
            (3, 'Finance', 'Copilot', 3.5, 'In use',
             'Explain weekly budget variances',
             'Analysts compare actual spend with forecasts across dozens of cost centres and manually write the same explanations each Friday. Copilot drafts commentary from the variance workbook and flags unusual changes for the budget owner to investigate.',
             'Retain the workbook reconciliation and have each budget owner confirm the cause of any variance.'),
            (4, 'HR', 'Gemini', 2, 'In use',
             'Prepare role-specific onboarding checklists',
             'Coordinators copy tasks from several onboarding guides and sometimes miss requirements for remote hires. Gemini combines the approved guides into a first-week checklist grouped by task owner and start date.',
             'The remote onboarding pilot went well. Review the source guides quarterly.'),
            (5, 'IT', 'Copilot', 7, 'In use',
             'Draft regression tests for billing changes',
             'Developers repeatedly write test setup for discounts, partial refunds and invoice rounding. Copilot drafts tests from approved acceptance criteria using synthetic orders so reviewers can focus on missing edge cases and expected totals.',
             'Continue using synthetic fixtures. A developer must verify expected amounts independently.'),
            (6, 'Sales', 'Claude', 5, 'Testing',
             'Map tender requirements to approved answers',
             'Bid writers scan long tender documents for mandatory questions and search a response library for matching answers. A draft matrix links each requirement to a source paragraph and flags gaps that need a subject expert.',
             'Compare the next three matrices with a manual review and record every missed requirement.'),
            (7, 'Marketing', 'ChatGPT', 3, 'Testing',
             'Group customer survey feedback by theme',
             'The research team manually tags hundreds of anonymized survey comments before each campaign review. Suggested themes and representative excerpts help analysts spot recurring complaints while retaining the original response references.',
             'Check a random set of 50 responses against the existing manual labels before expanding the pilot.'),
            (8, 'Finance', 'Other', 4, 'Idea',
             'Extract invoice references from scanned receipts',
             'Accounts payable clerks retype supplier names, invoice numbers and totals from scanned receipts. A document recognition tool could prefill the reconciliation sheet and send uncertain fields to a clerk for confirmation.',
             null),
            (9, 'IT', 'ChatGPT', 2.5, 'Idea',
             'Draft release notes for support agents',
             'Support agents read technical change logs to identify which changes affect customers. A draft based on approved release summaries could group changes by product area and explain what customers will see after deployment.',
             null),
            (10, 'HR', 'Gemini', 3, 'Rejected',
             'Answer leave requests from archived policy documents',
             'HR staff repeatedly search old handbooks to answer questions about leave eligibility. The proposal would generate replies from the shared archive, which mixes current policies with superseded versions from several offices.',
             'The trial quoted outdated eligibility rules. Revisit after HR publishes a version-controlled policy library.')
        ) as samples(sample_key, department, tool, hours, review_status, title, problem, review_comment)
    loop
        select id into dept_id from public.departments where name = sample.department;
        if not found then
            raise exception 'Missing required department: %', sample.department;
        end if;

        -- Defaults enforce Idea and a null comment on insert. Never overwrite an existing row.
        insert into public.use_cases
            (id, user_id, title, problem, ai_tool, department_id, hours_saved_per_week)
        values
            (md5('ai-use-case-tracker/demo/v1/' || sample.sample_key::text)::uuid,
             manager_id, sample.title, sample.problem, sample.tool, dept_id, sample.hours)
        on conflict (id) do nothing
        returning id into inserted_id;

        if found then
            added := added + 1;
            if sample.review_status <> 'Idea' or sample.review_comment is not null then
                update public.use_cases
                set status = sample.review_status, manager_comment = sample.review_comment
                where id = inserted_id and user_id = manager_id;
                if not found then
                    raise exception 'Could not review sample %.', sample.sample_key;
                end if;
            end if;
        end if;
    end loop;

    raise notice 'Added % of 10 sample use cases. Existing rows were left unchanged.', added;
end;
$seed$;

commit;
