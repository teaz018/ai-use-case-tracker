import { useEffect, useState } from 'react';
import { Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { Dashboard } from './Dashboard';
import { Review } from './Review';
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

  return <AppRoutes key={session?.user.id} session={session} />;
}

function AppRoutes({ session }) {
  const [role, setRole] = useState(null);
  const [roleError, setRoleError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    async function loadRole() {
      const { data, error } = await supabase.from('profiles')
        .select('role').eq('id', userId).abortSignal(controller.signal).single();
      if (controller.signal.aborted) return;
      if (error) setRoleError(true);
      else setRole(data.role);
    }
    void loadRole();
    return () => controller.abort();
  }, [userId, attempt]);

  function managerPage(page) {
    if (!session) return <Navigate to="/login" replace />;
    if (roleError) return null;
    if (role === null) return <p role="status">Checking access...</p>;
    return role === 'manager' ? page : <Navigate to="/my-use-cases" replace />;
  }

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
        <Route path="/review" element={managerPage(<Review />)} />
        <Route path="/dashboard" element={managerPage(<Dashboard />)} />
        <Route path="*" element={<Navigate to={home} replace />} />
      </Routes>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap justify-between gap-4 px-6 py-5 font-semibold text-slate-900">
          AI Use-Case Tracker
          {role === 'manager' && (
            <nav className="flex flex-wrap gap-5 text-sm" aria-label="Main">
              <NavLink to="/my-use-cases">My use cases</NavLink>
              <NavLink to="/review">Review</NavLink>
              <NavLink to="/dashboard">Dashboard</NavLink>
            </nav>
          )}
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12 sm:py-20">
        {roleError && (
          <div className="panel mb-6">
            <p role="alert" className="mb-4 text-red-700">Could not check manager access.</p>
            <button className="secondary-button mr-4" onClick={() => {
              setRoleError(false);
              setAttempt((value) => value + 1);
            }}>Try again</button>
            <NavLink to="/my-use-cases">My use cases</NavLink>
          </div>
        )}
        {content}
      </main>
      <footer className="border-t border-slate-200 bg-white px-6 py-5 text-center text-sm">
        <a href="https://github.com/teaz018/ai-use-case-tracker" target="_blank" rel="noopener noreferrer">
          View on GitHub <span aria-hidden="true">↗</span>
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </footer>
    </div>
  );
}
