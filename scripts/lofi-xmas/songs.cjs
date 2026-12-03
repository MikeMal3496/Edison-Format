// Lofi Christmas: the 20 built-in holiday tracks, as data for scripts/lofi-xmas/engine.cjs (rendered to
// public/audio/music/xmas-*.m4a by scripts/render-lofi-xmas.cjs).
//
// 16 are new lofi arrangements of traditional carols whose melodies are in the public domain (all published before
// 1930; "Carol of the Bells" is Leontovych's 1914 "Shchedryk", the melody only). 4 are original tunes written for
// the app. Arrangements, harmonies and every sound are made here; nothing is sampled from a recording.
//
// Melody: bars split by '|', notes split by ',', each "NOTE BEATS" (quarter note = 1 beat), 'r' is a rest.
// meter 3: written in 3/4 and played as 12/8 (two 3/4 bars make one 4/4 bar with a triplet swing).
// Chords: one or two per bar (two split the bar). Plain = add9, m = m7, 7 = dominant 9, maj7, m7 = m9, 6, sus, dim.
// slot: menu (calm), duel (groovier), pinch (minor, tense; either player at 2000 LP or less).
// lead / lead2: the instrument for the tune the first and second time through (bell, flute, vibes, lead, pluck, epiano).
(function () {
  const songs = [
    // ------------------------------------------------------------------ menu
    {
      id: 'xmas-silent-night', title: 'Silent Night', note: 'Franz Xaver Gruber, 1818', slot: 'menu', bpm: 66, meter: 3, lp: 6800,
      lead: 'epiano', lead2: 'bell', drums: 'soft', sections: [{
        mel: 'G4 1.5, A4 .5, G4 1 | E4 3 | G4 1.5, A4 .5, G4 1 | E4 3 | D5 2, D5 1 | B4 3 | C5 2, C5 1 | G4 3 |' +
          'A4 2, A4 1 | C5 1.5, B4 .5, A4 1 | G4 1.5, A4 .5, G4 1 | E4 3 | A4 2, A4 1 | C5 1.5, B4 .5, A4 1 | G4 1.5, A4 .5, G4 1 | E4 3 |' +
          'D5 2, D5 1 | F5 1.5, D5 .5, B4 1 | C5 3 | E5 3 | C5 1.5, G4 .5, E4 1 | G4 1.5, F4 .5, D4 1 | C4 3 | r 3',
        chords: 'Cmaj7 | Cmaj7 | C6 | C6 | G7 | G7 | Cmaj7 | C6 | Fmaj7 | Fmaj7 | Cmaj7 | C6 | Fmaj7 | Fmaj7 | Cmaj7 | Am7 | G7 | G7 | Cmaj7 | C7 | Cmaj7 | G7 | Cmaj7 | C6',
      }],
    },
    {
      id: 'xmas-what-child', title: 'What Child Is This (Greensleeves)', note: 'traditional English, 16th century', slot: 'menu', bpm: 68, meter: 3, lp: 7000,
      lead: 'flute', lead2: 'vibes', drums: 'soft', sections: [{
        mel: 'C5 2, D5 1 | E5 1.5, F5 .5, E5 1 | D5 2, B4 1 | G4 1.5, A4 .5, B4 1 | C5 2, A4 1 | A4 1.5, G#4 .5, A4 1 | B4 2, G#4 1 | E4 2, A4 1 |' +
          'C5 2, D5 1 | E5 1.5, F5 .5, E5 1 | D5 2, B4 1 | G4 1.5, A4 .5, B4 1 | C5 1.5, B4 .5, A4 1 | G#4 1.5, F#4 .5, G#4 1 | A4 3 | A4 3 |' +
          'G5 3 | G5 1.5, F#5 .5, E5 1 | D5 2, B4 1 | G4 1.5, A4 .5, B4 1 | C5 2, A4 1 | A4 1.5, G#4 .5, A4 1 | B4 2, G#4 1 | E4 3 |' +
          'G5 3 | G5 1.5, F#5 .5, E5 1 | D5 2, B4 1 | G4 1.5, A4 .5, B4 1 | C5 1.5, B4 .5, A4 1 | G#4 1.5, F#4 .5, G#4 1 | A4 3 | A4 2, A4 1',
        chords: 'Am7 | Cmaj7 | G | Em7 | Am7 | Am7 | E7 | E7 | Am7 | Cmaj7 | G | Em7 | Am7 | E7 | Am7 | Am7 |' +
          'Cmaj7 | Cmaj7 | G | Em7 | Am7 | Am7 | E7 | E7 | Cmaj7 | Cmaj7 | G | Em7 | Am7 | E7 | Am7 | Am7',
      }],
    },
    {
      id: 'xmas-first-noel', title: 'The First Noel', note: 'traditional English', slot: 'menu', bpm: 70, meter: 3, lp: 7200,
      lead: 'vibes', lead2: 'flute', drums: 'soft', sections: [{
        mel: 'D4 1.5, E4 .5, F#4 .5, G4 .5 | A4 2, B4 .5, C#5 .5 | D5 1, C#5 1, B4 1 | A4 2, B4 .5, C#5 .5 | D5 1, C#5 1, B4 1 | A4 1, B4 1, C#5 1 | D5 1, A4 1, G4 1 | F#4 2, F#4 .5, E4 .5',
        chords: 'Dmaj7 | D | Gmaj7 | Dmaj7 | Bm7 | D6 | Gmaj7 | D',
      }],
    },
    {
      id: 'xmas-auld-lang-syne', title: 'Auld Lang Syne', note: 'traditional Scottish', slot: 'menu', bpm: 72, lp: 7200,
      lead: 'pluck', lead2: 'epiano', drums: 'soft', sections: [{
        mel: 'F4 1.5, E4 .5, F4 1, A4 1 | G4 1.5, F4 .5, G4 1, A4 .5, G4 .5 | F4 1.5, F4 .5, A4 1, C5 1 | D5 3, D5 1 |' +
          'C5 1.5, A4 .5, A4 1, F4 1 | G4 1.5, F4 .5, G4 1, A4 .5, G4 .5 | F4 1.5, D4 .5, D4 1, C4 1 | F4 3, D5 1 |' +
          'C5 1.5, A4 .5, A4 1, F4 1 | G4 1.5, F4 .5, G4 1, D5 1 | C5 1.5, A4 .5, A4 1, C5 1 | D5 3, F5 1 |' +
          'C5 1.5, A4 .5, A4 1, F4 1 | G4 1.5, F4 .5, G4 1, A4 .5, G4 .5 | F4 1.5, D4 .5, D4 1, C4 1 | F4 3, C4 1',
        chords: 'Fmaj7 | C7 | Fmaj7 | Bbmaj7 | Fmaj7 | C7 | Dm7 Bb6 | C7 F | Fmaj7 | C7 | Fmaj7 | Bbmaj7 | Fmaj7 | C7 | Dm7 Bb6 | F6',
      }],
    },
    {
      id: 'xmas-o-come-faithful', title: 'O Come, All Ye Faithful', note: 'John Francis Wade, 1751', slot: 'menu', bpm: 70, lp: 7000,
      lead: 'bell', lead2: 'flute', drums: 'soft', sections: [{
        mel: 'G4 2, D4 1, G4 1 | A4 2, D4 2 | B4 1, A4 1, B4 1, C5 1 | B4 2, A4 1, G4 1 | G4 2, F#4 1, E4 1 | F#4 1, G4 1, A4 1, B4 1 | F#4 2, E4 1.5, D4 .5 | D4 3, r 1 |' +
          'D5 2, C5 1, B4 1 | C5 2, B4 2 | A4 1, B4 1, G4 1, A4 1 | F#4 1.5, E4 .5, D4 1, G4 1 | G4 1, F#4 1, G4 1, A4 1 | G4 2, D4 1, B4 1 |' +
          'B4 1, A4 1, B4 1, C5 1 | B4 2, A4 1, B4 1 | C5 1, B4 1, A4 1, G4 1 | F#4 2, G4 1, C5 1 | B4 2, A4 1.5, G4 .5 | G4 3, r 1',
        chords: 'Gmaj7 | D | G C | G D | Em7 | D | D A7 | D | Gmaj7 | C G | C D | D7 G | G D | Gmaj7 | G C | G D | Cmaj7 G | D C | G D | G6',
      }],
    },
    {
      id: 'xmas-hot-cocoa', title: 'Hot Cocoa', note: 'original', slot: 'menu', bpm: 74, lp: 7400,
      lead: 'epiano', lead2: 'vibes', drums: 'soft', bells: true, sections: [{
        mel: 'F#5 1.5, E5 .5, D5 1, B4 1 | C#5 1.5, A4 .5, A4 2 | B4 .5, D5 .5, E5 1, F#5 .5, E5 .5, D5 1 | E5 3, r 1 |' +
          'F#5 1.5, A5 .5, F#5 1, E5 1 | D5 1, C#5 1, A4 2 | B4 .5, C#5 .5, D5 1, E5 1, C#5 1 | D5 3, r 1',
        chords: 'Gmaj7 | F#m7 | Em7 | A7 | Gmaj7 | F#m7 B7 | Em7 A7 | Dmaj7',
      }],
    },
    {
      id: 'xmas-snowed-in', title: 'Snowed In', note: 'original', slot: 'menu', bpm: 70, lp: 6600,
      lead: 'bell', lead2: 'flute', drums: 'soft', sections: [{
        mel: 'E5 1, C5 .5, D5 .5, E5 2 | D5 1, B4 .5, C5 .5, G4 2 | A4 1, C5 1, F5 1.5, E5 .5 | E5 2, D5 1, r 1 |' +
          'E5 1, G5 1, E5 .5, D5 .5, C5 1 | D5 1.5, B4 .5, G4 2 | A4 .5, B4 .5, C5 1, D5 .5, C5 .5, A4 1 | A4 3, r 1',
        chords: 'Fmaj7 | Em7 | Dm7 | G | Fmaj7 | Em7 A7 | Dm7 G7 | Am7',
      }],
    },

    // ------------------------------------------------------------------ duel
    {
      id: 'xmas-jingle-bells', title: 'Jingle Bells', note: 'James Lord Pierpont, 1857', slot: 'duel', bpm: 88, lp: 8200,
      lead: 'pluck', lead2: 'bell', bells: true, b: ['chorus'], sections: [
        {
          name: 'verse',
          mel: 'D4 1, B4 1, A4 1, G4 1 | D4 3, D4 .5, D4 .5 | D4 1, B4 1, A4 1, G4 1 | E4 4 | E4 1, C5 1, B4 1, A4 1 | F#4 4 | D5 1, D5 1, C5 1, A4 1 | B4 4 |' +
            'D4 1, B4 1, A4 1, G4 1 | D4 3, D4 .5, D4 .5 | D4 1, B4 1, A4 1, G4 1 | E4 3, E4 1 | E4 1, C5 1, B4 1, A4 1 | D5 1, D5 1, D5 1, D5 1 | E5 1, D5 1, C5 1, A4 1 | G4 2, D5 2',
          chords: 'Gmaj7 | G6 | Gmaj7 | Cmaj7 | Cmaj7 | D | D7 | Gmaj7 | Gmaj7 | G6 | Gmaj7 | Cmaj7 | Cmaj7 | D | D7 | G D7',
        },
        {
          name: 'chorus',
          mel: 'B4 1, B4 1, B4 2 | B4 1, B4 1, B4 2 | B4 1, D5 1, G4 1.5, A4 .5 | B4 4 | C5 1, C5 1, C5 1.5, C5 .5 | C5 1, B4 1, B4 1, B4 .5, B4 .5 | B4 1, A4 1, A4 1, B4 1 | A4 2, D5 2 |' +
            'B4 1, B4 1, B4 2 | B4 1, B4 1, B4 2 | B4 1, D5 1, G4 1.5, A4 .5 | B4 4 | C5 1, C5 1, C5 1.5, C5 .5 | C5 1, B4 1, B4 1, B4 .5, B4 .5 | D5 1, D5 1, C5 1, A4 1 | G4 3, r 1',
          chords: 'Gmaj7 | G6 | Gmaj7 | G6 | Cmaj7 | Gmaj7 | A7 | D7 | Gmaj7 | G6 | Gmaj7 | G6 | Cmaj7 | Gmaj7 | D7 | G6',
        },
      ],
    },
    {
      id: 'xmas-deck-the-halls', title: 'Deck the Halls', note: 'traditional Welsh', slot: 'duel', bpm: 86, transpose: 5, lp: 8000,
      lead: 'vibes', lead2: 'pluck', bells: true, sections: [{
        mel: 'G4 1.5, F4 .5, E4 1, D4 1 | C4 1, D4 1, E4 1, C4 1 | D4 .5, E4 .5, F4 .5, D4 .5, E4 1.5, D4 .5 | C4 1, B3 1, C4 2 |' +
          'G4 1.5, F4 .5, E4 1, D4 1 | C4 1, D4 1, E4 1, C4 1 | D4 .5, E4 .5, F4 .5, D4 .5, E4 1.5, D4 .5 | C4 1, B3 1, C4 2 |' +
          'D4 1.5, E4 .5, F4 1, D4 1 | E4 1.5, F4 .5, G4 1, D4 1 | E4 .5, F#4 .5, G4 1, A4 .5, B4 .5, C5 1 | B4 1, A4 1, G4 2 |' +
          'G4 1.5, F4 .5, E4 1, D4 1 | C4 1, D4 1, E4 1, C4 1 | A4 .5, A4 .5, A4 .5, A4 .5, G4 1.5, F4 .5 | E4 1, D4 1, C4 2',
        chords: 'Cmaj7 | Cmaj7 | G7 | C6 | Cmaj7 | Cmaj7 | G7 | C6 | Dm7 | G7 | D7 | G | Cmaj7 | Cmaj7 | Fmaj7 | G7 C6',
      }],
    },
    {
      id: 'xmas-we-wish-you', title: 'We Wish You a Merry Christmas', note: 'traditional English', slot: 'duel', bpm: 84, meter: 3, lp: 8000,
      lead: 'bell', lead2: 'lead', bells: true, sections: [{
        mel: 'G4 1, G4 .5, A4 .5, G4 .5, F#4 .5 | E4 1, E4 1, E4 1 | A4 1, A4 .5, B4 .5, A4 .5, G4 .5 | F#4 1, D4 1, D4 1 | B4 1, B4 .5, C5 .5, B4 .5, A4 .5 | G4 1, E4 1, D4 .5, D4 .5 | E4 1, A4 1, F#4 1 | G4 2, D4 1 |' +
          'G4 1, G4 1, G4 1 | F#4 2, F#4 1 | G4 1, F#4 1, E4 1 | D4 2, A4 1 | B4 1, A4 1, G4 1 | D5 1, D4 1, D4 .5, D4 .5 | E4 1, A4 1, F#4 1 | G4 2, D4 1',
        chords: 'Gmaj7 | Cmaj7 | A7 | D | B7 | Em7 | Am7 D7 | G6 | Gmaj7 | D | Em7 A7 | D | Gmaj7 | G6 | Cmaj7 D7 | G6',
      }],
    },
    {
      id: 'xmas-joy-to-the-world', title: 'Joy to the World', note: 'Lowell Mason, 1839', slot: 'duel', bpm: 84, lp: 8000,
      lead: 'lead', lead2: 'vibes', bells: true, sections: [{
        mel: 'D5 1, C#5 .75, B4 .25, A4 1.5, G4 .5 | F#4 1, E4 1, D4 1.5, A4 .5 | B4 1.5, B4 .5, C#5 1.5, C#5 .5 | D5 3.5, D5 .5 |' +
          'D5 .5, C#5 .5, B4 .5, A4 .5, A4 .75, G4 .25, F#4 1 | F#4 .5, F#4 .5, F#4 .5, F#4 .5, F#4 .75, G4 .25, A4 1 | G4 .5, F#4 .5, E4 .5, E4 .5, E4 .75, F#4 .25, G4 1 |' +
          'F#4 .5, D5 1, B4 .5, A4 .75, G4 .25, F#4 1 | G4 1, F#4 1, E4 2 | D4 3, r 1',
        chords: 'Dmaj7 | Bm7 D | G A7 | Dmaj7 | Bm7 D | D6 | Em7 A7 | Bm7 D | G A7 | D6',
      }],
    },
    {
      id: 'xmas-hark-the-herald', title: 'Hark! The Herald Angels Sing', note: 'Felix Mendelssohn, 1840', slot: 'duel', bpm: 82, lp: 7800,
      lead: 'epiano', lead2: 'bell', bells: true, sections: [{
        mel: 'D4 1, G4 1, G4 1.5, F#4 .5 | G4 1, B4 1, B4 1, A4 1 | D5 1, D5 1, D5 1.5, C5 .5 | B4 1, A4 1, B4 2 |' +
          'D4 1, G4 1, G4 1.5, F#4 .5 | G4 1, B4 1, A4 2 | D5 1, A4 1, A4 1.5, F#4 .5 | F#4 1, E4 1, D4 2 |' +
          'D5 1, D5 1, D5 1, G4 1 | C5 1, B4 1, B4 1, A4 1 | D5 1, D5 1, D5 1, G4 1 | C5 1, B4 1, B4 1, A4 1 |' +
          'E5 1, E5 1, E5 1, D5 1 | C5 1, B4 1, C5 2 | A4 1, B4 .75, C5 .25, D5 1.5, G4 .5 | G4 1, A4 1, B4 2 |' +
          'E5 1, E5 1, E5 1, D5 1 | C5 1, B4 1, C5 2 | A4 1, B4 .75, C5 .25, D5 1.5, G4 .5 | G4 1, A4 1, G4 2',
        chords: 'Gmaj7 | G D | Gmaj7 | D G | Gmaj7 | Em7 D | D | A7 D | Gmaj7 | C D | Gmaj7 | C D | Cmaj7 | Am7 D | D7 G | C D | Cmaj7 | Am7 D | D7 Em7 | D G6',
      }],
    },
    {
      id: 'xmas-good-king', title: 'Good King Wenceslas', note: 'Piae Cantiones, 1582', slot: 'duel', bpm: 86, lp: 8000,
      lead: 'pluck', lead2: 'vibes', bells: true, sections: [{
        mel: 'G4 1, G4 1, G4 1, A4 1 | G4 1, G4 1, D4 2 | E4 1, D4 1, E4 1, F#4 1 | G4 2, G4 2 | G4 1, G4 1, G4 1, A4 1 | G4 1, G4 1, D4 2 | E4 1, D4 1, E4 1, F#4 1 | G4 2, G4 2 |' +
          'D5 1, C5 1, B4 1, A4 1 | B4 1, A4 1, G4 2 | E4 1, D4 1, E4 1, F#4 1 | G4 2, G4 2 | D4 1, D4 1, E4 1, F#4 1 | G4 1, G4 1, A4 2 | D5 1, C5 1, B4 1, A4 1 | G4 2, C5 2 | G4 3, r 1',
        chords: 'Gmaj7 | G D | Cmaj7 D | G6 | Gmaj7 | G D | Cmaj7 D | G6 | G D | Em7 D | Cmaj7 D | G6 | D | Em7 D | G D | Em7 Cmaj7 | G6',
      }],
    },
    {
      id: 'xmas-angels-on-high', title: 'Angels We Have Heard on High', note: 'traditional French', slot: 'duel', bpm: 84, lp: 8000,
      lead: 'vibes', lead2: 'lead', bells: true, sections: [{
        mel: 'A4 1, A4 1, A4 1, C5 1 | C5 1.5, Bb4 .5, A4 2 | A4 1, G4 1, A4 1, C5 1 | A4 1.5, G4 .5, F4 2 |' +
          'A4 1, A4 1, A4 1, C5 1 | C5 1.5, Bb4 .5, A4 2 | A4 1, G4 1, A4 1, C5 1 | A4 1.5, G4 .5, F4 2 |' +
          'C5 .5, D5 .5, C5 .5, Bb4 .5, A4 .5, Bb4 .5, C5 .5, A4 .5 | Bb4 .5, C5 .5, Bb4 .5, A4 .5, G4 .5, A4 .5, Bb4 .5, G4 .5 | A4 .5, Bb4 .5, A4 .5, G4 .5, F4 1, C4 1 | F4 1, G4 1, A4 1, G4 1 | F4 3, r 1 |' +
          'C5 .5, D5 .5, C5 .5, Bb4 .5, A4 .5, Bb4 .5, C5 .5, A4 .5 | Bb4 .5, C5 .5, Bb4 .5, A4 .5, G4 .5, A4 .5, Bb4 .5, G4 .5 | A4 .5, Bb4 .5, A4 .5, G4 .5, F4 1, C4 1 | F4 1, G4 1, A4 1, G4 1 | F4 3, r 1',
        chords: 'Fmaj7 | C7 F | Fmaj7 | C7 F | Fmaj7 | C7 F | Fmaj7 | C7 F | Fmaj7 | Bbmaj7 C | Fmaj7 Dm7 | Gm7 C7 | F6 | Fmaj7 | Bbmaj7 C | Fmaj7 Dm7 | Gm7 C7 | F6',
      }],
    },
    {
      id: 'xmas-night-sleigh', title: 'Night Sleigh', note: 'original', slot: 'duel', bpm: 88, lp: 8200,
      lead: 'lead', lead2: 'bell', bells: true, sections: [{
        mel: 'C5 .5, D5 .5, F5 1, A5 .5, G5 .5, F5 1 | E5 1, C5 1, A4 1, G4 1 | Bb4 .5, A4 .5, Bb4 .5, D5 .5, G5 1, F5 1 | E5 2, r 1, C5 1 |' +
          'F5 .5, G5 .5, A5 1, G5 .5, F5 .5, D5 1 | C5 1, A4 1, F4 2 | G4 .5, A4 .5, Bb4 1, D5 1, E5 1 | F5 3, r 1',
        chords: 'Bbmaj7 | Am7 D7 | Gm7 | C7 | Dm7 | Fmaj7 | Gm7 C7 | Fmaj7',
      }],
    },
    {
      id: 'xmas-ribbons', title: 'Ribbons', note: 'original', slot: 'duel', bpm: 90, lp: 8400,
      lead: 'vibes', lead2: 'pluck', bells: true, sections: [{
        mel: 'G5 1, E5 .5, D5 .5, B4 1, D5 1 | F#5 1.5, D5 .5, A4 2 | G4 .5, A4 .5, B4 .5, D5 .5, E5 1, G5 1 | F#5 2, D5 2 |' +
          'E5 1, G5 .5, E5 .5, D5 1, B4 1 | C5 1, B4 .5, A4 .5, G4 1, A4 1 | B4 .5, D5 .5, E5 1, D5 .5, B4 .5, A4 1 | G4 3, r 1',
        chords: 'Cmaj7 | Bm7 | Am7 | D7 | Cmaj7 | Am7 D7 | Em7 A7 | Gmaj7',
      }],
    },

    // ------------------------------------------------------------------ pinch (minor, driving)
    {
      id: 'xmas-carol-of-the-bells', title: 'Carol of the Bells', note: 'Mykola Leontovych, 1914 ("Shchedryk")', slot: 'pinch', bpm: 96, meter: 3, lp: 8600,
      lead: 'bell', lead2: 'pluck', drums: 'hard', sections: [{
        mel: 'Bb4 1, A4 .5, Bb4 .5, G4 1 | Bb4 1, A4 .5, Bb4 .5, G4 1 | Bb4 1, A4 .5, Bb4 .5, G4 1 | Bb4 1, A4 .5, Bb4 .5, G4 1 |' +
          'D5 1, C5 .5, D5 .5, Bb4 1 | D5 1, C5 .5, D5 .5, Bb4 1 | D5 1, C5 .5, D5 .5, Bb4 1 | D5 1, C5 .5, D5 .5, Bb4 1 |' +
          'Eb5 1, D5 .5, Eb5 .5, C5 1 | Eb5 1, D5 .5, Eb5 .5, C5 1 | D5 1, C5 .5, D5 .5, Bb4 1 | D5 1, C5 .5, D5 .5, Bb4 1 |' +
          'G5 .5, G5 .5, G5 .5, F5 .5, Eb5 .5, D5 .5 | C5 .5, C5 .5, C5 .5, Bb4 .5, A4 .5, G4 .5 | D4 1, E4 .5, F#4 .5, G4 .5, A4 .5 | Bb4 1, A4 .5, Bb4 .5, G4 1',
        chords: 'Gm7 | F | Ebmaj7 | D7 | Gm7 | F | Ebmaj7 | D7 | Cm7 | Cm7 | Gm7 | Gm7 | Ebmaj7 | Cm7 | D7 | Gm7',
      }],
    },
    {
      id: 'xmas-god-rest-ye', title: 'God Rest Ye Merry, Gentlemen', note: 'traditional English', slot: 'pinch', bpm: 94, lp: 8400,
      lead: 'lead', lead2: 'vibes', drums: 'hard', sections: [{
        mel: 'E4 1, E4 1, B4 1, B4 1 | A4 1, G4 1, F#4 1, E4 1 | D4 1, E4 1, F#4 1, G4 1 | A4 1, B4 3 |' +
          'E4 1, E4 1, B4 1, B4 1 | A4 1, G4 1, F#4 1, E4 1 | D4 1, E4 1, F#4 1, G4 1 | A4 1, B4 3 |' +
          'B4 1, C5 1, A4 1, B4 1 | C5 1, D5 1, E5 1, B4 1 | A4 1, G4 1, E4 1, F#4 1 | G4 1, A4 1, B4 2 |' +
          'B4 1, C5 .5, B4 .5, B4 1, A4 .5, G4 .5 | F#4 1, E4 1, G4 .5, F#4 .5, E4 1 | D4 2, G4 1, A4 1 | B4 1, C5 .5, B4 .5, B4 1, A4 .5, G4 .5 | F#4 1, E4 3',
        chords: 'Em7 | Am7 Em7 | D | Am7 B7 | Em7 | Am7 Em7 | D | Am7 B7 | Em7 Am7 | Cmaj7 Em7 | Am7 B7 | Em7 | G | B7 Em7 | D G | Cmaj7 Am7 | B7 Em7',
      }],
    },
    {
      id: 'xmas-we-three-kings', title: 'We Three Kings', note: 'John Henry Hopkins Jr., 1857', slot: 'pinch', bpm: 92, meter: 3, lp: 8200,
      lead: 'pluck', lead2: 'lead', drums: 'hard', sections: [{
        mel: 'B4 2, A4 1 | G4 2, E4 1 | F#4 1, G4 1, F#4 1 | E4 3 | B4 2, A4 1 | G4 2, E4 1 | F#4 1, G4 1, F#4 1 | E4 3 |' +
          'G4 2, G4 1 | A4 2, A4 1 | B4 2, B4 1 | D5 1, C5 1, B4 1 | A4 1, B4 1, A4 1 | G4 2, F#4 1 | E4 3 | r 3',
        chords: 'Em7 | Em7 | B7 | Em7 | Em7 | Em7 | B7 | Em7 | Gmaj7 | D | Em7 | Cmaj7 | Am7 | B7 | Em7 | Em7',
      }],
    },
    {
      id: 'xmas-o-come-emmanuel', title: 'O Come, O Come, Emmanuel', note: 'traditional, 15th century', slot: 'pinch', bpm: 92, lp: 8000,
      lead: 'vibes', lead2: 'pluck', drums: 'hard', sections: [{
        mel: 'E4 1, G4 1, B4 1, B4 1 | B4 1, A4 1, C5 1, B4 1 | A4 1, G4 3 | A4 1, B4 1, G4 1, E4 1 | G4 1, A4 1, F#4 1, E4 1 | D4 3, A4 1 | A4 1, A4 1, E4 1, F#4 1 | G4 2, F#4 1, E4 1 | E4 4 |' +
          'D5 2, D5 2 | B4 4 | B4 1, A4 1, C5 1, B4 1 | A4 1, G4 3 | A4 1, B4 1, G4 1, E4 1 | G4 1, A4 1, F#4 1, E4 1 | E4 3, r 1',
        chords: 'Em7 | Em7 Am7 | D G | Am7 Em7 | Cmaj7 B7 | D | Am7 D | Cmaj7 B7 | Em7 | G D | Em7 | Em7 Am7 | D G | Am7 Em7 | Cmaj7 B7 | Em7',
      }],
    },
  ];
  globalThis.XMAS_SONGS = songs;
  if (typeof module !== 'undefined') module.exports = songs;
})();
