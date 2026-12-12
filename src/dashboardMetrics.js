import { statuses } from './useCaseStatuses.js';

function ranked(groups) {
  return Array.from(groups.values()).sort((a, b) =>
    b.value - a.value || a.name.localeCompare(b.name));
}

export function dashboardMetrics(rows) {
  const counts = Object.fromEntries(statuses.map((status) => [status, 0]));
  const tools = new Map();
  const departments = new Map();

  for (const row of rows) {
    counts[row.status] += 1;
    const tool = row.ai_tool;
    if (!tools.has(tool)) tools.set(tool, { name: tool, value: 0 });
    tools.get(tool).value += 1;

    if (row.status !== 'In use') continue;
    const id = row.department_id;
    if (!departments.has(id)) departments.set(id, { name: row.departments.name, value: 0 });
    departments.get(id).value += Number(row.hours_saved_per_week);
  }

  const byDepartment = ranked(departments);
  return {
    counts,
    byDepartment,
    totalHours: byDepartment.reduce((sum, group) => sum + group.value, 0),
    byTool: ranked(tools),
  };
}
