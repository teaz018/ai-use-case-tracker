import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from './supabase';

const demoAccount = {
  email: 'manager@brainster-demo.com',
  password: 'BrainsterDemo2026!',
};

export function AuthForm({ signup = false }) {
  const formRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [notice, setNotice] = useState('');
  const action = signup ? 'Create account' : 'Log in';

  function fillDemoCredentials() {
    const fields = formRef.current.elements;
    fields.email.value = demoAccount.email;
    fields.password.value = demoAccount.password;
    setErrorMessage('');
    fields.authAction.focus();
  }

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
      <form ref={formRef} className="mt-7 space-y-4" onSubmit={submit}>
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
        <button className="primary-button w-full" name="authAction" type="submit" disabled={busy}>
          {busy ? (signup ? 'Creating account…' : 'Logging in…') : action}
        </button>
      </form>
      <p className="mt-6 text-sm">
        {signup ? 'Already have an account? ' : 'Need an account? '}
        <Link to={signup ? '/login' : '/signup'}>{signup ? 'Log in' : 'Sign up'}</Link>
      </p>
      {!signup && (
        <section aria-labelledby="demo-heading" className="mt-6 rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-sm">
          <h2 id="demo-heading" className="text-base font-semibold text-indigo-950">Demo Manager Account</h2>
          <p className="mt-1">For demonstration purposes only.</p>
          <dl className="my-4 grid gap-x-3 gap-y-1 wrap-anywhere sm:grid-cols-[auto_1fr]">
            <dt className="font-medium">Email</dt>
            <dd className="select-all text-slate-950">{demoAccount.email}</dd>
            <dt className="mt-2 font-medium sm:mt-0">Password</dt>
            <dd className="select-all font-mono text-slate-950">{demoAccount.password}</dd>
          </dl>
          <button type="button" className="secondary-button w-full border-indigo-200 text-indigo-700"
            disabled={busy} onClick={fillDemoCredentials}>
            Use demo credentials
          </button>
        </section>
      )}
    </section>
  );
}
