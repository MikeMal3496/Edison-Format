// Recorded audio files (public/audio/): fetched once, decoded with Web Audio and kept as AudioBuffers.
// An AudioBuffer is not tied to the context that decoded it, so the same buffers play in the live
// context and in offline (test) contexts.
import { audioContext } from './core';

/** Every sound-effect sample in public/audio/sfx/ (each exists as .m4a and .ogg). */
export const SFX_SAMPLES = [
  'card-slide-1', 'card-slide-2', 'card-slide-3', 'card-slide-4', 'card-slide-5',
  'card-place-1', 'card-place-2', 'card-place-3', 'card-place-4',
  'card-flip-1', 'card-flip-2', 'card-shuffle',
  'coin-flick', 'coin-land-1', 'coin-land-2',
  'punch-1', 'punch-2', 'punch-3', 'thud-1', 'thud-2', 'clang-1', 'clang-2',
  'shatter-1', 'shatter-2', 'shatter-3', 'shards',
  'boom', 'crunch-1', 'crunch-2', 'energy-1', 'energy-2', 'barrier', 'swoosh',
  'woosh-1', 'woosh-2', 'woosh-3', 'woosh-4', 'shing-1', 'shing-2', 'shing-3',
  'chime-1', 'chime-2', 'sparkle', 'shimmer', 'select-1', 'select-2', 'switch-1', 'switch-2',
  'click-1', 'click-2', 'error', 'tick-1', 'tick-2', 'vibe-turn', 'vibe-win', 'vibe-lose',
] as const;
export type SampleName = (typeof SFX_SAMPLES)[number];

export type MusicSlot = 'menu' | 'duel' | 'pinch';
export const MUSIC_SLOTS: MusicSlot[] = ['menu', 'duel', 'pinch'];

export interface MusicTrack {
  id: string;
  slot: MusicSlot;
  title: string;
  artist: string;
  file: string;
  /** Loop points in seconds of the decoded file: a bar-aligned section that loops seamlessly. */
  loopStart: number;
  loopEnd: number;
  bpm: number;
}

/**
 * The built-in playlists (public/audio/music/*.m4a, credits in credits.ts). Each file is a
 * 24-32 bar section of the original with a seamless loop point; the player plays it twice
 * through (about three minutes) and then crossfades to the next track of the slot.
 */
export const MUSIC_TRACKS: MusicTrack[] = [
{ id: 'xmas-silent-night', slot: 'menu', title: 'Silent Night', artist: 'Lofi Christmas', file: 'music/xmas-silent-night.m4a', loopStart: 0.5, loopEnd: 102.318182, bpm: 66 },
  { id: 'xmas-what-child', slot: 'menu', title: 'What Child Is This (Greensleeves)', artist: 'Lofi Christmas', file: 'music/xmas-what-child.m4a', loopStart: 0.5, loopEnd: 127.558824, bpm: 68 },
  { id: 'xmas-first-noel', slot: 'menu', title: 'The First Noel', artist: 'Lofi Christmas', file: 'music/xmas-first-noel.m4a', loopStart: 0.5, loopEnd: 96.5, bpm: 70 },
  { id: 'xmas-auld-lang-syne', slot: 'menu', title: 'Auld Lang Syne', artist: 'Lofi Christmas', file: 'music/xmas-auld-lang-syne.m4a', loopStart: 0.5, loopEnd: 120.5, bpm: 72 },
  { id: 'xmas-o-come-faithful', slot: 'menu', title: 'O Come, All Ye Faithful', artist: 'Lofi Christmas', file: 'music/xmas-o-come-faithful.m4a', loopStart: 0.5, loopEnd: 151.357143, bpm: 70 },
  { id: 'xmas-hot-cocoa', slot: 'menu', title: 'Hot Cocoa', artist: 'Lofi Christmas', file: 'music/xmas-hot-cocoa.m4a', loopStart: 0.5, loopEnd: 117.256757, bpm: 74 },
  { id: 'xmas-snowed-in', slot: 'menu', title: 'Snowed In', artist: 'Lofi Christmas', file: 'music/xmas-snowed-in.m4a', loopStart: 0.5, loopEnd: 123.928571, bpm: 70 },
  { id: 'xmas-jingle-bells', slot: 'duel', title: 'Jingle Bells', artist: 'Lofi Christmas', file: 'music/xmas-jingle-bells.m4a', loopStart: 0.5, loopEnd: 142.318182, bpm: 88 },
  { id: 'xmas-deck-the-halls', slot: 'duel', title: 'Deck the Halls', artist: 'Lofi Christmas', file: 'music/xmas-deck-the-halls.m4a', loopStart: 0.5, loopEnd: 100.965116, bpm: 86 },
  { id: 'xmas-we-wish-you', slot: 'duel', title: 'We Wish You a Merry Christmas', artist: 'Lofi Christmas', file: 'music/xmas-we-wish-you.m4a', loopStart: 0.5, loopEnd: 103.357143, bpm: 84 },
  { id: 'xmas-joy-to-the-world', slot: 'duel', title: 'Joy to the World', artist: 'Lofi Christmas', file: 'music/xmas-joy-to-the-world.m4a', loopStart: 0.5, loopEnd: 126.214286, bpm: 84 },
  { id: 'xmas-hark-the-herald', slot: 'duel', title: 'Hark! The Herald Angels Sing', artist: 'Lofi Christmas', file: 'music/xmas-hark-the-herald.m4a', loopStart: 0.5, loopEnd: 129.280488, bpm: 82 },
  { id: 'xmas-good-king', slot: 'duel', title: 'Good King Wenceslas', artist: 'Lofi Christmas', file: 'music/xmas-good-king.m4a', loopStart: 0.5, loopEnd: 106.546512, bpm: 86 },
  { id: 'xmas-angels-on-high', slot: 'duel', title: 'Angels We Have Heard on High', artist: 'Lofi Christmas', file: 'music/xmas-angels-on-high.m4a', loopStart: 0.5, loopEnd: 114.785714, bpm: 84 },
  { id: 'xmas-night-sleigh', slot: 'duel', title: 'Night Sleigh', artist: 'Lofi Christmas', file: 'music/xmas-night-sleigh.m4a', loopStart: 0.5, loopEnd: 98.681818, bpm: 88 },
  { id: 'xmas-ribbons', slot: 'duel', title: 'Ribbons', artist: 'Lofi Christmas', file: 'music/xmas-ribbons.m4a', loopStart: 0.5, loopEnd: 96.5, bpm: 90 },
  { id: 'xmas-carol-of-the-bells', slot: 'pinch', title: 'Carol of the Bells', artist: 'Lofi Christmas', file: 'music/xmas-carol-of-the-bells.m4a', loopStart: 0.5, loopEnd: 90.5, bpm: 96 },
  { id: 'xmas-god-rest-ye', slot: 'pinch', title: 'God Rest Ye Merry, Gentlemen', artist: 'Lofi Christmas', file: 'music/xmas-god-rest-ye.m4a', loopStart: 0.5, loopEnd: 97.521277, bpm: 94 },
  { id: 'xmas-we-three-kings', slot: 'pinch', title: 'We Three Kings', artist: 'Lofi Christmas', file: 'music/xmas-we-three-kings.m4a', loopStart: 0.5, loopEnd: 94.413043, bpm: 92 },
  { id: 'xmas-o-come-emmanuel', slot: 'pinch', title: 'O Come, O Come, Emmanuel', artist: 'Lofi Christmas', file: 'music/xmas-o-come-emmanuel.m4a', loopStart: 0.5, loopEnd: 94.413043, bpm: 92 },
];
export const trackById = (id: string) => MUSIC_TRACKS.find((t) => t.id === id);

const base = (): string => {
  try {
    return (import.meta as any).env?.BASE_URL ?? './';
  } catch {
    return './';
  }
};
export const audioUrl = (path: string) => `${base()}audio/${path}`;

let aacOk: boolean | null = null;
/** AAC in MP4 (every iPhone, Chrome, Safari, Edge) with an Ogg Vorbis fallback for the rest. */
function sfxExt(): 'm4a' | 'ogg' {
  if (aacOk === null) {
    try {
      const a = document.createElement('audio');
      aacOk = !!a.canPlayType?.('audio/mp4; codecs="mp4a.40.2"') || !a.canPlayType?.('audio/ogg; codecs="vorbis"');
    } catch {
      aacOk = true;
    }
  }
  return aacOk ? 'm4a' : 'ogg';
}

// ---------------------------------------------------------------- decoding
let decoder: BaseAudioContext | null = null;
/** The live context when it exists, otherwise a tiny offline one (decoding needs no user gesture). */
function decodeContext(): BaseAudioContext | null {
  const live = audioContext();
  if (live) return live;
  if (decoder) return decoder;
  try {
    const OAC = (window as any).OfflineAudioContext || (window as any).webkitOfflineAudioContext;
    decoder = new OAC(2, 1, 48000) as OfflineAudioContext;
    return decoder;
  } catch {
    return null;
  }
}

// Music is decoded at a lower rate: a decoded track is raw float samples, about 35 MB per track at
// 48 kHz, and a duel keeps two or three of them. iPhone Safari kills a tab that holds too much memory
// ("A problem repeatedly occurred"), so tracks are kept at 22.05 kHz (about 16 MB each), which is
// plenty for lo-fi loops. The live context resamples them as they play.
const MUSIC_RATE = 22050;
let musicDecoder: BaseAudioContext | null | undefined;
function musicDecodeContext(): BaseAudioContext | null {
  if (musicDecoder !== undefined) return musicDecoder ?? decodeContext();
  try {
    const OAC = (window as any).OfflineAudioContext || (window as any).webkitOfflineAudioContext;
    musicDecoder = new OAC(2, 1, MUSIC_RATE) as OfflineAudioContext;
  } catch {
    musicDecoder = null;
  }
  return musicDecoder ?? decodeContext();
}

/** decodeAudioData with the callback form too (older Safari has no promise version). */
export function decodeAudio(data: ArrayBuffer, opts: { music?: boolean } = {}): Promise<AudioBuffer> {
  const ac = opts.music ? musicDecodeContext() : decodeContext();
  if (!ac) return Promise.reject(new Error('Web Audio unavailable'));
  return new Promise<AudioBuffer>((resolve, reject) => {
    let settled = false;
    const ok = (b: AudioBuffer) => {
      if (!settled) (settled = true), resolve(b);
    };
    const bad = (e: unknown) => {
      if (!settled) (settled = true), reject(e instanceof Error ? e : new Error('Could not decode audio'));
    };
    try {
      const p = ac.decodeAudioData(data, ok, bad) as Promise<AudioBuffer> | undefined;
      p?.then(ok, bad);
    } catch (e) {
      bad(e);
    }
  });
}

async function fetchDecode(url: string, opts: { music?: boolean } = {}): Promise<AudioBuffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return decodeAudio(await res.arrayBuffer(), opts);
}

// ---------------------------------------------------------------- sound-effect bank
const sfx = new Map<SampleName, AudioBuffer>();
const failed = new Set<string>();
let sfxLoad: Promise<void> | null = null;

/** Start loading every sound-effect sample (once). Resolves when all have loaded or failed. */
export function loadSfxSamples(): Promise<void> {
  if (sfxLoad) return sfxLoad;
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return (sfxLoad = Promise.resolve());
  const ext = sfxExt();
  sfxLoad = Promise.all(
    SFX_SAMPLES.map(async (n) => {
      try {
        sfx.set(n, await fetchDecode(audioUrl(`sfx/${n}.${ext}`)));
      } catch {
        // one more try with the other format before giving up (the synthesized sound is used then)
        try {
          sfx.set(n, await fetchDecode(audioUrl(`sfx/${n}.${ext === 'm4a' ? 'ogg' : 'm4a'}`)));
        } catch {
          failed.add(n);
        }
      }
    }),
  ).then(() => undefined);
  return sfxLoad;
}

export const sample = (n: SampleName): AudioBuffer | undefined => sfx.get(n);

/** For tests and diagnostics. */
export function sampleStatus() {
  return { loaded: sfx.size, failed: [...failed], total: SFX_SAMPLES.length };
}

// ---------------------------------------------------------------- music tracks
const music = new Map<string, Promise<AudioBuffer>>();

/** Fetch and decode a built-in track (kept until `dropMusicTrack`; the service worker caches the file). */
export function loadMusicTrack(id: string): Promise<AudioBuffer> {
  let p = music.get(id);
  if (!p) {
    const t = trackById(id);
    p = t ? fetchDecode(audioUrl(t.file), { music: true }) : Promise.reject(new Error(`No track ${id}`));
    music.set(id, p);
    p.catch(() => music.delete(id));
  }
  return p;
}

/** Forget a decoded track to free memory (about 16 MB each). */
export function dropMusicTrack(id: string) {
  music.delete(id);
}
