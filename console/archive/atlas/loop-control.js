let active;
export function stopLoop() {
  active?.dispose();
  active = undefined;
}
export function loopControl(host, card, theme, device, notify) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'loop-control';
  function label(text, playing) {
    button.textContent = text;
    button.setAttribute('aria-pressed', String(playing));
    button.setAttribute('aria-label', text + ' · ' + card.title);
  }
  label('▶ Play loop', false);
  button.onclick = () => {
    if (active?.button === button) {
      stopLoop();
      return;
    }
    stopLoop();
    const iframe = document.createElement('iframe');
    iframe.className = 'loop-frame';
    iframe.title = card.title + ' preview';
    iframe.tabIndex = -1;
    iframe.setAttribute('aria-hidden', 'true');
    const [w, h] = device === 'phone' ? [390, 844] : [960, 540];
    iframe.width = w;
    iframe.height = h;
    iframe.src = './atlas-loop.html?' + new URLSearchParams({ shot: card.shot, theme });
    const resize = new ResizeObserver(() => {
      iframe.style.transform = 'scale(' + host.clientWidth / w + ')';
    });
    const visibility = new IntersectionObserver((entries) => {
      if (active?.button === button && !entries.at(-1).isIntersecting) stopLoop();
    });
    function ready(e) {
      if (
        e.source !== iframe.contentWindow ||
        e.origin !== location.origin ||
        e.data !== 'atlas-loop-ready'
      )
        return;
      clearTimeout(timeout);
      iframe.classList.add('ready');
      label('■ Stop loop', true);
    }
    const timeout = setTimeout(() => {
      if (active?.button === button) {
        stopLoop();
        notify('Live preview unavailable. Showing the still image.');
      }
    }, 30000);
    active = {
      button,
      dispose() {
        clearTimeout(timeout);
        window.removeEventListener('message', ready);
        resize.disconnect();
        visibility.disconnect();
        iframe.remove();
        label('▶ Play loop', false);
      },
    };
    window.addEventListener('message', ready);
    label('Loading…', true);
    host.append(iframe);
    resize.observe(host);
    visibility.observe(host);
  };
  return button;
}
export function isPlaying(button) {
  return active?.button === button;
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopLoop();
});
