// Content for the HQ. Everything here is a stand-in until the live feeds are wired
// (see docs/PLAN.md, "Live data"). Keep Ledger and money out of the HQ for now.

export const SIGNAL = '#4b9560';
export const PHOSPHOR = '#7df59b';

export type Station = { name: string; code: string; lat: number; lon: number; tz: string };

export const STATIONS: Station[] = [
  { name: 'Twin Cities', code: 'MSP', lat: 44.98, lon: -93.27, tz: 'America/Chicago' },
  { name: 'Seattle', code: 'SEA', lat: 47.61, lon: -122.33, tz: 'America/Los_Angeles' },
  { name: 'Philadelphia', code: 'PHL', lat: 39.95, lon: -75.17, tz: 'America/New_York' },
  { name: 'Houston', code: 'HOU', lat: 29.76, lon: -95.37, tz: 'America/Chicago' },
  { name: 'Atlanta', code: 'ATL', lat: 33.75, lon: -84.39, tz: 'America/New_York' },
  { name: 'London', code: 'LDN', lat: 51.51, lon: -0.13, tz: 'Europe/London' },
  { name: 'Riyadh', code: 'RUH', lat: 24.71, lon: 46.68, tz: 'Asia/Riyadh' },
];

// The efforts wall: what the agency is working on. Short, plain, no money.
export type Effort = { code: string; title: string; body: string; station: string };
export const EFFORTS: Effort[] = [
  { code: 'OP-01', title: 'KEEP GOING', body: 'Campaign test case. Versions, promo clips and a reel in the works.', station: 'MSP' },
  { code: 'OP-02', title: 'CITIES VOL. 2', body: 'The next issue of the Twin Cities arts magazine. Profiles, essays, field notes.', station: 'MSP' },
  { code: 'OP-03', title: 'OPEN VERSES', body: 'Beats waiting on a verse. Claim one in the Music tab.', station: 'ALL' },
  { code: 'OP-04', title: 'RENAISSANCE RADIO', body: 'Stations of music from the people in the cities. Put the headphones on.', station: 'ALL' },
  { code: 'OP-05', title: 'MOST WANTED', body: 'Team asks: claim one, hand it in, build a track record.', station: 'ALL' },
  { code: 'OP-06', title: 'STATION NETWORK', body: 'Seattle, Philly, Houston, Atlanta, London, Riyadh. Contacts in every city.', station: 'ALL' },
  { code: 'OP-07', title: 'TAG ARCHIVE', body: 'Scanning tags and pieces from around the city into this building.', station: 'MSP' },
  { code: 'OP-08', title: 'SHOP / MERAKAIYA', body: 'Apparel and goods moving through the network from the dock.', station: 'ALL' },
];

// Wheat-pasted posters. Dates stay TBA until the event feed is wired.
export type Poster = { head: string; sub: string; when: string; where: string; style: number };
export const POSTERS: Poster[] = [
  { head: 'LISTENING\nPARTY', sub: 'KEEP GOING', when: 'DATE TBA', where: 'HQ', style: 0 },
  { head: 'OPEN\nVERSES', sub: 'BRING A PEN', when: 'EVERY WEEK', where: 'THE STUDIO', style: 1 },
  { head: 'CITIES', sub: 'VOL. 2 LAUNCH', when: 'DATE TBA', where: 'TWIN CITIES', style: 2 },
  { head: 'FIELD\nOP', sub: 'SHOOT DAY', when: 'DATE TBA', where: 'SITE TBA', style: 3 },
  { head: 'RADIO\nNIGHT', sub: 'RENAISSANCE', when: 'DATE TBA', where: 'ON AIR', style: 1 },
  { head: 'SANK\nTUARY', sub: 'NO SIGN-UP. JUST SHOW UP.', when: 'SOON', where: 'ALL STATIONS', style: 0 },
];

// Renaissance Radio. With no live feed, the studio plays a beat it makes itself.
export type Track = { title: string; by: string; station: string; audio: string | null };
export const FALLBACK_TRACKS: Track[] = [
  { title: 'HQ Loop 01', by: 'Sanktuary', station: 'Warehouse', audio: null },
  { title: 'HQ Loop 02', by: 'Sanktuary', station: 'Late Night', audio: null },
];

// Set VITE_SANKTUARY_API (e.g. https://sanktuary.studio) to pull the public Library radio and events.
// The OS server must send CORS headers for /api/public/* for this to work from another origin.
const API = (import.meta.env.VITE_SANKTUARY_API as string | undefined)?.replace(/\/$/, '') || '';

export async function loadTracks(): Promise<Track[]> {
  if (!API) return FALLBACK_TRACKS;
  try {
    const r = await fetch(`${API}/api/public/library`);
    const d = (await r.json()) as { items: { kind: string; title: string; by?: string; station?: string; audio?: string }[] };
    const t = d.items
      .filter((i) => i.kind === 'Classic' && i.audio)
      .map((i) => ({ title: i.title, by: i.by || '', station: i.station || 'Radio', audio: API + i.audio }));
    return t.length ? t : FALLBACK_TRACKS;
  } catch {
    return FALLBACK_TRACKS;
  }
}

export const OS_URL = (import.meta.env.VITE_OS_URL as string | undefined) || 'https://sanktuary.studio';

// Graffiti tags. Placeholders drawn in code until real scans come in (see docs/PLAN.md, "Tag scans").
export type Tag = { text: string; by: string; hood: string; color: string; scanned: boolean };
export const TAGS: Tag[] = [
  { text: 'SANK', by: 'Sanktuary', hood: 'HQ', color: '#e8e2d0', scanned: false },
  { text: 'MRND', by: 'MRND', hood: 'Twin Cities', color: '#d94a3a', scanned: false },
  { text: '612', by: 'Open slot', hood: 'Minneapolis', color: '#f2c14e', scanned: false },
  { text: 'MHOTC', by: 'MHOTC', hood: 'Twin Cities', color: '#e8e2d0', scanned: false },
  { text: 'CITIES', by: 'CITIES', hood: 'Twin Cities', color: PHOSPHOR, scanned: false },
  { text: '651', by: 'Open slot', hood: 'St. Paul', color: '#5aa8e0', scanned: false },
  { text: 'KEEP\nGOING', by: 'Open slot', hood: 'Twin Cities', color: '#f2f2f2', scanned: false },
  { text: 'WATER\nNOT FIRE', by: 'CITIES', hood: 'Twin Cities', color: '#5aa8e0', scanned: false },
];
