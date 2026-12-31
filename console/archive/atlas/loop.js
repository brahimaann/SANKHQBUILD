import markup from '../index.html?raw';

// Reuse the Console DOM and modules in an isolated preview window.

const storage = new Map([
  ['skc-motion', 'false'],
  ['skc-sound', 'false'],
]);
Object.defineProperty(window, 'localStorage', {
  value: {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  },
});
Object.defineProperty(navigator, 'getGamepads', { value: () => [] });
Object.defineProperty(window, 'devicePixelRatio', { value: 1 });
const template = document.createElement('template');
template.innerHTML = markup.split('<body>')[1].split('</body>')[0];
template.content.querySelectorAll('script').forEach((s) => s.remove());
document.body.replaceChildren(template.content);
document.body.inert = true;
await import('./sequence.js');
