// Lofi Christmas renderer: turns a song from songs.cjs into a seamless loop, rendered with Web Audio in an
// OfflineAudioContext (run in Chromium by scripts/render-lofi-xmas.cjs). Browser-only; defines globalThis.renderXmas.
//
// Arrangement of one loop: a 4-bar intro (keys, crackle, the filter opening up), the tune once (lead), the tune
// again (lead2, sleigh bells, a music-box arpeggio), and the last bar thinning out back into the intro.
// Production: Rhodes-style FM keys, boom-bap drums with swing, a soft sine bass, vinyl crackle and hiss, tape wow
// and flutter, a dark low-pass over the mix, a small room reverb and a gentle compressor.
(function () {
  const SR = 44100;
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = (n) => {
    const m = /^([A-G])(#|b)?(-?\d)$/.exec(n);
    if (!m) throw new Error('bad note ' + n);
    return 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  };
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // seeded random, so a render is reproducible
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const hash = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

  // ---------------------------------------------------------------- parsing
  function parseBars(mel, tr) {
    return mel
      .split('|')
      .map((b) => b.trim())
      .filter(Boolean)
      .map((b) =>
        b.split(',').map((t) => {
          const [n, d] = t.trim().split(/\s+/);
          return { m: n === 'r' ? null : midi(n) + tr, d: +d };
        }),
      );
  }
  const QUAL = {
    '': [0, 4, 7, 14],
    maj7: [0, 4, 11, 14],
    m: [0, 3, 7, 10],
    m7: [0, 3, 10, 14],
    7: [0, 4, 10, 14],
    6: [0, 4, 9, 14],
    sus: [0, 5, 7, 10],
    dim: [0, 3, 6, 9],
  };
  function chord(sym, tr) {
    const m = /^([A-G])(#|b)?(.*)$/.exec(sym);
    if (!m || !(m[3] in QUAL)) throw new Error('bad chord ' + sym);
    const root = (NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + tr + 120) % 12;
    return { root, ivs: QUAL[m[3]] };
  }

  /** The song as 4/4 bars: [{ notes: [{beat, d, m}], chords: [{beat, d, ch}] }]. */
  function bars44(song, sec) {
    const tr = song.transpose || 0;
    const src = parseBars(sec.mel, tr);
    const chs = sec.chords
      .split('|')
      .map((b) => b.trim())
      .filter(Boolean)
      .map((b) => b.split(/\s+/).map((c) => chord(c, tr)));
    const out = [];
    if ((song.meter || 4) === 3) {
      // two 3/4 bars → one 4/4 bar in 12/8 (a 3/4 beat = 2/3 of a 4/4 beat)
      for (let i = 0; i < src.length; i += 2) {
        const bar = { notes: [], chords: [] };
        for (let k = 0; k < 2 && i + k < src.length; k++) {
          let beat = k * 2;
          for (const n of src[i + k]) {
            bar.notes.push({ beat, d: (n.d * 2) / 3, m: n.m });
            beat += (n.d * 2) / 3;
          }
          const cs = chs[i + k];
          cs.forEach((c, j) => bar.chords.push({ beat: k * 2 + (j * 2) / cs.length, d: 2 / cs.length, ch: c }));
        }
        out.push(bar);
      }
    } else {
      src.forEach((b, i) => {
        const bar = { notes: [], chords: [] };
        let beat = 0;
        for (const n of b) {
          bar.notes.push({ beat, d: n.d, m: n.m });
          beat += n.d;
        }
        chs[i].forEach((c, j, cs) => bar.chords.push({ beat: (j * 4) / cs.length, d: 4 / cs.length, ch: c }));
        out.push(bar);
      });
    }
    return out;
  }

  // ---------------------------------------------------------------- the render
  async function renderXmas(id) {
    const tStart = performance.now();
    const song = globalThis.XMAS_SONGS.find((s) => s.id === id);
    const R = rng(hash(id));
    const tri = (song.meter || 4) === 3;
    const spb = 60 / song.bpm;
    const barSec = 4 * spb;
    const swing = tri ? 0 : 0.14; // offbeat eighths late by 14% of a beat
    const hard = song.drums === 'hard';
    const soft = song.drums === 'soft';

    const all = song.sections.flatMap((s) => bars44(song, s));
    const bPart = song.b ? song.sections.filter((s) => song.b.includes(s.name)).flatMap((s) => bars44(song, s)) : all;
    // each pass at least 12 bars: repeat short tunes
    const fill = (bars) => {
      let out = [...bars];
      while (out.length < 12) out = out.concat(bars);
      return out;
    };
    const passA = fill(all);
    const passB = fill(bPart);
    const intro = [0, 1, 2, 3].map((i) => ({ notes: [], chords: all[i % all.length].chords }));
    const plan = [
      ...intro.map((b) => ({ ...b, part: 'intro' })),
      ...passA.map((b) => ({ ...b, part: 'A' })),
      ...passB.map((b, i) => ({ ...b, part: i === passB.length - 1 ? 'outro' : 'B' })),
    ];
    const cycleBars = plan.length;
    const T = cycleBars * barSec;
    const total = 2 * T + 1.5;
    const ac = new OfflineAudioContext(2, Math.ceil(total * SR), SR);

    // ---- buses
    const master = ac.createGain();
    master.gain.value = 0.9;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.5;
    const hs = ac.createBiquadFilter();
    hs.type = 'highshelf';
    hs.frequency.value = 5200;
    hs.gain.value = -4;
    const lowShelf = ac.createBiquadFilter();
    lowShelf.type = 'lowshelf';
    lowShelf.frequency.value = 120;
    lowShelf.gain.value = -3;
    // tape wow and flutter: a short delay line whose time drifts
    const wow = ac.createDelay(0.1);
    wow.delayTime.value = 0.02;
    const wl = ac.createOscillator();
    wl.frequency.value = 0.55;
    const wg = ac.createGain();
    wg.gain.value = 0.0011;
    wl.connect(wg).connect(wow.delayTime);
    const fl = ac.createOscillator();
    fl.frequency.value = 6.3;
    const fg = ac.createGain();
    fg.gain.value = 0.00012;
    fl.connect(fg).connect(wow.delayTime);
    wl.start(0);
    fl.start(0);
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.ratio.value = 3;
    comp.attack.value = 0.012;
    comp.release.value = 0.22;
    comp.knee.value = 8;
    const sat = ac.createWaveShaper();
    const curve = new Float32Array(2048);
    for (let i = 0; i < curve.length; i++) {
      const x = (i / (curve.length - 1)) * 2 - 1;
      curve[i] = Math.tanh(1.6 * x) / Math.tanh(1.6);
    }
    sat.curve = curve;
    const subCut = ac.createBiquadFilter();
    subCut.type = 'highpass';
    subCut.frequency.value = 38;
    master.connect(subCut).connect(lowShelf).connect(lp).connect(hs).connect(wow).connect(comp).connect(sat).connect(ac.destination);

    // room reverb
    const verb = ac.createConvolver();
    {
      const len = Math.floor(SR * 2.4);
      const ir = ac.createBuffer(2, len, SR);
      for (let c = 0; c < 2; c++) {
        const d = ir.getChannelData(c);
        let lpS = 0;
        for (let i = 0; i < len; i++) {
          lpS += 0.35 * ((Math.random() * 2 - 1) - lpS);
          d[i] = lpS * Math.pow(1 - i / len, 2.6);
        }
      }
      verb.buffer = ir;
    }
    const verbIn = ac.createGain();
    verbIn.gain.value = 0.32;
    verbIn.connect(verb).connect(master);

    const bus = (gain, pan, send) => {
      const g = ac.createGain();
      g.gain.value = gain;
      const p = ac.createStereoPanner();
      p.pan.value = pan;
      g.connect(p).connect(master);
      if (send) {
        const s = ac.createGain();
        s.gain.value = send;
        g.connect(s).connect(verbIn);
      }
      return g;
    };
    const drumBus = (() => {
      const f = ac.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = soft ? 5200 : 7000;
      const hpd = ac.createBiquadFilter();
      hpd.type = 'highpass';
      hpd.frequency.value = 48;
      const g = ac.createGain();
      g.gain.value = soft ? 0.42 : hard ? 0.62 : 0.55;
      f.connect(hpd).connect(g).connect(master);
      return f;
    })();
    const keysBus = bus(0.42, 0, 0.35);
    // keys drift gently left and right
    {
      const p = ac.createStereoPanner();
      keysBus.disconnect();
      keysBus.connect(p).connect(master);
      const l = ac.createOscillator();
      l.frequency.value = 0.18;
      const lg = ac.createGain();
      lg.gain.value = 0.22;
      l.connect(lg).connect(p.pan);
      l.start(0);
    }
    const leadBus = bus(1.1, 0.05, 0.4);
    const bassBus = bus(0.26, 0, 0);
    const bellBus = bus(0.16, -0.35, 0.3);
    const arpBus = bus(0.1, 0.4, 0.5);

    // noise for drums and bells
    const noise = ac.createBuffer(1, SR * 2, SR);
    {
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const noiseSrc = (t, dur) => {
      const s = ac.createBufferSource();
      s.buffer = noise;
      s.start(t, R() * 1.5, dur + 0.05);
      return s;
    };
    const env = (g, t, a, peak, dec, endT, sus = 0) => {
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(peak, t + a);
      if (sus > 0) {
        g.gain.setTargetAtTime(peak * sus, t + a, dec / 3);
        g.gain.setTargetAtTime(0, endT, 0.06);
      } else g.gain.setTargetAtTime(0, t + a, dec / 4);
    };

    // ---- instruments
    function epiano(t, m, dur, vel, out) {
      const f = mtof(m) * Math.pow(2, ((R() - 0.5) * 8) / 1200);
      const car = ac.createOscillator();
      car.frequency.value = f;
      const mod = ac.createOscillator();
      mod.frequency.value = f;
      const mg = ac.createGain();
      mg.gain.setValueAtTime(f * 1.6 * vel, t);
      mg.gain.setTargetAtTime(f * 0.18, t, 0.12);
      mod.connect(mg).connect(car.frequency);
      const g = ac.createGain();
      const end = t + dur;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.2 * vel, t + 0.004);
      g.gain.setTargetAtTime(0.09 * vel, t + 0.004, 0.35);
      g.gain.setTargetAtTime(0, end, 0.12);
      const f2 = ac.createBiquadFilter();
      f2.type = 'lowpass';
      f2.frequency.value = 3200;
      car.connect(f2).connect(g).connect(out);
      // the tine: a short bright ping on the attack
      const tine = ac.createOscillator();
      tine.frequency.value = f * 4;
      const tg = ac.createGain();
      env(tg, t, 0.002, 0.025 * vel, 0.12, end);
      tine.connect(tg).connect(out);
      for (const o of [car, mod, tine]) {
        o.start(t);
        o.stop(end + 0.8);
      }
    }
    function bell(t, m, dur, vel, out) {
      const f = mtof(m);
      const end = t + Math.max(dur, 0.2);
      [
        [1, 0.16, 1.4],
        [2, 0.06, 0.6],
        [4.07, 0.03, 0.25],
        [6.8, 0.012, 0.12],
      ].forEach(([r, a, dec]) => {
        const o = ac.createOscillator();
        o.frequency.value = f * r;
        const g = ac.createGain();
        env(g, t, 0.002, a * vel, dec, end);
        o.connect(g).connect(out);
        o.start(t);
        o.stop(t + dec * 3 + 0.2);
      });
    }
    function vibes(t, m, dur, vel, out) {
      const f = mtof(m);
      const g = ac.createGain();
      const trem = ac.createOscillator();
      trem.frequency.value = 5.2;
      const tg = ac.createGain();
      tg.gain.value = 0.25;
      const amp = ac.createGain();
      amp.gain.value = 0.75;
      trem.connect(tg).connect(amp.gain);
      const end = t + dur;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.17 * vel, t + 0.003);
      g.gain.setTargetAtTime(0, t + 0.003, Math.min(0.9, 0.25 + dur * 0.4));
      g.connect(amp).connect(out);
      const parts = [
        [1, 1],
        [4, 0.12],
        [10, 0.025],
      ];
      for (const [r, a] of parts) {
        const o = ac.createOscillator();
        o.frequency.value = f * r;
        const og = ac.createGain();
        og.gain.value = a;
        o.connect(og).connect(g);
        o.start(t);
        o.stop(end + 2.5);
      }
      trem.start(t);
      trem.stop(end + 2.5);
    }
    function flute(t, m, dur, vel, out) {
      const f = mtof(m);
      const end = t + dur * 0.96;
      const o = ac.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      const o2 = ac.createOscillator();
      o2.frequency.value = f;
      const vib = ac.createOscillator();
      vib.frequency.value = 5;
      const vg = ac.createGain();
      vg.gain.setValueAtTime(0, t);
      vg.gain.linearRampToValueAtTime(f * 0.006, t + Math.min(0.5, dur));
      vib.connect(vg);
      vg.connect(o.frequency);
      vg.connect(o2.frequency);
      const lpf = ac.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.value = 2600;
      const g = ac.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.13 * vel, t + 0.07);
      g.gain.setTargetAtTime(0.1 * vel, t + 0.07, 0.3);
      g.gain.setTargetAtTime(0, end, 0.07);
      const og = ac.createGain();
      og.gain.value = 0.6;
      o.connect(og).connect(lpf);
      o2.connect(lpf);
      lpf.connect(g).connect(out);
      // breath
      const b = noiseSrc(t, 0.15);
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f * 2;
      bp.Q.value = 6;
      const bg = ac.createGain();
      env(bg, t, 0.01, 0.05 * vel, 0.12, t + 0.1);
      b.connect(bp).connect(bg).connect(out);
      for (const x of [o, o2, vib]) {
        x.start(t);
        x.stop(end + 0.5);
      }
    }
    function synthLead(t, m, dur, vel, out) {
      const f = mtof(m);
      const end = t + dur * 0.92;
      const lpf = ac.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.Q.value = 1.2;
      lpf.frequency.setValueAtTime(900, t);
      lpf.frequency.linearRampToValueAtTime(2200, t + 0.04);
      lpf.frequency.setTargetAtTime(1300, t + 0.04, 0.2);
      const g = ac.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.075 * vel, t + 0.015);
      g.gain.setTargetAtTime(0.055 * vel, t + 0.015, 0.25);
      g.gain.setTargetAtTime(0, end, 0.06);
      lpf.connect(g).connect(out);
      for (const c of [-7, 7]) {
        const o = ac.createOscillator();
        o.type = 'square';
        o.frequency.value = f;
        o.detune.value = c;
        o.connect(lpf);
        o.start(t);
        o.stop(end + 0.5);
      }
    }
    function pluck(t, m, dur, vel, out) {
      const f = mtof(m);
      const lpf = ac.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(3800, t);
      lpf.frequency.setTargetAtTime(650, t, 0.09);
      const g = ac.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.16 * vel, t + 0.003);
      g.gain.setTargetAtTime(0, t + 0.003, 0.28 + Math.min(0.4, dur * 0.2));
      lpf.connect(g).connect(out);
      const o = ac.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      const o2 = ac.createOscillator();
      o2.type = 'triangle';
      o2.frequency.value = f;
      o.connect(lpf);
      o2.connect(lpf);
      for (const x of [o, o2]) {
        x.start(t);
        x.stop(t + 2.2);
      }
    }

    function bassNote(t, m, dur, vel) {
      const f = mtof(m);
      const g = ac.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.5 * vel, t + 0.012);
      g.gain.setTargetAtTime(0.36 * vel, t + 0.012, 0.25);
      g.gain.setTargetAtTime(0, t + dur * 0.92, 0.05);
      const lpf = ac.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.value = 520;
      lpf.connect(g).connect(bassBus);
      const o = ac.createOscillator();
      o.frequency.value = f;
      const o2 = ac.createOscillator();
      o2.type = 'triangle';
      o2.frequency.value = f;
      const g2 = ac.createGain();
      g2.gain.value = 0.35;
      o.connect(lpf);
      o2.connect(g2).connect(lpf);
      for (const x of [o, o2]) {
        x.start(t);
        x.stop(t + dur + 0.4);
      }
    }
    function kick(t, vel) {
      const o = ac.createOscillator();
      o.frequency.setValueAtTime(120, t);
      o.frequency.exponentialRampToValueAtTime(44, t + 0.11);
      const g = ac.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.95 * vel, t + 0.003);
      g.gain.setTargetAtTime(0, t + 0.003, 0.11);
      o.connect(g).connect(drumBus);
      o.start(t);
      o.stop(t + 0.6);
      const c = noiseSrc(t, 0.02);
      const hp = ac.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1800;
      const cg = ac.createGain();
      env(cg, t, 0.001, 0.12 * vel, 0.012, t + 0.01);
      c.connect(hp).connect(cg).connect(drumBus);
    }
    function snare(t, vel) {
      const n = noiseSrc(t, 0.3);
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1800;
      bp.Q.value = 0.7;
      const g = ac.createGain();
      env(g, t, 0.002, 0.42 * vel, 0.17, t + 0.2);
      n.connect(bp).connect(g).connect(drumBus);
      const sv = ac.createGain();
      sv.gain.value = 0.25;
      g.connect(sv).connect(verbIn);
      const o = ac.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(200, t);
      o.frequency.exponentialRampToValueAtTime(150, t + 0.08);
      const og = ac.createGain();
      env(og, t, 0.002, 0.3 * vel, 0.08, t + 0.08);
      o.connect(og).connect(drumBus);
      o.start(t);
      o.stop(t + 0.4);
    }
    function rim(t, vel) {
      const n = noiseSrc(t, 0.05);
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 3200;
      bp.Q.value = 3;
      const g = ac.createGain();
      env(g, t, 0.001, 0.4 * vel, 0.03, t + 0.03);
      n.connect(bp).connect(g).connect(drumBus);
      const o = ac.createOscillator();
      o.frequency.value = 820;
      const og = ac.createGain();
      env(og, t, 0.001, 0.12 * vel, 0.025, t + 0.02);
      o.connect(og).connect(drumBus);
      o.start(t);
      o.stop(t + 0.2);
    }
    function hat(t, vel, open = false) {
      const n = noiseSrc(t, open ? 0.4 : 0.08);
      const hp = ac.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 7200;
      const g = ac.createGain();
      env(g, t, 0.001, 0.13 * vel, open ? 0.22 : 0.035, t + 0.03);
      const p = ac.createStereoPanner();
      p.pan.value = 0.28;
      n.connect(hp).connect(g).connect(p).connect(drumBus);
    }
    function sleigh(t, vel) {
      // a shake of small bells: a few bright jingles a few ms apart
      for (let k = 0; k < 4; k++) {
        const tt = t + k * 0.009 + R() * 0.004;
        const n = noiseSrc(tt, 0.12);
        const bp = ac.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 6500 + R() * 3500;
        bp.Q.value = 9;
        const g = ac.createGain();
        env(g, tt, 0.001, (0.9 - k * 0.15) * vel, 0.07, tt + 0.05);
        n.connect(bp).connect(g).connect(bellBus);
      }
    }

    // ---- just-in-time scheduling: a note's nodes are made shortly before it plays (the render pauses every second),
    // so the graph only ever holds the notes that are sounding. Building every node up front makes the render crawl.
    const queue = [];
    const defer = (fn) => (t, ...a) => {
      queue.push({ t, run: () => fn(t, ...a) });
    };
    epiano = defer(epiano);
    bell = defer(bell);
    vibes = defer(vibes);
    flute = defer(flute);
    synthLead = defer(synthLead);
    pluck = defer(pluck);
    bassNote = defer(bassNote);
    kick = defer(kick);
    snare = defer(snare);
    rim = defer(rim);
    hat = defer(hat);
    sleigh = defer(sleigh);
    const PLAY = { epiano, bell, vibes, flute, lead: synthLead, pluck };

    // ---- voicing (each chord near the last one, between F3 and F4ish)
    let center = 60;
    const voice = (ch) => {
      const notes = ch.ivs.map((iv) => {
        let n = 48 + ((ch.root + iv) % 12);
        while (n < center - 7) n += 12;
        while (n >= center + 6) n -= 12;
        return n;
      });
      notes.sort((a, b) => a - b);
      center = Math.round((notes[0] + notes[notes.length - 1]) / 2 / 1) || center;
      center = Math.max(57, Math.min(63, center));
      return notes;
    };

    // ---- time helpers
    const swingBeat = (beat) => {
      const frac = beat - Math.floor(beat);
      if (swing && Math.abs(frac - 0.5) < 1e-6) return beat + swing * 0.5;
      if (swing && Math.abs(frac - 0.25) < 1e-6) return beat + swing * 0.25;
      if (swing && Math.abs(frac - 0.75) < 1e-6) return beat + swing * 0.25;
      return beat;
    };
    const human = () => (R() - 0.5) * 0.012;

    // ---- the cycle, rendered twice back to back (the second copy is the seamless loop)
    for (let cyc = 0; cyc < 2; cyc++) {
      center = 60;
      const c0 = cyc * T;
      // the low-pass opens after the intro and closes again over the last bar, so the loop seam matches
      const lpTop = song.lp || 7600;
      const introEnd = c0 + 4 * barSec;
      if (cyc === 0) lp.frequency.setValueAtTime(950, 0);
      else lp.frequency.setValueAtTime(950, c0);
      lp.frequency.setValueAtTime(950, introEnd - barSec);
      lp.frequency.exponentialRampToValueAtTime(lpTop, introEnd);
      lp.frequency.setValueAtTime(lpTop, c0 + T - barSec);
      lp.frequency.exponentialRampToValueAtTime(950, c0 + T);

      plan.forEach((bar, bi) => {
        const t0 = 0.05 + c0 + bi * barSec;
        const at = (beat) => t0 + swingBeat(beat) * spb;
        const part = bar.part;
        const drumsOn = part === 'A' || part === 'B' || (part === 'intro' && bi === 3);
        const isFill = (bi + 1) % 4 === 0;

        // keys: the chord on its downbeat, a softer push on the "and" of 3 when it lasts the bar
        for (const c of bar.chords) {
          const notes = voice(c.ch);
          const strum = 0.012 + R() * 0.012;
          notes.forEach((n, k) => epiano(at(c.beat) + k * strum + human(), n, c.d * spb * 0.95, 0.55 + R() * 0.12, keysBus));
          if (c.d >= 4 && part !== 'intro')
            notes.forEach((n, k) => epiano(at(2.5) + k * strum * 0.7 + human(), n, 1.4 * spb, 0.32 + R() * 0.08, keysBus));
          // bass: root on the downbeat, the fifth or octave answering
          if (part !== 'intro' && part !== 'outro') {
            const root = 36 + ((c.ch.root + 12 - 4) % 12) + 4; // E2..D#3
            bassNote(at(c.beat) + 0.004, root, Math.min(c.d, 2) * spb * 0.9, 0.85);
            if (c.d >= 4) bassNote(at(tri ? 2 + 2 / 3 : 2.5), root + (R() < 0.5 ? 7 : 12), 1.4 * spb, 0.6);
            else if (c.d >= 2) bassNote(at(c.beat + (tri ? 4 / 3 : 1.5)), root + 7, 0.45 * spb, 0.5);
          }
          // the music-box arpeggio on the second pass
          if (part === 'B') {
            const step = tri ? 2 / 3 : 0.5;
            for (let b = 0, k = 0; b < c.d - 1e-6; b += step, k++) {
              const n = notes[[0, 2, 1, 3, 2, 1][k % 6] % notes.length] + 24;
              bell(at(c.beat + b) + human(), n, step * spb, 0.5 + R() * 0.2, arpBus);
            }
          }
        }

        // the tune
        if (part === 'A' || part === 'B' || part === 'outro') {
          const inst = PLAY[part === 'A' ? song.lead : song.lead2 || song.lead];
          const up = part !== 'A' && (song.lead2 === 'bell' || song.lead2 === 'vibes') ? 12 : 0;
          for (const n of bar.notes) {
            if (n.m == null) continue;
            const late = 0.012 + R() * 0.018; // a lofi lead sits a little behind the beat
            inst(at(n.beat) + late, n.m + up, n.d * spb, 0.82 + R() * 0.16, leadBus);
          }
        }

        // drums
        if (drumsOn && part !== 'outro') {
          const v = soft ? 0.75 : 1;
          if (tri) {
            kick(at(0), v);
            if (R() < 0.5) kick(at(1 + 2 / 3), 0.6 * v);
            kick(at(2), 0.85 * v);
            snare(at(1) + 0.012, 0.85 * v);
            snare(at(3) + 0.012, 0.9 * v);
            for (let b = 0; b < 4; b++) {
              hat(at(b), 0.9 * v);
              hat(at(b + 2 / 3), 0.55 * v);
            }
          } else {
            const pat = hard ? [0, 1.75, 2.5] : R() < 0.5 ? [0, 2.5] : [0, 0.75, 2.5];
            for (const b of pat) kick(at(b), (b === 0 ? 1 : 0.75) * v);
            const back = soft ? rim : snare;
            back(at(1) + 0.014, 0.85 * v);
            back(at(3) + 0.014, 0.9 * v);
            if (isFill) snare(at(3.75), 0.35 * v);
            for (let b = 0; b < 4; b += 0.5) hat(at(b), (Number.isInteger(b) ? 0.85 : 0.5) * v * (0.85 + R() * 0.3));
            if (hard) for (const b of [1.25, 3.25]) hat(at(b), 0.35 * v);
          }
          if (isFill && !tri) hat(at(3.5), 0.6 * v, true);
        } else if (part === 'intro' && bi < 3) {
          // the intro: just a ticking hat
          for (let b = 0; b < 4; b++) hat(at(b + (tri ? 2 / 3 : 0.5)), 0.35);
        }

        // sleigh bells: shaken on the beat and the "and" in the second pass
        if ((song.bells || part === 'B') && song.slot !== 'pinch' && (part === 'B' || (song.bells && part === 'A'))) {
          const step = tri ? 2 / 3 : 0.5;
          for (let b = 0; b < 4 - 1e-6; b += step) sleigh(at(b), (Math.abs(b % 1) < 1e-6 ? 0.9 : 0.55) * (part === 'A' ? 0.55 : 1));
        }
      });
    }

    // ---- vinyl: hiss and crackle over everything
    {
      const len = Math.ceil(total * SR);
      const vb = ac.createBuffer(2, len, SR);
      for (let c = 0; c < 2; c++) {
        const d = vb.getChannelData(c);
        let h = 0;
        for (let i = 0; i < len; i++) {
          h += 0.08 * ((Math.random() * 2 - 1) - h);
          d[i] = h * 0.05;
        }
        const clicks = Math.floor(total * 9);
        for (let k = 0; k < clicks; k++) {
          const i = Math.floor(Math.random() * (len - 40));
          const a = (Math.random() < 0.08 ? 0.35 : 0.08) * (Math.random() * 0.8 + 0.2) * (Math.random() < 0.5 ? -1 : 1);
          for (let j = 0; j < 30; j++) d[i + j] += a * Math.exp(-j / 4) * (j % 2 ? -0.6 : 1);
        }
      }
      const s = ac.createBufferSource();
      s.buffer = vb;
      const hp = ac.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 400;
      const g = ac.createGain();
      g.gain.value = 0.5;
      // the crackle skips the mix filters: it is the record, not the band
      s.connect(hp).connect(g).connect(ac.destination);
      s.start(0);
    }

    {
      const WIN = 1;
      queue.sort((x, y) => x.t - y.t);
      let qi = 0;
      const flush = (until) => {
        while (qi < queue.length && queue[qi].t < until) queue[qi++].run();
      };
      flush(2 * WIN);
      for (let k = 1; k * WIN < total; k++)
        ac.suspend(k * WIN).then(() => {
          flush((k + 2) * WIN);
          ac.resume();
        });
    }
    const tBuild = performance.now();
    const buf = await ac.startRendering();
    globalThis.__xmasTiming = { build: tBuild - tStart, render: performance.now() - tBuild };
    // the loop: from half a second before the second cycle to its end (plus a short tail)
    const from = Math.floor((T - 0.5) * SR);
    const to = Math.min(buf.length, Math.floor((2 * T + 0.5) * SR));
    const ch = [buf.getChannelData(0).subarray(from, to), buf.getChannelData(1).subarray(from, to)];
    let peak = 0;
    for (const d of ch) for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
    const norm = peak > 0 ? 0.89 / peak : 1;
    const pcm = new Int16Array(ch[0].length * 2);
    for (let i = 0; i < ch[0].length; i++) {
      pcm[2 * i] = Math.max(-32767, Math.min(32767, Math.round(ch[0][i] * norm * 32767)));
      pcm[2 * i + 1] = Math.max(-32767, Math.min(32767, Math.round(ch[1][i] * norm * 32767)));
    }
    const bytes = new Uint8Array(pcm.buffer);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return { sr: SR, b64: btoa(bin), loopStart: 0.5, loopLen: T, bars: cycleBars, bpm: song.bpm };
  }
  globalThis.renderXmas = renderXmas;
})();
