import { AuthError, type AuthService, type PlayerSession } from '../../auth/AuthService';
import { brickButton } from '../components/brickButton';
import { fmt, tr, type Language } from '../../i18n';
import { languagePicker } from '../components/languagePicker';
import { el } from '../dom';
import { ResendCooldown, systemClock, type CooldownClock } from './ResendCooldown';
import { SpaceBackdrop } from './SpaceBackdrop';

const EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path d="M3 3l18 18"/></svg>';

/** Google's "G", as its sign-in button guidelines ask for. */
const GOOGLE_G = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';

type Mode = 'signin' | 'register' | 'confirm';

const titleOf = (mode: Mode): string => ({ signin: tr.login.titleSignIn, register: tr.login.titleRegister, confirm: tr.login.titleConfirm })[mode];
const submitOf = (mode: Mode): string => ({ signin: tr.login.submitSignIn, register: tr.login.submitRegister, confirm: tr.login.submitConfirm })[mode];

/**
 * The first screen: sign in or create an account over a moving space scene.
 * Once the player is in, `onSignedIn` starts the game; everything they do
 * from then on is saved to their account.
 */
export class LoginScreen {
  readonly element = el('div', { class: 'login' });
  private readonly backdrop = new SpaceBackdrop();
  private readonly title = el('h2', { class: 'login-title' });
  private readonly email = input('email', 'login-email', tr.login.email, 'email');
  private readonly password = input('password', 'login-password', tr.login.password, 'current-password');
  private readonly pilot = input('text', 'login-pilot', tr.login.pilotName, 'nickname');
  private readonly code = input('text', 'login-code', tr.login.code, 'one-time-code');
  private readonly error = el('p', { class: 'login-error', role: 'alert', hidden: true });
  private readonly note = el('p', { class: 'login-note', hidden: true });
  /** Shown while the player waits for a code: only the newest one works. */
  private readonly hint = el('p', { class: 'login-hint', id: 'login-hint', text: tr.login.latestCodeOnly, hidden: true });
  private readonly submit = brickButton('', 'login-submit');
  private readonly submitLabel = this.submit.querySelector('.brick-label')!;
  private readonly switcher = el('button', { class: 'login-link', type: 'button', id: 'login-switch' });
  private readonly resend = el('button', { class: 'login-link', type: 'button', id: 'login-resend' });
  private readonly cooldown: ResendCooldown;
  private mode: Mode = 'signin';
  /** The password typed at registration, to sign in right after the email is confirmed. */
  private pendingPassword = '';

  constructor(
    private readonly auth: AuthService,
    private readonly onSignedIn: (session: PlayerSession) => void,
    /** The player picked another language: the screen is built again in it. */
    onLanguage: (next: Language) => void,
    clock: CooldownClock = systemClock,
  ) {
    this.cooldown = new ResendCooldown(this.resend, clock);
    this.submit.type = 'submit';
    this.addPasswordToggle();
    this.pilot.input.maxLength = 24;
    this.code.input.inputMode = 'numeric';
    const form = el('form', { class: 'login-form', novalidate: true }, [
      this.title,
      this.pilot.label,
      this.email.label,
      this.password.label,
      this.code.label,
      this.error,
      this.note,
      this.hint,
      this.submit,
      el('div', { class: 'login-links' }, [this.switcher, this.resend]),
    ]);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      void this.send();
    });
    this.switcher.addEventListener('click', () => this.show(this.mode === 'signin' ? 'register' : 'signin'));
    this.resend.addEventListener('click', () => void this.resendCode());

    const card = el('section', { class: 'login-card', 'aria-label': tr.login.cardLabel }, [
      el('h1', { class: 'login-logo', text: 'Space Blocks' }),
      el('p', { class: 'login-tagline', text: tr.login.tagline }),
      form,
      ...(auth.google ? this.googleSignIn() : []),
      auth.mode === 'offline'
        ? el('p', { class: 'login-offline', text: tr.login.offline })
        : null,
      languagePicker('login-language', tr.login.language, onLanguage),
    ]);
    this.element.append(
      this.backdrop.element,
      card,
      el('p', { class: 'login-tribute', text: tr.login.tribute }),
    );
    this.show('signin');
  }

  open(): void {
    this.backdrop.start();
  }

  close(): void {
    this.backdrop.stop();
    this.cooldown.release();
    this.element.remove();
  }

  /** "or", then the button that takes the player to Google's sign-in and back. */
  private googleSignIn(): HTMLElement[] {
    const button = el('button', { class: 'login-google', type: 'button', id: 'login-google' }, [el('span', { class: 'login-google-text', text: tr.login.google })]);
    button.insertAdjacentHTML('afterbegin', GOOGLE_G);
    button.addEventListener('click', () => {
      button.disabled = true;
      this.error.hidden = true;
      this.auth.signInWithGoogle().catch(() => {
        button.disabled = false;
        this.fail(tr.auth.google);
      });
    });
    return [el('p', { class: 'login-or', text: tr.login.or }), button];
  }

  /** A button in the password field that shows or hides what is typed. */
  private addPasswordToggle(): void {
    const field = this.password.input;
    const toggle = el('button', { class: 'login-eye', type: 'button', id: 'login-show-password', 'aria-pressed': 'false', 'aria-label': tr.login.showPassword, title: tr.login.showPassword });
    toggle.innerHTML = EYE;
    toggle.addEventListener('click', () => {
      const show = field.type === 'password';
      field.type = show ? 'text' : 'password';
      toggle.innerHTML = show ? EYE_OFF : EYE;
      toggle.title = toggle.ariaLabel = show ? tr.login.hidePassword : tr.login.showPassword;
      toggle.setAttribute('aria-pressed', String(show));
    });
    const wrap = el('span', { class: 'login-password' }, [field, toggle]);
    this.password.label.append(wrap);
  }

  private show(mode: Mode, note = ''): void {
    this.mode = mode;
    this.title.textContent = titleOf(mode);
    this.submitLabel.textContent = submitOf(mode);
    this.pilot.label.hidden = mode !== 'register';
    this.email.label.hidden = false;
    this.password.label.hidden = mode === 'confirm';
    this.password.input.autocomplete = mode === 'register' ? 'new-password' : 'current-password';
    this.code.label.hidden = mode !== 'confirm';
    this.resend.hidden = mode !== 'confirm';
    this.hint.hidden = mode !== 'confirm';
    this.switcher.textContent = mode === 'signin' ? tr.login.toRegister : tr.login.toSignIn;
    this.error.hidden = true;
    this.note.textContent = note;
    this.note.hidden = !note;
  }

  private async send(): Promise<void> {
    const email = this.email.input.value.trim();
    const password = this.password.input.value;
    // Offline (local development), Sign in checks nothing: it just lets the player in.
    const problem = this.auth.mode === 'offline' && this.mode === 'signin' ? null : this.check(email, password);
    if (problem) return this.fail(problem);
    this.busy(true);
    try {
      if (this.mode === 'register') {
        const { needsCode } = await this.auth.signUp({ email, password, pilotName: this.pilot.input.value.trim() });
        if (needsCode) {
          this.pendingPassword = password;
          this.show('confirm', fmt(tr.login.codeSent, { email }));
          this.cooldown.start();
          return;
        }
        this.onSignedIn(await this.auth.signIn(email, password));
      } else if (this.mode === 'confirm') {
        await this.auth.confirm(email, this.code.input.value);
        if (this.pendingPassword) this.onSignedIn(await this.auth.signIn(email, this.pendingPassword));
        else this.show('signin', tr.login.emailConfirmed);
      } else {
        this.onSignedIn(await this.auth.signIn(email, password));
      }
    } catch (error) {
      if (error instanceof AuthError && error.code === 'UserNotConfirmedException') {
        this.pendingPassword = password;
        this.show('confirm', error.message);
        return;
      }
      this.fail(error instanceof AuthError ? error.message : tr.auth.unknown);
    } finally {
      this.busy(false);
    }
  }

  private check(email: string, password: string): string | null {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return tr.login.invalidEmail;
    if (this.mode === 'register' && this.pilot.input.value.trim().length < 2) return tr.login.pilotNameShort;
    if (this.mode === 'confirm') return this.code.input.value.trim() ? null : tr.login.enterCode;
    return password.length >= 8 ? null : tr.login.passwordShort;
  }

  /**
   * Asks for a new code. The button locks at once, so a double click sends one
   * email, and stays locked for a minute: each new code kills the one before.
   */
  private async resendCode(): Promise<void> {
    this.cooldown.sending();
    try {
      await this.auth.resendCode(this.email.input.value.trim());
      this.show('confirm', tr.login.newCodeSent);
      this.cooldown.start();
    } catch (error) {
      if (error instanceof AuthError && error.code === 'LimitExceededException') {
        this.cooldown.start();
        return this.fail(tr.login.resendLimit);
      }
      this.cooldown.release();
      this.fail(error instanceof AuthError ? error.message : tr.login.newCodeFailed);
    }
  }

  private fail(message: string): void {
    this.error.textContent = message;
    this.error.hidden = false;
  }

  private busy(on: boolean): void {
    this.submit.disabled = on;
    this.element.classList.toggle('is-busy', on);
  }
}

function input(type: string, id: string, text: string, autocomplete: string) {
  const field = el('input', { class: 'login-input', type, id, name: id, autocomplete, required: true });
  const label = el('label', { class: 'login-field', for: id }, [el('span', { text }), field]);
  return { input: field, label };
}
