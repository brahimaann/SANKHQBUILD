## Console Atlas

Run `npm install --no-save --package-lock=false playwright@1.66.1` and `npx playwright install chromium` at the repository root after installing the project dependencies. Then run `npm run atlas` there to refresh the inventory, capture every state and rebuild the two HTML entries. To browse without recapturing, run `npx vite` inside `console/` and visit **/atlas.html**. For a phone on your own trusted LAN, add `--host` and use the network address Vite prints.

- **Components** is the starting view. Each visual part has one reference. Pause moving previews to choose a frame. Save PNG exports the rendered reference, including its background. Save kit downloads a JSON file with the reference embedded, both prompts, source links, notes, theme, related screens and available measurements. The measurements describe the rendered control, while slot dimensions describe the replacement file. View in scene opens the selected screen and its loop. From Screens, use View components to filter back to its parts.
- **Screens** switches between 960 × 540 and 390 × 844 views in Ice and Mercury. Select a shot to enlarge it. Drop a local image or choose **Try image**, then drag and resize it. Remove clears the layer. Image trials disappear on reload.
- **Content** groups the published menu by section. Check placeholder cards before treating links as final. **Functions** includes code references and cue playback. Playback respects Console sound and mute settings.
- **Design** shows default assets alongside overrides. The live 3D views share a single renderer. Reduced motion holds them still. **Planned** collects ranked gaps and design ideas. The two copy buttons include notes for that card.
- Notes stay in this browser at this origin. Both export actions include every card, even with filters active. Exports reference the screenshots by path. They do not embed image data.

### Drop files

Copy one example from `design/drop-examples/` to `design/drop/` with the same filename. Start or restart Vite, or rebuild for production. Keep just one extension per id. Return the file to your own workspace to restore the default. Use the format and dimensions listed on each slot. For another slot, change the basename to its id. The example font is Plus Jakarta Sans under the [OFL](../public/fonts/Plus-Jakarta-LICENSE.txt).

The 2D wheel glyphs sit on chrome discs. Textures cover the named CSS surfaces. The boot slot replaces the stamp during the existing sequence. JSON values patch matching keys in the color, environment, layout and motion groups. Use positive numbers, whole bead counts and six-digit hex colors. Copy changes only the named text fields. URLs remain in `public/content.json`. Sound files replace the named cues. GLB import is outside this pass.

### Checks

From `console/`, after the production build, run `node atlas/test.mjs` and `node atlas/examples.mjs`. The latter creates a fixture in dist and leaves the real drop folder alone. Run `node atlas/capture.mjs --compare` to check the production build against the committed shots in the same Chromium environment. Use an empty drop folder for default reference captures. The script fixes time, camera steps and randomness, disables transition effects and blocks external feeds. `snapshot.mjs` remains the OS metadata exporter. The inventory generator gets section and item data, functions, query flags, cues, slots and tokens from the Console. Update the editorial descriptions and roadmap in `atlas/generate.mjs` when decisions change.

The comparison logs every byte mismatch. It flags a frame if over 0.15% of pixels have any channel change above 24 out of 255, or if the mean maximum channel difference exceeds 0.2. Inspect reported differences, particularly the radio timer, which uses the audio clock.

Select **Play loop** on a screen or its enlarged view to run a silent preview. One preview runs at a time. Stop it with **Stop loop**, scroll it out of view or change filters. The previews reuse the Console renderer and isolate preferences in memory. Radio previews use idle motion without starting a track. Run the production preview checks with node atlas/test-loops.mjs.
