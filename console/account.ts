import { $, Q } from './dom';
import { origin } from './feeds';

type Clerk = {
  load(options: object): Promise<void>;
  user: { id: string; fullName: string | null; imageUrl: string } | null;
  addListener(fn: () => void): void;
  mountSignIn(node: HTMLElement, options: object): void;
  unmountSignIn(node: HTMLElement): void;
  signOut(options: object): Promise<void>;
};
const sdk = window as unknown as { Clerk: Clerk; __internal_ClerkUICtor: unknown };
const button = $('account'),
  dialog = $<HTMLDialogElement>('identity');
const status = $('identity-status'),
  form = $('clerk-form'),
  action = $<HTMLButtonElement>('identity-action');
const home = location.origin + location.pathname + '?skip';
const key =
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY ||
  (location.origin === origin ? 'pk_live_Y2xlcmsuc2Fua3R1YXJ5LnN0dWRpbyQ' : '');
let clerk: Clerk | undefined,
  mounted = false,
  leaving = false;
let failed = false;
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
function unmount() {
  if (mounted) clerk?.unmountSignIn(form);
  mounted = false;
}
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
    await clerk!.signOut({ redirectUrl: home });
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
      const { username } = await res.json();
      if (!username || typeof username !== 'string') throw Error();
      if (leaving || lastId !== user.id) return;
      const img = new Image(),
        label = document.createElement('span');
      img.alt = '';
      img.src = user.imageUrl;
      img.onerror = () => img.remove();
      label.textContent = user.fullName || username;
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
  const dark = document.body.classList.contains('mercury');
  clerk.mountSignIn(form, {
    routing: 'hash',
    forceRedirectUrl: home,
    signUpForceRedirectUrl: home,
    appearance: {
      variables: {
        colorPrimary: dark ? '#80ceff' : '#235ada',
        ...(dark
          ? {
              colorBackground: '#0a1737',
              colorForeground: '#f3f7ff',
              colorMutedForeground: '#becded',
              colorInput: '#142957',
              colorInputForeground: '#ffffff',
              colorNeutral: '#ffffff',
              colorPrimaryForeground: '#061436',
            }
          : {}),
        fontFamily: 'Jakarta, sans-serif',
        borderRadius: '16px',
      },
      elements: {
        rootBox: { width: '100%' },
        cardBox: { width: '100%', boxShadow: 'none' },
        formFieldInput: { fontSize: '16px' },
      },
    },
  });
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
    await Promise.all([
      script(cdn + 'ui@1/dist/ui.browser.js'),
      script(cdn + 'clerk-js@6/dist/clerk.browser.js', key),
    ]);
    await sdk.Clerk.load({
      ui: { ClerkUI: sdk.__internal_ClerkUICtor },
      signInUrl: home + '&account',
      afterSignOutUrl: home,
    });
    clerk = sdk.Clerk;
    clerk.addListener(sync);
    sync();
  } catch {
    message('Sign-in is unavailable. You can still browse.', 'Retry', () => location.reload());
  }
}
void start();
if (Q.has('account') || location.hash.startsWith('#/')) window.setTimeout(() => button.click(), 0);
