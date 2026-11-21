import { useEffect, useRef, useState } from "react";
import { Navigate, useLocation } from "react-router";
import { useAdminAuth } from "./auth";
import { supabase, supabaseConfigured } from "./supabase";

/** Sign-in for the owner. Password first, then a six-digit TOTP code. Admin access needs aal2. */
export function Login() {
  const { state, refresh, signOut } = useAdminAuth();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/admin";

  if (!supabaseConfigured()) {
    return <Shell title="Admin isn't configured" body="VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY must be set for this build." />;
  }
  if (state.kind === "loading") return <Shell title="Checking your sign-in…" busy />;
  if (state.kind === "owner") return <Navigate to={from} replace />;

  if (state.kind === "unauthorized") {
    return (
      <Shell title="No owner access" body={`${state.email} isn't set up as an owner for Sam Tech Builds. Sign in with the account that manages STB Delivery.`}>
        <button type="button" className="a-btn" onClick={signOut}>Sign out</button>
      </Shell>
    );
  }
  if (state.kind === "error") {
    return (
      <Shell title="Couldn't sign you in" body={state.message}>
        <button type="button" className="a-btn a-btn--primary" onClick={() => refresh()}>Try again</button>
        <button type="button" className="a-btn" onClick={signOut}>Sign out</button>
      </Shell>
    );
  }
  if (state.kind === "signed_out") return <PasswordStep />;
  if (state.kind === "mfa_verify") return <CodeStep email={state.email} onDone={refresh} onCancel={signOut} />;
  return <EnrolStep email={state.email} onDone={refresh} onCancel={signOut} />;
}

function PasswordStep() {
  const { refresh } = useAdminAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    setBusy(false);
    if (err) {
      setError("That email or password isn't right.");
      return;
    }
    setPassword("");
    await refresh();
  };

  return (
    <Shell title="Sign in" body="Owner access to STB Delivery.">
      <form className="a-form" onSubmit={submit}>
        <label className="a-field">
          <span>Email</span>
          <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="a-field">
          <span>Password</span>
          <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p className="a-error" role="alert">{error}</p>}
        <button type="submit" className="a-btn a-btn--primary" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    </Shell>
  );
}

function CodeStep({ email, onDone, onCancel }: { email: string; onDone: () => Promise<void>; onCancel: () => Promise<void> }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const factors = await supabase.auth.mfa.listFactors();
    const totp = factors.data?.totp.find((f) => f.status === "verified");
    if (factors.error || !totp) {
      setBusy(false);
      setError("Couldn't find your authenticator. Sign out and try again.");
      return;
    }
    const { error: err } = await supabase.auth.mfa.challengeAndVerify({ factorId: totp.id, code: code.replace(/\s/g, "") });
    setBusy(false);
    if (err) {
      setError("That code didn't work. Enter the current six-digit code from your app.");
      return;
    }
    await onDone();
  };

  return (
    <Shell title="Enter your code" body={`Signed in as ${email}. Enter the six-digit code from your authenticator app.`}>
      <form className="a-form" onSubmit={verify}>
        <label className="a-field">
          <span>Six-digit code</span>
          <input inputMode="numeric" autoComplete="one-time-code" required value={code} maxLength={7} onChange={(e) => setCode(e.target.value)} />
        </label>
        {error && <p className="a-error" role="alert">{error}</p>}
        <button type="submit" className="a-btn a-btn--primary" disabled={busy || code.replace(/\s/g, "").length !== 6}>
          {busy ? "Checking…" : "Continue"}
        </button>
        <button type="button" className="a-btn a-btn--quiet" onClick={onCancel}>Sign out</button>
      </form>
    </Shell>
  );
}

function EnrolStep({ email, onDone, onCancel }: { email: string; onDone: () => Promise<void>; onCancel: () => Promise<void> }) {
  const [enroll, setEnroll] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Start once. Abandoned, unverified enrolments are removed first so only one is pending.
  // The ref guards React's development double-run of effects, which would otherwise race two enrolments.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      const factors = await supabase.auth.mfa.listFactors();
      for (const f of factors.data?.all ?? []) {
        if (f.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
      const { data, error: err } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `STB Delivery ${new Date().toISOString().slice(0, 10)}` });
      // React 18 ignores updates after unmount, so no cancellation flag is needed here.
      if (err || !data) setError("Couldn't start two-factor setup. Reload to try again.");
      else setEnroll({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    })();
  }, []);

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enroll) return;
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.auth.mfa.challengeAndVerify({ factorId: enroll.id, code: code.replace(/\s/g, "") });
    setBusy(false);
    if (err) {
      setError("That code didn't work. Enter the current six-digit code from your app.");
      return;
    }
    await onDone();
  };

  return (
    <Shell title="Set up two-factor sign-in" body={`Signed in as ${email}. STB Delivery needs an authenticator code for every sign-in.`}>
      {enroll ? (
        <form className="a-form a-form--mfa" onSubmit={verify}>
          <img src={enroll.qr} alt="QR code to add STB Delivery to your authenticator app" width={180} height={180} />
          <p>Scan this with Google Authenticator, 1Password or a similar app, or enter the key <code>{enroll.secret}</code>.</p>
          <label className="a-field">
            <span>Six-digit code from the app</span>
            <input inputMode="numeric" autoComplete="one-time-code" required value={code} maxLength={7} onChange={(e) => setCode(e.target.value)} />
          </label>
          {error && <p className="a-error" role="alert">{error}</p>}
          <button type="submit" className="a-btn a-btn--primary" disabled={busy || code.replace(/\s/g, "").length !== 6}>
            {busy ? "Checking…" : "Turn on and continue"}
          </button>
          <button type="button" className="a-btn a-btn--quiet" onClick={onCancel}>Sign out</button>
        </form>
      ) : (
        <p role="status">{error ?? "Preparing your setup…"}</p>
      )}
    </Shell>
  );
}

function Shell({ title, body, busy, children }: { title: string; body?: string; busy?: boolean; children?: React.ReactNode }) {
  return (
    <main className="a-login" aria-busy={busy || undefined}>
      <div className="a-card">
        <p className="a-brand">Sam Tech Builds</p>
        <h1>{title}</h1>
        {body && <p className="a-lead">{body}</p>}
        {children}
      </div>
    </main>
  );
}
