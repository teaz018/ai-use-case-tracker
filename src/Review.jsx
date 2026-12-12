import { useEffect, useState } from 'react';
import { supabase } from './supabase';

const statuses = ['Idea', 'Testing', 'In use', 'Rejected'];

// Keep reading past the API row limit, with a stable order across pages.
async function readAll(table, columns, signal) {
  const rows = [];
  while (!signal.aborted) {
    let query = supabase.from(table).select(columns, { count: 'exact' });
    if (table === 'use_cases') query = query.order('created_at', { ascending: false });
    const { data, error, count } = await query.order('id')
      .range(rows.length, rows.length + 499).abortSignal(signal);
    if (error) throw error;
    rows.push(...data);
    if (!data.length || rows.length >= count) break;
  }
  return rows;
}

export function Review() {
  const [entries, setEntries] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState('');
  const [department, setDepartment] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const [cases, authors] = await Promise.all([
          readAll('use_cases', 'id, user_id, title, problem, ai_tool, departments(name), hours_saved_per_week, status, manager_comment', signal),
          readAll('use_case_authors', 'id, full_name', signal),
        ]);
        if (signal.aborted) return;
        const names = new Map(authors.map(({ id, full_name }) => [id, full_name]));
        setEntries(cases.map((entry) => ({
          ...entry,
          author: names.get(entry.user_id) ?? 'Author unavailable',
          department: entry.departments.name,
        })));
      } catch (err) {
        if (!signal.aborted) setError(`Could not load use cases. ${err.message}`);
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt]);

  function applyReview(entry, review) {
    setEntries((current) => current.map((item) =>
      item.id === entry.id ? { ...item, ...review } : item));
    setNotice(`Review saved for “${entry.title}”.`);
  }

  const departments = [...new Set(entries?.map((entry) => entry.department))].sort();
  const matches = entries?.filter((entry) =>
    (!status || entry.status === status) && (!department || entry.department === department));

  return (
    <section>
      <h1 className="mb-7">Review</h1>
      {error ? (
        <div className="panel">
          <p role="alert" className="text-red-700">{error}</p>
          <button className="secondary-button mt-4" onClick={() => {
            setError('');
            setAttempt((value) => value + 1);
          }}>Try again</button>
        </div>
      ) : !entries ? (
        <p role="status">Loading use cases…</p>
      ) : !entries.length ? (
        <p className="panel">There are no use cases to review yet.</p>
      ) : (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2">
            <label>Filter by status
              <select value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value="">All statuses</option>
                {statuses.map((value) => <option key={value}>{value}</option>)}
              </select>
            </label>
            <label>Filter by department
              <select value={department} onChange={(event) => setDepartment(event.target.value)}>
                <option value="">All departments</option>
                {departments.map((value) => <option key={value}>{value}</option>)}
              </select>
            </label>
          </div>
          {notice && <p role="status" className="mb-4 wrap-anywhere text-green-800">{notice}</p>}
          {!matches.length && <p className="panel">No use cases match these filters.</p>}
          <ul className="space-y-4">
            {matches.map((entry) => (
              <ReviewCard key={entry.id} entry={entry} onSaved={applyReview}
                clearNotice={() => setNotice('')} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function ReviewCard({ entry, onSaved, clearNotice }) {
  const [status, setStatus] = useState(entry.status);
  const [comment, setComment] = useState(entry.manager_comment ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    clearNotice();
    try {
      const { data, error } = await supabase.from('use_cases')
        .update({ status, manager_comment: comment.trim() || null })
        .eq('id', entry.id).select('status, manager_comment').single();
      if (error) throw error;
      setStatus(data.status);
      setComment(data.manager_comment ?? '');
      onSaved(entry, data);
    } catch (err) {
      setError(`Could not save review. ${err.message}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <li className="panel wrap-anywhere">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="text-xl font-semibold text-slate-950">{entry.title}</h2>
        <span className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-medium text-indigo-800">
          {entry.status}
        </span>
      </div>
      <p className="mt-1 text-sm">By {entry.author} · {entry.department}</p>
      <p className="mt-4 whitespace-pre-wrap">{entry.problem}</p>
      <p className="mt-3 text-sm font-medium">{entry.ai_tool} · {entry.hours_saved_per_week} hours saved per week</p>
      <form className="mt-5 space-y-4 border-t border-slate-200 pt-4" onSubmit={save}
        onChange={clearNotice} aria-label={`Review ${entry.title}`}>
        <label className="sm:max-w-xs">Status
          <select disabled={saving} value={status} onChange={(event) => setStatus(event.target.value)}>
            {statuses.map((value) => <option key={value}>{value}</option>)}
          </select>
        </label>
        <label>Manager comment
          <textarea rows={2} disabled={saving} value={comment}
            onChange={(event) => setComment(event.target.value)} />
        </label>
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <button className="primary-button" disabled={saving}>
          {saving ? 'Saving…' : 'Save review'}
        </button>
      </form>
    </li>
  );
}
