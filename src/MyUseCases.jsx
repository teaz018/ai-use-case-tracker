import { useState } from 'react';
import { supabase } from './supabase';

export function MyUseCases({ email }) {
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  async function logout() {
    setBusy(true);
    setErrorMessage('');
    try {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) setErrorMessage(`Could not log out. ${error.message}`);
    } catch {
      setErrorMessage('Could not reach Supabase. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel" aria-labelledby="use-cases-heading">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 id="use-cases-heading">My use cases</h1>
          <p className="mt-2 break-all text-sm">Signed in as {email}</p>
        </div>
        <button className="primary-button" type="button" disabled={busy} onClick={logout}>
          {busy ? 'Logging out…' : 'Log out'}
        </button>
      </div>
      {errorMessage && <p className="mt-4 text-red-700" role="alert">{errorMessage}</p>}
    </section>
  );
}
