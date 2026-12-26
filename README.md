<a href="https://chordyn.vercel.app"><picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/cover-still.webp"><img src="docs/cover.webp" width="100%" alt="Chordyn. The song in your head. Under your fingers."></picture></a>

### Search a song, turn one knob, and sing it in your own key.

I play guitar and sing in a band. At every rehearsal we fought with tab sites full of video ads and broken transposing, so I built the one I wanted to use.

**[Open Chordyn](https://chordyn.vercel.app)** · [See it in my portfolio](https://manassuryawanshi.vercel.app/#chord-1)

<img src="docs/how.svg" width="100%" alt="Songs: words and chords, in your key. Piano: see the chord before you play it. Guitar: every way to hold a chord. Learn: from your first note to a finished song.">

## What's inside

| Part | What it does |
| --- | --- |
| Song sheet | The words with their chords above them. Change the key or the capo and every chord follows. |
| Hands free | The words scroll at your speed, and the line you are singing lights up |
| Piano | Sixteen kinds of chords and eleven scales, on all twelve notes. The keys to press light up. |
| Sandbox | Put chords on a board, see what goes well next, and save it as MIDI for Logic or GarageBand |
| Guitar | Easy shapes, barre chords and the ones up the neck, with a number for each finger |
| Tuner | Listens through the microphone. Six tunings. |
| Learn | Eleven levels and 41 chapters, each with something to play |

<img src="docs/screens.svg" width="100%" alt="Four screens of Chordyn: a song sheet, piano chords, the guitar tuner and the course">

Every part has its own light: amber for songs, green for piano, pink for guitar, blue for learning.

## How it's built

The app is plain JavaScript modules in [`frontend/public/studio`](frontend/public/studio), with three.js for the light and the net. Next.js serves it and answers the song search. The music theory lives in [`theory.js`](frontend/public/studio/theory.js), and [`check.mjs`](frontend/public/studio/check.mjs) tests the app's rules.

The piano is a recorded Yamaha grand and the guitar is a real one too. Both are credited in [`CREDITS.txt`](frontend/public/studio/CREDITS.txt).

<details>
<summary><b>Run it yourself</b></summary>

```bash
git clone https://github.com/manassuryawanshi/firstnote.git
cd firstnote/frontend
npm install
npm run dev                          # open localhost:3000

cd public/studio && node check.mjs   # run the tests
```

</details>

---

Designed and built by [Manas Suryawanshi](https://manassuryawanshi.vercel.app/).
