// Renders the Lofi Christmas tracks (scripts/lofi-xmas/songs.cjs, engine.cjs) to public/audio/music/xmas-*.m4a and
// prints the loop points for MUSIC_TRACKS in src/ui/audio/samples.ts.
//
// Each song is rendered in Chromium's OfflineAudioContext, written as WAV, encoded to AAC with ffmpeg, then decoded
// again in Chromium: the encoder's start padding is measured against the WAV (cross-correlation), so the loop points
// are exact for the file the app actually decodes.
//
// Usage (Playwright is found globally, as for the e2e scripts; ffmpeg must be on PATH):
//   node scripts/render-lofi-xmas.cjs [song-id ...]      (default: every song)
const { chromium } = (() => {
  try {
    return require('playwright');
  } catch {
    return require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
  }
})();
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const root = path.resolve(__dirname, '..');
const songs = require('./lofi-xmas/songs.cjs');
const OUT = path.join(root, 'public/audio/music');
const want = process.argv.slice(2);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lofi-xmas-'));

function wav(file, sr, pcm) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(2, 22);
  h.writeUInt32LE(sr, 24);
  h.writeUInt32LE(sr * 4, 28);
  h.writeUInt16LE(4, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(file, Buffer.concat([h, pcm]));
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('about:blank');
  await page.addScriptTag({ content: fs.readFileSync(path.join(__dirname, 'lofi-xmas/songs.cjs'), 'utf8').replace(/if \(typeof module[^\n]*\n/, '') });
  await page.addScriptTag({ content: fs.readFileSync(path.join(__dirname, 'lofi-xmas/engine.cjs'), 'utf8') });
  const rows = [];
  for (const s of songs) {
    if (want.length && !want.includes(s.id)) continue;
    const t0 = Date.now();
    const r = await page.evaluate((id) => globalThis.renderXmas(id), s.id);
    const pcm = Buffer.from(r.b64, 'base64');
    const w = path.join(tmp, `${s.id}.wav`);
    wav(w, r.sr, pcm);
    const m4a = path.join(OUT, `${s.id}.m4a`);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', w, '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', m4a]);
    // where does the decoded file line up with the WAV? (AAC adds padding at the start)
    const lag = await page.evaluate(
      async ({ b64, wavB64 }) => {
        const ac = new OfflineAudioContext(2, 44100, 44100);
        const dec = await ac.decodeAudioData(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer);
        const raw = Uint8Array.from(atob(wavB64), (c) => c.charCodeAt(0));
        const ref = new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2);
        const d = dec.getChannelData(0);
        const N = 44100 * 2;
        const start = 44100 * 3;
        let best = 0;
        let bestV = -Infinity;
        for (let lag = -3000; lag <= 3000; lag++) {
          let v = 0;
          for (let i = start; i < start + N; i += 3) v += d[i + lag] * (ref[2 * i] / 32767);
          if (v > bestV) {
            bestV = v;
            best = lag;
          }
        }
        return { lag: best, len: dec.length, sr: dec.sampleRate };
      },
      { b64: fs.readFileSync(m4a).toString('base64'), wavB64: pcm.toString('base64') },
    );
    const loopStart = +(r.loopStart + lag.lag / lag.sr).toFixed(6);
    const loopEnd = +(loopStart + r.loopLen).toFixed(6);
    const kb = Math.round(fs.statSync(m4a).size / 1024);
    rows.push({ id: s.id, slot: s.slot, title: s.title, loopStart, loopEnd, bpm: s.bpm, bars: r.bars, kb, lag: lag.lag });
    console.log(`${s.id.padEnd(28)} ${String(r.bars).padStart(3)} bars ${r.loopLen.toFixed(1).padStart(6)} s  ${String(kb).padStart(5)} KB  lag ${lag.lag}  (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  }
  await browser.close();
  fs.writeFileSync(path.join(tmp, 'tracks.json'), JSON.stringify(rows, null, 2));
  console.log('\nMUSIC_TRACKS entries:');
  for (const r of rows)
    console.log(`  { id: '${r.id}', slot: '${r.slot}', title: '${r.title.replace(/'/g, "\\'")}', artist: 'Lofi Christmas', file: 'music/${r.id}.m4a', loopStart: ${r.loopStart}, loopEnd: ${r.loopEnd}, bpm: ${r.bpm} },`);
  console.log(`\n(${tmp}/tracks.json)`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
