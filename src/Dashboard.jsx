import { useEffect, useState } from 'react';
import { dashboardMetrics } from './dashboardMetrics';
import { readAll } from './readAll';

const columns = 'status, hours_saved_per_week, department_id, departments(name), ai_tool';
const number = new Intl.NumberFormat('en', { maximumSignificantDigits: 15 });
const statusColors = {
  Idea: 'bg-indigo-500',
  Testing: 'bg-amber-500',
  'In use': 'bg-teal-600',
  Rejected: 'bg-rose-500',
};

export function Dashboard() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const data = await readAll('use_cases', columns, signal);
        if (!signal.aborted) setRows(data);
      } catch (err) {
        if (!signal.aborted) setError(`Could not load the dashboard. ${err.message}`);
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt]);

  return (
    <section aria-labelledby="dashboard-heading">
      <h1 id="dashboard-heading" className="mb-7">Dashboard</h1>
      {error ? (
        <div className="panel">
          <p role="alert" className="text-red-700">{error}</p>
          <button className="secondary-button mt-4" onClick={() => {
            setError('');
            setAttempt((value) => value + 1);
          }}>Try again</button>
        </div>
      ) : rows === null ? (
        <p role="status">Loading dashboard…</p>
      ) : (
        <Metrics rows={rows} />
      )}
    </section>
  );
}

function Metrics({ rows }) {
  const { counts, totalHours, byDepartment, byTool } = dashboardMetrics(rows);
  return (
    <div className="grid gap-5 tabular-nums md:grid-cols-2">
      {!rows.length && (
        <p role="status" className="md:col-span-2">No use cases have been submitted yet.</p>
      )}
      <section className="panel min-w-0 bg-indigo-700 text-white">
        <h2 className="text-lg font-semibold">Hours saved per week</h2>
        <p className="my-4 wrap-anywhere text-5xl font-semibold tracking-tight">
          {number.format(totalHours)}
        </p>
        <p className="text-sm text-indigo-100">Only use cases marked “In use”</p>
      </section>
      <section className="panel">
        <h2 className="text-lg font-semibold text-slate-950">Use cases by status</h2>
        <div aria-hidden="true" className="my-5 flex h-2 overflow-hidden rounded-full bg-slate-100">
          {Object.entries(counts).map(([status, count]) => (
            <div key={status} className={statusColors[status]} style={{ flex: count }} />
          ))}
        </div>
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          {Object.entries(counts).map(([status, count]) => (
            <div key={status} className="flex items-center justify-between gap-2">
              <dt className="flex items-center gap-2">
                <span className={`size-2.5 rounded-full ${statusColors[status]}`} />
                {status}
              </dt>
              <dd className="font-semibold text-slate-950">{number.format(count)}</dd>
            </div>
          ))}
        </dl>
      </section>
      <Ranking title="Hours saved by department" subtitle="Hours per week · In use only"
        groups={byDepartment} color="bg-teal-600" empty="No use cases are marked “In use”." />
      <Ranking title="Most used AI tools" subtitle="Use cases · All statuses"
        groups={byTool} color="bg-indigo-500" empty="No AI tools recorded yet." />
    </div>
  );
}

function Ranking({ title, subtitle, groups, color, empty }) {
  const highest = groups[0]?.value;
  return (
    <section className="panel min-w-0">
      <h2 className="text-lg font-semibold text-slate-950">{title}</h2>
      <p className="mt-1 mb-6 text-sm text-slate-600">{subtitle}</p>
      {!groups.length ? <p className="text-sm">{empty}</p> : (
        <dl className="space-y-5 text-sm">
          {groups.map(({ name, value }) => (
            <div key={name} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2">
              <dt className="wrap-anywhere font-medium">{name}</dt>
              <dd className="contents">
                <span className="font-semibold text-slate-950">{number.format(value)}</span>
                <div aria-hidden="true" className="col-span-2 rounded-full bg-slate-100">
                  <div className={`h-2 rounded-full ${color}`}
                    style={{ width: highest ? `${value / highest * 100}%` : '0%' }} />
                </div>
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
