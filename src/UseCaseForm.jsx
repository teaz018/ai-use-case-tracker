import { useEffect, useState } from 'react';
import { supabase } from './supabase';

const aiTools = ['ChatGPT', 'Claude', 'Copilot', 'Gemini', 'Other'];

export function UseCaseForm({ entry, onSave, onCancel, interactionDisabled }) {
  const [departments, setDepartments] = useState(null);
  const [departmentError, setDepartmentError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    async function loadDepartments() {
      try {
        const { data, error } = await supabase
          .from('departments')
          .select('id, name')
          .order('name')
          .abortSignal(controller.signal);
        if (error) throw error;
        if (!controller.signal.aborted) setDepartments(data);
      } catch (error) {
        if (!controller.signal.aborted) {
          setDepartmentError(`Could not load departments. ${error.message}`);
        }
      }
    }

    void loadDepartments();
    return () => controller.abort();
  }, [loadAttempt]);

  async function submit(event) {
    event.preventDefault();
    if (saving || interactionDisabled || !departments?.length) return;

    const fields = new FormData(event.currentTarget);
    const title = fields.get('title').trim();
    const problem = fields.get('problem').trim();

    if (!title || !problem) {
      setSaveError('Enter a title and describe the problem it solves.');
      return;
    }

    setSaving(true);
    setSaveError('');
    try {
      await onSave({
        title,
        problem,
        ai_tool: fields.get('ai_tool'),
        department_id: fields.get('department_id'),
        hours_saved_per_week: fields.get('hours_saved_per_week'),
      });
    } catch (error) {
      setSaveError(`Could not save this use case. ${error.message}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel max-w-2xl" aria-labelledby="use-case-form-heading">
      <h2 id="use-case-form-heading" className="text-xl font-semibold text-slate-950">
        {entry ? 'Edit use case' : 'Add use case'}
      </h2>
      <form className="mt-5" onSubmit={submit}>
        <fieldset className="space-y-4" disabled={saving || interactionDisabled}>
          <label>
            Title
            <input name="title" defaultValue={entry?.title ?? ''} required />
          </label>
          <label>
            Problem it solves
            <textarea name="problem" rows={4} defaultValue={entry?.problem ?? ''} required />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              AI tool
              <select name="ai_tool" defaultValue={entry?.ai_tool ?? ''} required>
                <option value="" disabled>Choose an AI tool</option>
                {aiTools.map((tool) => <option key={tool}>{tool}</option>)}
              </select>
            </label>
            <div>
              <label>
                Department
                {departments?.length ? (
                  <select key="loaded" name="department_id" defaultValue={entry?.department_id ?? ''} required>
                    <option value="" disabled>Choose a department</option>
                    {departments.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                  </select>
                ) : (
                  <select disabled><option>Choose a department</option></select>
                )}
              </label>
              {departmentError ? (
                <div className="mt-2 text-sm">
                  <p className="text-red-700" role="alert">{departmentError}</p>
                  <button
                    type="button"
                    className="secondary-button mt-2"
                    onClick={() => {
                      setDepartmentError('');
                      setLoadAttempt((attempt) => attempt + 1);
                    }}
                  >
                    Retry departments
                  </button>
                </div>
              ) : departments === null ? (
                <p className="mt-2 text-sm" role="status">Loading departments…</p>
              ) : departments.length === 0 ? (
                <p className="mt-2 text-sm" role="status">No departments are available yet.</p>
              ) : null}
            </div>
          </div>
          <label className="max-w-56">
            Hours saved per week
            <input
              name="hours_saved_per_week"
              type="number"
              min="0"
              step="any"
              defaultValue={entry?.hours_saved_per_week ?? ''}
              required
            />
          </label>
          {saveError && <p className="text-sm text-red-700" role="alert">{saveError}</p>}
          <div className="flex flex-wrap gap-2">
            <button className="primary-button" type="submit" disabled={!departments?.length}>
              {saving ? 'Saving…' : 'Save use case'}
            </button>
            <button className="secondary-button" type="button" onClick={onCancel}>
              Cancel
            </button>
          </div>
        </fieldset>
      </form>
    </section>
  );
}
