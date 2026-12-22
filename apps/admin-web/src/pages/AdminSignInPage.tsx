import { useEffect, useState, type FormEvent } from 'react';
import { InlineIcon } from '../components/InlineIcon';
import './AdminSignIn.css';

const medigoLogo = new URL('../medigo-logo.png', import.meta.url).href;

interface AdminSignInPageProps {
  onLogin: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  onSendReset: () => Promise<void>;
  onVerifyReset: (otp: string) => Promise<string>;
  onResetPassword: (verificationToken: string, password: string) => Promise<void>;
  busy: boolean;
  error: string;
}

function ResetPasswordField({ label, confirm, busy }: { label: string; confirm: boolean; busy: boolean }) {
  const [visible, setVisible] = useState(false);
  const id = confirm ? 'confirm-password' : 'reset-password';
  return (
    <div className="admin-signin-field-group">
      <label htmlFor={id}><InlineIcon name="lock" />{label}</label>
      <div className="admin-signin-input-wrap admin-password-field">
        <input id={id} name={id} type={visible ? 'text' : 'password'} autoComplete="new-password"
          placeholder={confirm ? 'Re-enter new password' : 'Enter new password'}
          minLength={8} maxLength={72} required disabled={busy} />
        <button className="admin-password-toggle" type="button" disabled={busy}
          aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`} aria-pressed={visible}
          onClick={() => setVisible(!visible)}>
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />
            {visible && <path d="m3 3 18 18" />}
          </svg>
        </button>
      </div>
    </div>
  );
}

export default function AdminSignInPage({
  onLogin,
  onSendReset,
  onVerifyReset,
  onResetPassword,
  busy,
  error,
}: AdminSignInPageProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetStage, setResetStage] = useState<'verify' | 'password'>('verify');
  const [resetOtp, setResetOtp] = useState('');
  const [verificationToken, setVerificationToken] = useState('');
  const creatingPassword = resetOpen && resetStage === 'password';
  const [resetBusy, setResetBusy] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetMessage, setResetMessage] = useState('');

  useEffect(() => {
    document.documentElement.classList.add('admin-login-html');
    return () => document.documentElement.classList.remove('admin-login-html');
  }, []);

  const verifying = resetOpen && resetStage === 'verify';
  const [resendAt, setResendAt] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [caret, setCaret] = useState(0);

  useEffect(() => {
    if (!resendAt) return;
    const tick = () => {
      const seconds = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
      setSecondsLeft(seconds);
      if (!seconds) setResendAt(0);
    };
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [resendAt]);

  async function requestResetCode() {
    setResetError('');
    setResetMessage('');
    setResetBusy(true);
    try {
      if (Date.now() < resendAt) return;
      await onSendReset();
      setResendAt(Date.now() + 60000);
      setCaret(0);
      setResetStage('verify');
      setResetOtp('');
    } catch (cause) {
      setResetError(cause instanceof Error ? cause.message : 'Could not send the verification code');
    } finally {
      setResetBusy(false);
    }
  }


  async function verifyResetCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResetError('');
    setResetBusy(true);
    try {
      setVerificationToken(await onVerifyReset(resetOtp));
      setResetStage('password');
    } catch (cause) {
      setResetError(cause instanceof Error ? cause.message : 'Could not verify the code');
    } finally {
      setResetBusy(false);
    }
  }

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const resetPassword = String(fields.get('reset-password') ?? '');
    if (resetPassword !== fields.get('confirm-password')) {
      setResetError('The passwords do not match. Re-enter your new password.');
      event.currentTarget.querySelector<HTMLInputElement>('#confirm-password')?.focus();
      return;
    }
    setResetError('');
    setResetBusy(true);
    try {
      await onResetPassword(verificationToken, resetPassword);
      setResetOpen(false);
      setResetStage('verify');
      setResetOtp('');
      setVerificationToken('');
        setResetMessage('Password updated. Sign in with your new password.');
    } catch (cause) {
      setResetError(cause instanceof Error ? cause.message : 'Could not update the password');
    } finally {
      setResetBusy(false);
    }
  }

  function closeReset() {
    setResetOpen(false);
    setResetStage('verify');
    setResetError('');
    setResetMessage('');
    setResetOtp('');
    setVerificationToken('');
  }

  return (
    <main className={verifying ? "admin-auth-page admin-code-page" : creatingPassword ? "admin-auth-page admin-create-password" : "admin-auth-page"}>
      <section className="admin-branding-panel" aria-label="About ZIVIPLUS">
        <div className="admin-brand-header" aria-label="ZIVIPLUS">
          <div className="admin-brand-icon-wrap">
            <img src={medigoLogo} alt="" className="admin-brand-mascot" />
          </div>
          <div className="admin-brand-text">
            <span className="admin-brand-title">ZIVIPLUS</span>
            <span className="admin-brand-subtitle">CARE, DELIVERED</span>
          </div>
        </div>

        <div className="admin-branding-content">
          <p className="admin-hero-eyebrow">Admin portal</p>
          <h1 className="admin-hero-heading">{verifying ? <>Secure Access<br />to Admin Portal</> : <>Manage Your<br />Operations</>}</h1>
          <p className="admin-hero-description">{verifying ? 'Verify your identity to reset your admin password.' : 'Control orders, pharmacies, deliveries and settlements from a single dashboard.'}</p>
          <ul className="admin-feature-tiles">
            <li><InlineIcon name="package" />Orders</li>
            <li><InlineIcon name="grid" />Pharmacies</li>
            <li><InlineIcon name="truck" />Deliveries</li>
            <li><InlineIcon name="report" />Reports</li>
          </ul>
        </div>
        <div className="admin-branding-bottom" aria-hidden="true">
          <div className="admin-laptop">
            <div className="admin-laptop-toolbar" />
            <div className="admin-laptop-charts">
              {verifying ? <InlineIcon name="lock" size={44} /> : <><div className="admin-chart-bars"><i /><i /><i /><i /></div>
              <div className="admin-chart-ring" /></>}
            </div>
          </div>
          <div className="admin-medical-case">+</div>
        </div>
      </section>

      <section className="admin-form-panel" aria-label={resetOpen ? "Password recovery" : "Sign in"}>
        <div className="admin-login-card">
          {verifying ? <div className="admin-code-envelope" aria-hidden="true"><span>******</span></div> : <div className="admin-auth-lock"><InlineIcon name="lock" size={28} /></div>}
          <h2 className="admin-card-heading">{resetOpen ? (resetStage === 'verify' ? 'Verify your code' : 'Create a new password') : 'Admin sign in'}</h2>
          {resetOpen && <p className="admin-card-subtitle">{resetStage === 'verify' ? 'Check the registered admin inbox for your six-digit code.' : 'Use 8 to 72 characters for your new admin password.'}</p>}

          {resetOpen ? (
            <form
              className="admin-signin-form"
              onSubmit={(event) => void (resetStage === 'verify'
                  ? verifyResetCode(event)
                  : updatePassword(event))}
            >
              {resetStage === 'verify' && (
                <label className="admin-code-entry">
                  <span className="sr-only">Six-digit verification code</span>
                  {Array.from({ length: 6 }, (_, index) => (
                    <span key={index} aria-hidden="true" className={index === Math.min(caret, 5) ? 'code-cell current' : 'code-cell'}>{resetOtp[index]}</span>
                  ))}
                  <input id="reset-otp" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required value={resetOtp}
                    onChange={event => {
                      const digits = event.currentTarget.value.replace(/[^0-9]/g, '').slice(0, 6);
                      setResetOtp(digits);
                      setCaret(Math.min(event.currentTarget.selectionStart ?? digits.length, digits.length));
                    }}
                    onSelect={event => setCaret(event.currentTarget.selectionStart ?? resetOtp.length)}
                    readOnly={resetBusy} autoFocus />
                </label>
              )}
              {resetStage === 'password' && (
                <>
                  <ResetPasswordField label="New password" confirm={false} busy={resetBusy} />
                  <ResetPasswordField label="Confirm password" confirm busy={resetBusy} />
                </>
              )}
              {resetMessage && <p className="admin-reset-message" role="status">{resetMessage}</p>}
              {resetError && <p className="admin-error-banner" role="alert">{resetError}</p>}
              <button className="admin-signin-btn" type="submit" disabled={resetBusy}>
                {resetBusy ? 'Please wait…' : resetStage === 'verify' ? 'Verify code' : 'Update password'}
              </button>
              {resetStage === 'verify' && <button className="admin-text-button" type="button" disabled={resetBusy || secondsLeft > 0} onClick={() => void requestResetCode()}><InlineIcon name="clock" /> {secondsLeft ? `Resend code in ${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}` : 'Resend code'}</button>}
              <button className="admin-text-button" type="button" disabled={resetBusy} onClick={closeReset}>Back to sign in</button>
            </form>
          ) : (
          <>
          <form className="admin-signin-form" onSubmit={(event) => void onLogin(event)}>
            <div className="admin-signin-field-group">
              <label htmlFor="admin-email"><InlineIcon name="mail" />Email address</label>
              <div className="admin-signin-input-wrap">
                <input
                  id="admin-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  required
                  placeholder="Enter your email"
                  disabled={busy}
                />
              </div>
            </div>
            <div className="admin-signin-field-group">
              <label htmlFor="admin-password"><InlineIcon name="lock" />Password</label>
              <div className="admin-signin-input-wrap admin-password-field">
                <input
                  id="admin-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  placeholder="Enter your password"
                  disabled={busy}
                />
                <button className="admin-password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)} disabled={busy}>
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    {showPassword ? (
                      <>
                        <path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                        <path d="M9.9 5.2A11.8 11.8 0 0 1 12 5c5.2 0 9 5.1 9 7a8.8 8.8 0 0 1-2.2 3.4M6.2 6.2C3.9 7.7 3 10.3 3 12c0 1.9 3.8 7 9 7 1.2 0 2.3-.3 3.3-.8" />
                      </>
                    ) : (
                      <>
                        <path d="M3 12s3.2-7 9-7 9 7 9 7-3.2 7-9 7-9-7-9-7Z" />
                        <circle cx="12" cy="12" r="2.5" />
                      </>
                    )}
                  </svg>
                </button>
              </div>
            </div>

            <div className="admin-signin-options">
              <label className="admin-remember-option">
                <input type="checkbox" name="rememberMe" checked={rememberMe} onChange={(event) => setRememberMe(event.currentTarget.checked)} disabled={busy} />
                <span>Remember me</span>
              </label>
              <button className="admin-text-button" type="button" onClick={() => { setResetOpen(true); void requestResetCode(); }}>Forgot password?</button>
            </div>

            {error && <p className="admin-error-banner" role="alert">{error}</p>}
            {resetMessage && <p className="admin-reset-message" role="status">{resetMessage}</p>}

            <button className="admin-signin-btn" type="submit" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
          </>
          )}
        </div>
      </section>
    </main>
  );
}
