# Sanktuary Console (prototype)

A Y2K 3D menu OS: chrome icons on an upright wheel, icy blue or Mercury night theme,
synthesized UI sounds and a generative radio. Inspired by early-2000s console menus and Y2K futurism.

- Dev: `npx vite console --config console/vite.config.ts`
- Build: `npx vite build --config console/vite.config.ts` (output in `console/dist`)
- URL flags: `?skip` jumps past the boot, `?theme=ice|mercury`.
- Controls: up/down spins the wheel, right steps into a section's items, Enter opens, left/Esc backs out.
  Phone: swipe up/down to spin, tap to open. Gamepads work too.
- Every item opens the live Sanktuary OS for now.
