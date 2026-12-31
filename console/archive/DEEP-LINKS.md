# Console destinations

Checked against the read-only Sanktuary OS source at b663909, particularly server/index.mjs, welcome.html, blog.html, store.html and release.html. Public routes are relative to https://sanktuary.studio.

| Area | Destination |
| --- | --- |
| CITIES | /cities, /cities/essays, /cities/field-notes, /cities/moodboard, /write |
| MRND | /welcome/mrnd and #p-username roster cards. Verified HTTPS booking or book links become Book [Artist] buttons. |
| Library | /cities/library and /release/{slug}. Album stores and track links come from the OS. |
| Shop | /shop, /shop?c=vault, /welcome#join. The signup is general. |
| HQ | / launches the member desktop. The OS controls authentication. |

## Proposed OS handoff

Support /?open=files, studio, producer, darkroom, video, comms or label-office. Resolve a fixed allowlist after Clerk sign-in, check permissions in the OS and return to the desktop for unknown or unavailable tools. Preserve the requested destination during sign-in. No launch parameters are sent until the OS supports them.

## Public data

GET /api/public/directory supplies posts, people and release slugs. GET /api/public/release/{slug} supplies stores and public tracks with links. GET /api/public/library supplies Classic entries with audio paths under /api/public/library/. The browser requests media only on playback. Cross-origin reads lacked CORS headers during review. Static exports can use the metadata snapshot described in the README.

The directory returned no public releases or artist booking links during review. No playable Classic entries were listed. Until published, booking falls back to profiles, streaming links point visitors to MRND and radio uses the synthesized preview. Dedicated grant and 35mm URLs, the three visual URLs, artwork and a drop-specific list remain unconfirmed.
