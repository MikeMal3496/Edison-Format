// .ydk files and ydke:// links: the two deck formats YGOPRODeck, EDOPro, Dueling Nexus and most simulators share.
//  - .ydk: "#main", "#extra" and "!side" headers, then one passcode (the 8-digit number on the card) per line
//    for each copy.
//  - ydke://: "ydke://" + main + "!" + extra + "!" + side + "!", each part base64 of little-endian 32-bit passcodes.
// Passcodes come from the YGOPRODeck map in images.generated.ts (the card's passcode is its picture id). A card
// whose passcode is not there (an alternate artwork's passcode, or a card outside the Edison pool) is reported as
// unknown.
import { findCard } from './index';
import { CARD_IMAGE_IDS } from './images.generated';

export type Entry = [string, number];
export interface YdkDeck {
  main: Entry[];
  extra: Entry[];
  side: Entry[];
  /** Passcodes with no card in the Edison pool, as "passcode 12345678". */
  unknown: string[];
  name?: string;
}

let byCode: Map<number, string> | null = null;
/** Passcode → the card's name as the pool spells it. */
function nameForCode(code: number): string | null {
  if (!byCode) {
    byCode = new Map();
    for (const [lower, id] of Object.entries(CARD_IMAGE_IDS)) {
      const c = findCard(lower);
      if (c && !byCode.has(id)) byCode.set(id, c.name);
    }
  }
  return byCode.get(code) ?? null;
}

/** A card's passcode, or null when the map has none. */
export function codeForName(name: string): number | null {
  return CARD_IMAGE_IDS[name.toLowerCase()] ?? null;
}

function addCodes(list: Entry[], unknown: string[], codes: number[]) {
  for (const code of codes) {
    const name = nameForCode(code);
    if (!name) {
      const u = `passcode ${code}`;
      if (!unknown.includes(u)) unknown.push(u);
      continue;
    }
    const e = list.find(([n]) => n === name);
    if (e) e[1]++;
    else list.push([name, 1]);
  }
}

/** True for text that is a .ydk file: section headers and passcode lines only. */
export function looksLikeYdk(text: string): boolean {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#') && !l.startsWith('!'));
  return lines.length > 0 && lines.every((l) => /^\d{3,9}$/.test(l));
}

export function parseYdk(text: string): YdkDeck {
  const out: YdkDeck = { main: [], extra: [], side: [], unknown: [] };
  let section: 'main' | 'extra' | 'side' = 'main';
  const codes: Record<'main' | 'extra' | 'side', number[]> = { main: [], extra: [], side: [] };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const head = line.toLowerCase();
    if (head.startsWith('#created')) continue;
    if (head === '#main') section = 'main';
    else if (head === '#extra') section = 'extra';
    else if (head === '!side') section = 'side';
    else if (/^\d+$/.test(line)) codes[section].push(Number(line));
  }
  for (const s of ['main', 'extra', 'side'] as const) addCodes(out[s], out.unknown, codes[s]);
  return out;
}

export const isYdke = (text: string) => /^\s*ydke:\/\//i.test(text);

function decodePart(b64: string): number[] {
  if (!b64) return [];
  const bin = atob(b64);
  const out: number[] = [];
  for (let i = 0; i + 3 < bin.length; i += 4) {
    out.push((bin.charCodeAt(i) | (bin.charCodeAt(i + 1) << 8) | (bin.charCodeAt(i + 2) << 16) | (bin.charCodeAt(i + 3) << 24)) >>> 0);
  }
  return out;
}

function encodePart(codes: number[]): string {
  let bin = '';
  for (const c of codes) bin += String.fromCharCode(c & 255, (c >>> 8) & 255, (c >>> 16) & 255, (c >>> 24) & 255);
  return btoa(bin);
}

/** Parse a ydke:// link; throws on a link that is not valid base64. */
export function parseYdke(url: string): YdkDeck {
  const body = url.trim().replace(/^ydke:\/\//i, '');
  const [main = '', extra = '', side = ''] = body.split('!');
  const out: YdkDeck = { main: [], extra: [], side: [], unknown: [] };
  addCodes(out.main, out.unknown, decodePart(main));
  addCodes(out.extra, out.unknown, decodePart(extra));
  addCodes(out.side, out.unknown, decodePart(side));
  return out;
}

/** Each copy's passcode, in deck order; cards with no passcode are listed in `missing`. */
function codesOf(entries: Entry[], missing: string[]): number[] {
  const out: number[] = [];
  for (const [name, n] of entries) {
    const code = codeForName(name);
    if (code === null) {
      if (!missing.includes(name)) missing.push(name);
      continue;
    }
    for (let i = 0; i < n; i++) out.push(code);
  }
  return out;
}

export function toYdk(d: { main: Entry[]; extra: Entry[]; side?: Entry[] }): { text: string; missing: string[] } {
  const missing: string[] = [];
  const lines = ['#created by Edison Format', '#main', ...codesOf(d.main, missing).map(String), '#extra', ...codesOf(d.extra, missing).map(String), '!side', ...codesOf(d.side ?? [], missing).map(String)];
  return { text: lines.join('\n') + '\n', missing };
}

export function toYdke(d: { main: Entry[]; extra: Entry[]; side?: Entry[] }): { url: string; missing: string[] } {
  const missing: string[] = [];
  const url = `ydke://${encodePart(codesOf(d.main, missing))}!${encodePart(codesOf(d.extra, missing))}!${encodePart(codesOf(d.side ?? [], missing))}!`;
  return { url, missing };
}
