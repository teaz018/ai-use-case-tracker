import { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from './supabase';

export function AuthForm({ signup = false }) {
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [notice, setNotice] = useState('');
  const action = signup ? 'Create account' : 'Log in';

  async function submit(event) {
    event.preventDefault();
    setErrorMessage('');
    setNotice('');

    const fields = new FormData(event.currentTarget);
    const email = fields.get('email').trim();
    const password = fields.get('password');
    const fullName = signup ? fields.get('fullName').trim() : '';

    if (signup && !fullName) {
      setErrorMessage('Enter your full name.');
      return;
    }

    setBusy(true);
    try {
      const { data, error } = signup
        ? await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName } },
        })
        : await supabase.auth.signInWithPassword({ email, password });

      if (error) {
        setErrorMessage(`${signup ? 'Could not create your account' : 'Could not log in'}. ${error.message}`);
      } else if (signup && !data.session) {
        setNotice('Check your email for a confirmation link, then log in.');
      }
    } catch {
      setErrorMessage('Could not reach Supabase. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel mx-auto max-w-md" aria-labelledby="auth-heading">
      <h1 id="auth-heading">{action}</h1>
      <form className="mt-7 space-y-4" onSubmit={submit}>
        {signup && (
          <label>
            Full name
            <input name="fullName" autoComplete="name" required />
          </label>
        )}
        <label>
          Email
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            autoComplete={signup ? 'new-password' : 'current-password'}
            minLength={signup ? 6 : undefined}
            required
          />
        </label>
        {errorMessage && <p className="text-red-700" role="alert">{errorMessage}</p>}
        {notice && <p role="status">{notice}</p>}
        <button className="primary-button w-full" type="submit" disabled={busy}>
          {busy ? (signup ? 'Creating account…' : 'Logging in…') : action}
        </button>
      </form>
      <p className="mt-6 text-sm">
        {signup ? 'Already have an account? ' : 'Need an account? '}
        <Link to={signup ? '/login' : '/signup'}>{signup ? 'Log in' : 'Sign up'}</Link>
      </p>
    </section>
  );
}
