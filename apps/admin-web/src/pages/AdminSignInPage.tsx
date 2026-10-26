import { useEffect, useState, type FormEvent } from 'react';
import './AdminSignIn.css';

const medigoLogo = new URL('../medigo-logo.png', import.meta.url).href;

interface AdminSignInPageProps {
  onLogin: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  onSendReset: (email: string) => Promise<void>;
  onVerifyReset: (email: string, otp: string) => Promise<string>;
  onResetPassword: (email: string, verificationToken: string, password: string) => Promise<void>;
  busy: boolean;
  error: string;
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
  const [resetStage, setResetStage] = useState<'request' | 'verify' | 'password'>('request');
  const [resetEmail, setResetEmail] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [verificationToken, setVerificationToken] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [resetBusy, setResetBusy] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetMessage, setResetMessage] = useState('');

  useEffect(() => {
    document.documentElement.classList.add('admin-login-html');
    return () => document.documentElement.classList.remove('admin-login-html');
  }, []);

  async function requestResetCode() {
    setResetError('');
    setResetMessage('');
    setResetBusy(true);
    try {
      await onSendReset(resetEmail);
      setResetStage('verify');
      setResetMessage('If an active admin account matches and email delivery is available, a verification code will be sent.');
    } catch (cause) {
      setResetError(cause instanceof Error ? cause.message : 'Could not send the verification code');
    } finally {
      setResetBusy(false);
    }
  }

  async function sendResetCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await requestResetCode();
  }

  async function verifyResetCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResetError('');
    setResetBusy(true);
    try {
      setVerificationToken(await onVerifyReset(resetEmail, resetOtp));
      setResetStage('password');
    } catch (cause) {
      setResetError(cause instanceof Error ? cause.message : 'Could not verify the code');
    } finally {
      setResetBusy(false);
    }
  }

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResetError('');
    setResetBusy(true);
    try {
      await onResetPassword(resetEmail, verificationToken, resetPassword);
      setResetOpen(false);
      setResetStage('request');
      setResetOtp('');
      setVerificationToken('');
      setResetPassword('');
      setResetMessage('Password updated. Sign in with your new password.');
    } catch (cause) {
      setResetError(cause instanceof Error ? cause.message : 'Could not update the password');
    } finally {
      setResetBusy(false);
    }
  }

  function closeReset() {
    setResetOpen(false);
    setResetStage('request');
    setResetError('');
    setResetMessage('');
    setResetOtp('');
    setVerificationToken('');
    setResetPassword('');
  }

  return (
    <main className="admin-auth-page">
      <section className="admin-branding-panel" aria-label="About MediGo">
        <div className="admin-brand-header" aria-label="MediGo">
          <div className="admin-brand-icon-wrap">
            <img src={medigoLogo} alt="" className="admin-brand-mascot" />
          </div>
          <div className="admin-brand-text">
            <span className="admin-brand-title">MediGo</span>
            <span className="admin-brand-subtitle">CARE, DELIVERED</span>
          </div>
        </div>

        <div className="admin-branding-content">
          <p className="admin-hero-eyebrow">CARE, CONNECTED</p>
          <h1 className="admin-hero-heading">
            Healthcare made
            <br />
            simpler for
            <br />
            everyone.
          </h1>
          <p className="admin-hero-description">
            From trusted pharmacies to your doorstep, MediGo brings every
            step of care together.
          </p>
        </div>

        <div className="admin-branding-bottom">
          <svg className="admin-login-illustration" viewBox="0 0 520 340" fill="none" role="img" aria-label="First aid kit surrounded by healthcare symbols">
            <path d="M20 285c78-40 145-45 216-25 73 20 136 10 264-15v95H20v-55Z" fill="#D6EDE0"/>
            <path d="M105 180v-36c0-15 12-27 27-27h104c15 0 27 12 27 27v36" stroke="#B1D4C1" strokeWidth="10"/>
            <rect x="91" y="163" width="190" height="128" rx="20" fill="white"/>
            <path d="M91 189h190" stroke="#E4F1E9" strokeWidth="9"/>
            <rect x="125" y="207" width="122" height="64" rx="12" fill="#E4F3E9"/>
            <path d="M186 220v38m-19-19h38" stroke="#287C62" strokeWidth="12" strokeLinecap="round"/>
            <circle cx="365" cy="96" r="48" fill="#D8EDE1"/>
            <circle cx="365" cy="96" r="25" fill="#B9DCC9"/>
            <path d="m53 143 8 17 19 3-14 13 4 19-17-9-17 9 4-19-14-13 19-3 8-17Z" fill="#F3C75A"/>
            <rect x="301" y="213" width="81" height="62" rx="13" fill="#F5D778"/>
            <path d="m318 242 18 17 33-36" stroke="white" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M39 291h81m184 0h77" stroke="#A7CDB7" strokeWidth="3" strokeLinecap="round"/>
            <path d="M54 217c18-29 44-38 70-26v63H54c-15-10-24-23 0-37Zm318 42c14-29 39-42 69-34l12 48h-70c-13-5-20-6-11-14Z" fill="#82B99B"/>
            <path d="M69 209c17 13 27 29 30 49m286-4c11-17 25-28 43-31" stroke="#D8EDE1" strokeWidth="5" strokeLinecap="round"/>
            <path d="m301 111 22 39" stroke="#F2C44F" strokeWidth="13" strokeLinecap="round"/>
            <path d="m295 115 20 35" stroke="#FFE7A1" strokeWidth="5" strokeLinecap="round"/>
            <circle cx="414" cy="166" r="7" fill="#F3C75A"/>
            <circle cx="77" cy="185" r="5" fill="#F3C75A"/>
            <path d="M270 290c17-16 38-17 56-2" stroke="#5CA17F" strokeWidth="4" strokeLinecap="round"/>
          </svg>
          <p className="admin-login-tagline">Thoughtful care. Right to your door.</p>
        </div>
      </section>

      <section className="admin-form-panel" aria-label="Sign in">
        <div className="admin-login-card">
          <p className="admin-card-brand-sub">MEDIGO PORTAL</p>
          <h2 className="admin-card-heading">Welcome back</h2>
          <p className="admin-card-subtitle">{resetOpen ? 'Recover access to your admin account.' : 'Sign in to continue to your account.'}</p>

          {resetOpen ? (
            <form
              className="admin-signin-form"
              onSubmit={(event) => void (resetStage === 'request'
                ? sendResetCode(event)
                : resetStage === 'verify'
                  ? verifyResetCode(event)
                  : updatePassword(event))}
            >
              <label className="admin-signin-field" htmlFor="reset-email">
                <span>Admin email address</span>
                <input id="reset-email" type="email" autoComplete="username" required value={resetEmail} onChange={(event) => setResetEmail(event.currentTarget.value)} disabled={resetBusy || resetStage !== 'request'} />
              </label>
              {resetStage === 'verify' && (
                <label className="admin-signin-field" htmlFor="reset-otp">
                  <span>6-digit email code</span>
                  <input id="reset-otp" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={resetOtp} onChange={(event) => setResetOtp(event.currentTarget.value)} disabled={resetBusy} />
                </label>
              )}
              {resetStage === 'password' && (
                <label className="admin-signin-field" htmlFor="reset-password">
                  <span>New password</span>
                  <input id="reset-password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required value={resetPassword} onChange={(event) => setResetPassword(event.currentTarget.value)} disabled={resetBusy} />
                </label>
              )}
              {resetMessage && <p className="admin-reset-message" role="status">{resetMessage}</p>}
              {resetError && <p className="admin-error-banner" role="alert">{resetError}</p>}
              <button className="admin-signin-btn" type="submit" disabled={resetBusy}>
                {resetBusy ? 'Please wait…' : resetStage === 'request' ? 'SEND VERIFICATION CODE' : resetStage === 'verify' ? 'VERIFY CODE' : 'UPDATE PASSWORD'}
              </button>
              {resetStage === 'verify' && <button className="admin-text-button" type="button" disabled={resetBusy} onClick={() => void requestResetCode()}>Resend code</button>}
              <button className="admin-text-button" type="button" onClick={closeReset}>Back to sign in</button>
            </form>
          ) : (
          <>
          <form className="admin-signin-form" onSubmit={(event) => void onLogin(event)}>
            <div className="admin-signin-field-group">
              <label htmlFor="admin-email">Email address</label>
              <div className="admin-signin-input-wrap">
                <input
                  id="admin-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  required
                  placeholder="Email address"
                  disabled={busy}
                />
              </div>
            </div>
            <div className="admin-signin-field-group">
              <label htmlFor="admin-password">Password</label>
              <div className="admin-signin-input-wrap admin-password-field">
                <input
                  id="admin-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  placeholder="Password"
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
              <button className="admin-text-button" type="button" onClick={() => { setResetOpen(true); setResetMessage(''); setResetError(''); }}>Forgot password?</button>
            </div>

            {error && <p className="admin-error-banner" role="alert">{error}</p>}
            {resetMessage && <p className="admin-reset-message" role="status">{resetMessage}</p>}

            <button className="admin-signin-btn" type="submit" disabled={busy}>
              {busy ? 'Signing in…' : 'SIGN IN'}
            </button>
          </form>
          </>
          )}
          <p className="admin-signin-disclaimer">Synthetic demo data · Not for real prescription processing</p>
        </div>
      </section>
    </main>
  );
}
