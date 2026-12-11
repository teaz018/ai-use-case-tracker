import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import { UseCaseForm } from './UseCaseForm';

const useCaseColumns = 'id, title, problem, ai_tool, department_id, hours_saved_per_week, status, manager_comment';

export function MyUseCases({ user }) {
  const [entries, setEntries] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [form, setForm] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    async function loadEntries() {
      try {
        const { data, error } = await supabase
          .from('use_cases')
          .select(useCaseColumns)
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .abortSignal(controller.signal);
        if (error) throw error;
        if (!controller.signal.aborted) setEntries(data);
      } catch (error) {
        if (!controller.signal.aborted) setLoadError(`Could not load your use cases. ${error.message}`);
      }
    }

    void loadEntries();
    return () => controller.abort();
  }, [user.id, loadAttempt]);

  async function saveEntry(details) {
    const editingId = form.entry?.id;
    const table = supabase.from('use_cases');
    const write = editingId
      ? table.update(details).eq('id', editingId).eq('user_id', user.id)
      : table.insert({ ...details, user_id: user.id });
    const { data, error } = await write.select(useCaseColumns).maybeSingle();

    if (error) throw error;
    if (!data) throw new Error('This use case is no longer available.');

    setEntries((current) => editingId
      ? current.map((entry) => entry.id === editingId ? data : entry)
      : [data, ...current]);
    setForm(null);
  }

  async function deleteEntry(entry) {
    if (!window.confirm(`Delete “${entry.title}”? This cannot be undone.`)) return;

    setDeletingId(entry.id);
    setActionError('');
    try {
      const { error } = await supabase
        .from('use_cases')
        .delete()
        .eq('id', entry.id)
        .eq('user_id', user.id);
      if (error) throw error;
      setEntries((current) => current.filter(({ id }) => id !== entry.id));
    } catch (error) {
      setActionError(`Could not delete the use case. ${error.message}`);
    } finally {
      setDeletingId(null);
    }
  }

  async function logout() {
    setLoggingOut(true);
    setActionError('');
    try {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) throw error;
    } catch (error) {
      setActionError(`Could not log out. ${error.message}`);
    } finally {
      setLoggingOut(false);
    }
  }

  function openForm(entry = null) {
    setActionError('');
    setForm({ entry });
  }

  return (
    <section aria-labelledby="use-cases-heading">
      <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 id="use-cases-heading">My use cases</h1>
          <p className="mt-2 break-all text-sm">Signed in as {user.email}</p>
        </div>
        <button
          className="secondary-button"
          type="button"
          disabled={loggingOut || Boolean(deletingId)}
          onClick={logout}
        >
          {loggingOut ? 'Logging out…' : 'Log out'}
        </button>
      </div>

      {actionError && <p className="mb-4 text-red-700" role="alert">{actionError}</p>}

      {form ? (
        <UseCaseForm
          entry={form.entry}
          onSave={saveEntry}
          onCancel={() => setForm(null)}
          interactionDisabled={loggingOut}
        />
      ) : loadError ? (
        <div className="panel">
          <p className="text-red-700" role="alert">{loadError}</p>
          <button
            className="secondary-button mt-4"
            type="button"
            onClick={() => {
              setLoadError('');
              setLoadAttempt((attempt) => attempt + 1);
            }}
          >
            Try again
          </button>
        </div>
      ) : entries === null ? (
        <p role="status">Loading your use cases…</p>
      ) : entries.length === 0 ? (
        <div className="panel">
          <p>You haven’t added any use cases yet.</p>
          <button
            className="primary-button mt-4"
            type="button"
            disabled={loggingOut}
            onClick={() => openForm()}
          >
            Add use case
          </button>
        </div>
      ) : (
        <>
          <div className="mb-4 flex justify-end">
            <button
              className="primary-button"
              type="button"
              disabled={Boolean(deletingId) || loggingOut}
              onClick={() => openForm()}
            >
              Add use case
            </button>
          </div>
          <ul className="space-y-4">
            {entries.map((entry) => (
              <li className="panel" key={entry.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <h2 className="min-w-0 wrap-anywhere text-xl font-semibold text-slate-950">
                    {entry.title}
                  </h2>
                  <span className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-medium text-indigo-800">
                    {entry.status}
                  </span>
                </div>
                <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm">
                  <div>
                    <dt className="text-slate-600">AI tool</dt>
                    <dd className="font-medium text-slate-950">{entry.ai_tool}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-600">Hours saved per week</dt>
                    <dd className="font-medium text-slate-950">{entry.hours_saved_per_week}</dd>
                  </div>
                </dl>
                {entry.manager_comment && (
                  <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm">
                    <p className="font-semibold text-slate-900">Manager comment</p>
                    <p className="mt-1 wrap-anywhere whitespace-pre-wrap">{entry.manager_comment}</p>
                  </div>
                )}
                <div className="mt-5 flex flex-wrap gap-2">
                  <button
                    className="secondary-button"
                    type="button"
                    aria-label={`Edit ${entry.title}`}
                    disabled={Boolean(deletingId) || loggingOut}
                    onClick={() => openForm(entry)}
                  >
                    Edit
                  </button>
                  <button
                    className="secondary-button text-red-700"
                    type="button"
                    aria-label={`Delete ${entry.title}`}
                    disabled={Boolean(deletingId) || loggingOut}
                    onClick={() => deleteEntry(entry)}
                  >
                    {deletingId === entry.id ? 'Deleting…' : 'Delete'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
