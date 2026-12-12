import { supabase } from './supabase';

// Keep reading past the API row limit, with a stable order across pages.
export async function readAll(table, columns, signal) {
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
