import { clearSongs } from './player';
import { $, Q } from './dom';
import { origin } from './feeds';

type Clerk = {
  load(options: object): Promise<void>;
  user: { id: string; fullName: string | null; imageUrl: string } | null;
  addListener(fn: () => void): void;
  client: { signIn: SignIn };
  setActive(options: { session: string | null }): Promise<void>;
  signOut(options?: object): Promise<void>;
};
// Clerk runs only as the engine: its UI package is never loaded, so no Clerk widget or badge can show.
type Factor = { strategy: string; safeIdentifier?: string };
type SignIn = {
  status: string | null;
  createdSessionId: string | null;
  supportedSecondFactors: Factor[] | null;
  create(params: { identifier: string; password: string; strategy: 'password' }): Promise<SignIn>;
  prepareSecondFactor(params: { strategy: string }): Promise<SignIn>;
  attemptSecondFactor(params: { strategy: string; code: string }): Promise<SignIn>;
};
const sdk = window as unknown as { Clerk: Clerk };
const button = $('account'),
  dialog = $<HTMLDialogElement>('identity');
const status = $('identity-status'),
  form = $<HTMLFormElement>('signin'),
  action = $<HTMLButtonElement>('identity-action');
const home = location.origin + location.pathname + '?skip';
const key =
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY ||
  (location.origin === origin ? 'pk_live_Y2xlcmsuc2Fua3R1YXJ5LnN0dWRpbyQ' : '');
let clerk: Clerk | undefined,
  mounted = false,
  leaving = false;
let failed = false;
export let member = '', admin = false;
let lastId: string | null = null,
  checking = Promise.resolve();

function script(src: string, publishableKey?: string) {
  return new Promise<void>((resolve, reject) => {
    const tag = document.createElement('script');
    tag.crossOrigin = 'anonymous';
    if (publishableKey) tag.dataset.clerkPublishableKey = publishableKey;
    tag.src = src;
    tag.onload = () => resolve();
    tag.onerror = reject;
    document.head.append(tag);
  });
}
const nameIn = $<HTMLInputElement>('si-name'),
  passIn = $<HTMLInputElement>('si-pass'),
  codeIn = $<HTMLInputElement>('si-code'),
  codeRow = $('si-code-row'),
  note = $('si-note'),
  go = $<HTMLButtonElement>('si-go');
let pending: { attempt: SignIn; strategy: string } | null = null;
function unmount() {
  form.hidden = true;
  mounted = false;
}
// Clerk's errors come as { errors: [{ longMessage, message, code }] }
function why(e: unknown) {
  const first = (e as { errors?: { longMessage?: string; message?: string; code?: string }[] })?.errors?.[0];
  if (first?.code === 'form_password_incorrect' || first?.code === 'form_identifier_not_found')
    return 'That nickname and access code don’t match.';
  return first?.longMessage || first?.message || 'Sign-in didn’t go through. Try again.';
}
async function finish(attempt: SignIn) {
  if (attempt.status !== 'complete' || !attempt.createdSessionId)
    throw { errors: [{ message: 'Sign-in needs another step (' + attempt.status + '). Ask an admin.' }] };
  await clerk!.setActive({ session: attempt.createdSessionId });
}
form.onsubmit = async (e) => {
  e.preventDefault();
  if (!clerk || go.disabled) return;
  go.disabled = true;
  note.textContent = '';
  try {
    if (pending) {
      const done = await pending.attempt.attemptSecondFactor({ strategy: pending.strategy, code: codeIn.value.trim() });
      pending = null;
      await finish(done);
    } else {
      const attempt = await clerk.client.signIn.create({
        strategy: 'password',
        identifier: nameIn.value.trim(),
        password: passIn.value,
      });
      if (attempt.status === 'needs_second_factor' || attempt.status === 'needs_client_trust') {
        // A new device: Clerk asks for a code by email or text.
        const f = (attempt.supportedSecondFactors || []).find((x) => /^(email|phone)_code$|^totp$/.test(x.strategy));
        if (!f) throw { errors: [{ message: 'This account has no email to confirm a new device. Ask an admin.' }] };
        if (f.strategy !== 'totp') await attempt.prepareSecondFactor({ strategy: f.strategy });
        pending = { attempt, strategy: f.strategy };
        codeRow.hidden = false;
        codeIn.required = true;
        go.textContent = 'Confirm';
        note.textContent =
          f.strategy === 'totp'
            ? 'Enter the code from your authenticator app.'
            : 'New device: we sent a code to ' + (f.safeIdentifier || 'your email') + '.';
        codeIn.focus();
      } else await finish(attempt);
    }
  } catch (err) {
    note.textContent = why(err);
  }
  go.disabled = false;
};
function message(text: string, label = '', run?: () => void) {
  unmount();
  status.textContent = text;
  action.hidden = !label;
  action.textContent = label;
  action.onclick = run ?? null;
}
async function signOut() {
  if (leaving) return;
  leaving = true;
  message('Signing out…');
  try {
    // /api/me can renew the server cookie. Finish that request before clearing it.
    await checking;
    const res = await fetch('/api/logout', { method: 'POST', signal: AbortSignal.timeout(10000) });
    if (
      !res.ok ||
      !res.headers.get('content-type')?.includes('application/json') ||
      !(await res.json()).ok
    )
      throw Error();
    await clerk!.signOut();
    leaving = false;
    sync();
  } catch {
    leaving = false;
    message('Sign-out didn’t finish. Try again.', 'Retry', signOut);
  }
}
function sync() {
  if (leaving || !clerk) return;
  const user = clerk.user;
  if (lastId === (user?.id ?? '')) return;
  failed = false;
  clearSongs();
  member = '';
  admin = false;
  dispatchEvent(new Event('membership'));
  $<HTMLDialogElement>('songs').close();
  lastId = user?.id ?? '';
  button.textContent = 'Sign in';
  if (!user) {
    message('');
    if (dialog.open) showForm();
    return;
  }
  message('Checking your account…');
  checking = (async () => {
    try {
      const res = await fetch('/api/me', { cache: 'no-store', signal: AbortSignal.timeout(10000) });
      if (!res.ok) throw Error();
      const { username, admin:isAdmin } = await res.json();
      if (!username || typeof username !== 'string') throw Error();
      if (leaving || lastId !== user.id) return;
      const img = new Image(),
        label = document.createElement('span');
      img.alt = '';
      img.src = user.imageUrl;
      img.onerror = () => img.remove();
      label.textContent = user.fullName || username;
      member = username;
      admin = isAdmin===true;
      dispatchEvent(new Event('membership'));
      button.replaceChildren(img, label);
      message('Signed in as ' + label.textContent, 'Sign out', signOut);
    } catch {
      if (leaving || lastId !== user.id) return;
      failed = true;
      button.textContent = 'Account';
      message('Couldn’t verify your account with the studio. Reopen to retry.', 'Sign out', signOut);
    }
  })();
}
function showForm() {
  if (!clerk || clerk.user || mounted || leaving) return;
  mounted = true;
  status.textContent = '';
  form.hidden = false;
  pending = null;
  codeRow.hidden = true;
  codeIn.required = false;
  codeIn.value = '';
  go.textContent = 'Sign in';
  note.textContent = '';
  window.setTimeout(() => nameIn.focus(), 50);
}
button.onclick = () => {
  dialog.showModal();
  if (failed) {
    lastId = null;
    sync();
  }
  showForm();
};
$('identity-close').onclick = () => dialog.close();
dialog.onclose = () => {
  unmount();
  if (location.hash || Q.has('account')) history.replaceState(null, '', home);
};
async function start() {
  if (!key)
    return message('Sign in on sanktuary.studio/console/. This local preview supports public browsing.');
  message('Connecting to Sanktuary…');
  try {
    const cdn = 'https://' + atob(key.split('_')[2]).slice(0, -1) + '/npm/@clerk/';
    await script(cdn + 'clerk-js@6/dist/clerk.browser.js', key);
    await sdk.Clerk.load({ afterSignOutUrl: home });
    clerk = sdk.Clerk;
    clerk.addListener(sync);
    sync();
  } catch {
    message('Sign-in is unavailable. You can still browse.', 'Retry', () => location.reload());
  }
}
void start();
if (Q.has('account') || location.hash.startsWith('#/')) window.setTimeout(() => button.click(), 0);
