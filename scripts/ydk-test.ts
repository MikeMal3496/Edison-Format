// .ydk files and ydke:// links (src/cards/ydk.ts): round trips, the formats other simulators write, and the
// legality check the import shows against the March 2010 list.
// Usage: npx tsx scripts/ydk-test.ts
import '../src/cards';
import { PREMADE_DECKS, validateDeck } from '../src/decks';
import { codeForName, looksLikeYdk, parseYdk, parseYdke, toYdk, toYdke } from '../src/cards/ydk';
import { parseDeckText } from '../src/ui/screens/store';

let pass = 0;
let fail = 0;
const check = (ok: boolean, msg: string) => {
  console.log(`  ${ok ? '✓' : '✗'} ${msg}`);
  if (ok) pass++;
  else fail++;
};
const total = (e: [string, number][]) => e.reduce((a, [, n]) => a + n, 0);
const same = (a: [string, number][], b: [string, number][]) => {
  const m = (e: [string, number][]) => JSON.stringify([...e].sort((x, y) => x[0].localeCompare(y[0])));
  return m(a) === m(b);
};

console.log('passcodes');
check(codeForName('Dark Armed Dragon') === 65192027, 'Dark Armed Dragon is 65192027');
check(codeForName('Judgment Dragon') === 57774843, 'Judgment Dragon is 57774843');

console.log('a .ydk as YGOPRODeck writes it');
const ydkText = ['#created by someone', '#main', '65192027', '65192027', '57774843', '#extra', '', '!side', '57774843'].join('\r\n');
check(looksLikeYdk(ydkText), 'recognised as .ydk');
const y = parseYdk(ydkText);
check(same(y.main, [['Dark Armed Dragon', 2], ['Judgment Dragon', 1]]) && same(y.side, [['Judgment Dragon', 1]]) && !y.extra.length, 'main, extra and side read');
check(!parseYdk('#main\n99999999\n').main.length && parseYdk('#main\n99999999\n').unknown[0] === 'passcode 99999999', 'an unknown passcode is reported, not guessed');
check(!looksLikeYdk('#main\n3 Dark Armed Dragon'), 'a plain-text list is not taken for .ydk');

console.log('round trips through every premade deck');
let ydkOk = 0;
let ydkeOk = 0;
let missing = 0;
for (const d of PREMADE_DECKS) {
  const side = d.side ?? [];
  const a = toYdk({ main: d.main, extra: d.extra, side });
  const b = toYdke({ main: d.main, extra: d.extra, side });
  missing += a.missing.length;
  const ra = parseDeckText(a.text);
  const rb = parseDeckText(b.url);
  if (same(ra.main, d.main) && same(ra.extra, d.extra) && same(ra.side, side)) ydkOk++;
  if (same(rb.main, d.main) && same(rb.extra, d.extra) && same(rb.side, side)) ydkeOk++;
}
check(missing === 0, `every card in the ${PREMADE_DECKS.length} premade decks has a passcode`);
check(ydkOk === PREMADE_DECKS.length, `.ydk round trip: ${ydkOk}/${PREMADE_DECKS.length}`);
check(ydkeOk === PREMADE_DECKS.length, `ydke:// round trip: ${ydkeOk}/${PREMADE_DECKS.length}`);

console.log('ydke:// links');
// 2 Dark Armed Dragon in the Main Deck, nothing else: 65192027 = 0x03E2C05B, little-endian 5B C0 E2 03
const link = 'ydke://W8DiA1vA4gM=!!!';
const l = parseYdke(link);
check(same(l.main, [['Dark Armed Dragon', 2]]) && !l.extra.length && !l.side.length, 'a hand-made link decodes');
check(toYdke({ main: [['Dark Armed Dragon', 2]], extra: [] }).url === link, 'and encodes back the same');
check(parseDeckText('ydke://%%%!!!').unknown.length === 1, 'a damaged link is reported, not thrown');

console.log('the legality check the import shows');
const legal = PREMADE_DECKS[0];
check(validateDeck(parseDeckText(toYdk(legal).text)).length === 0, `${legal.name} imported from .ydk is legal`);
const forbidden = parseDeckText(toYdke({ main: [...legal.main, ['Dark Armed Dragon', 2]], extra: legal.extra }).url);
check(validateDeck(forbidden).some((e) => /Dark Armed Dragon/.test(e)), 'three Dark Armed Dragon (Limited in March 2010) is flagged');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
