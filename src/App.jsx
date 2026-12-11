import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthForm } from './AuthForm';
import { MyUseCases } from './MyUseCases';
import { supabase } from './supabase';

export function App() {
  const [session, setSession] = useState(undefined);

  useEffect(() => {
    if (!supabase) return;

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, currentSession) => setSession(currentSession),
    );
    return () => subscription.unsubscribe();
  }, []);

  let content;

  if (!supabase) {
    content = (
      <section className="panel">
        <h1>Connect Supabase</h1>
        <p>Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then restart the app.</p>
      </section>
    );
  } else if (session === undefined) {
    content = <p role="status">Checking your session…</p>;
  } else {
    const home = session ? '/my-use-cases' : '/login';
    content = (
      <Routes>
        <Route path="/login" element={session
          ? <Navigate to={home} replace />
          : <AuthForm key="login" />} />
        <Route path="/signup" element={session
          ? <Navigate to={home} replace />
          : <AuthForm key="signup" signup />} />
        <Route path="/my-use-cases" element={session
          ? <MyUseCases key={session.user.id} user={session.user} />
          : <Navigate to="/login" replace />} />
        <Route path="*" element={<Navigate to={home} replace />} />
      </Routes>
    );
  }

  return (
    <>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-6 py-5 font-semibold text-slate-900">
          AI Use-Case Tracker
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-12 sm:py-20">{content}</main>
    </>
  );
}
