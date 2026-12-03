import { AuthError, type AuthService } from '../../auth/AuthService';
import { tr, type Language } from '../../i18n';
import { el } from '../dom';
import { languagePicker } from './languagePicker';

export interface SettingsActions {
  /** The account: `offline` ones, and players who came in with Google, have no password to change. */
  readonly account: Pick<AuthService, 'mode' | 'changePassword' | 'usesGoogle'>;
  /** The player picked another language. */
  readonly onLanguage: (next: Language) => void;
  readonly onSignOut: () => void;
}

/** The settings card from the header: the language, the password and signing out. */
export class SettingsDialog {
  readonly element = el('div', { class: 'settings-backdrop', hidden: true });

  constructor(private readonly actions: SettingsActions) {
    // A click beside the card, or Esc, closes it.
    this.element.addEventListener('click', (event) => {
      if (event.target === this.element) this.close();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !this.element.hidden) this.close();
    });
  }

  open(): void {
    const close = el('button', { class: 'icon-btn settings-close', type: 'button', id: 'settings-close', 'aria-label': tr.settings.close, text: '×' });
    close.addEventListener('click', () => this.close());
    const signOut = el('button', { class: 'btn', type: 'button', id: 'sign-out', text: tr.settings.signOut });
    signOut.addEventListener('click', () => {
      this.close();
      this.actions.onSignOut();
    });
    const card = el('div', { class: 'settings', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'settings-title' }, [
      el('div', { class: 'settings-head' }, [el('h2', { id: 'settings-title', class: 'settings-title', text: tr.settings.title }), close]),
      el('section', { class: 'settings-section' }, [
        languagePicker('settings-language', tr.settings.language, (next) => {
          this.close();
          this.actions.onLanguage(next);
        }),
        el('p', { class: 'settings-hint', text: tr.settings.languageHint }),
      ]),
      el('section', { class: 'settings-section' }, [el('h3', { class: 'settings-heading', text: tr.settings.password }), this.passwordForm()]),
      el('section', { class: 'settings-section' }, [el('h3', { class: 'settings-heading', text: tr.settings.account }), signOut]),
    ]);
    this.element.replaceChildren(card);
    this.element.hidden = false;
    close.focus();
  }

  close(): void {
    this.element.hidden = true;
    this.element.replaceChildren();
  }

  /** Current and new password, checked by the server; offline there is no password at all. */
  private passwordForm(): HTMLElement {
    const { account } = this.actions;
    if (account.mode === 'offline') return el('p', { class: 'settings-hint', id: 'settings-password-offline', text: tr.settings.passwordOffline });
    if (account.usesGoogle()) return el('p', { class: 'settings-hint', id: 'settings-password-google', text: tr.settings.passwordGoogle });
    const field = (id: string, text: string, autocomplete: string) => {
      const input = el('input', { class: 'input settings-input', type: 'password', id, autocomplete });
      return { input, label: el('label', { class: 'settings-field', for: id }, [el('span', { text }), input]) };
    };
    const current = field('settings-current-password', tr.settings.currentPassword, 'current-password');
    const next = field('settings-new-password', tr.settings.newPassword, 'new-password');
    const message = el('p', { class: 'settings-message', id: 'settings-password-message', role: 'status' });
    const submit = el('button', { class: 'btn', type: 'submit', id: 'settings-change-password', text: tr.settings.changePassword });
    const say = (text: string, ok: boolean) => {
      message.textContent = text;
      message.classList.toggle('is-error', !ok);
    };
    const form = el('form', { class: 'settings-form', novalidate: true }, [current.label, next.label, message, submit]);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!current.input.value) return say(tr.settings.passwordMissing, false);
      if (next.input.value.length < 8) return say(tr.settings.passwordShort, false);
      submit.disabled = true;
      void account
        .changePassword(current.input.value, next.input.value)
        .then(() => {
          current.input.value = next.input.value = '';
          say(tr.settings.passwordChanged, true);
        })
        .catch((error: unknown) => {
          if (error instanceof AuthError) say(error.code === 'NotAuthorizedException' ? tr.settings.wrongPassword : error.message, false);
          else say(tr.auth.unknown, false);
        })
        .finally(() => (submit.disabled = false));
    });
    return form;
  }
}
