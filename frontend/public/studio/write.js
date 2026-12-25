// Your own songs: paste a sheet or write one.
import { make, pad } from './kit.js';
import { local, save, remove, untag, elsewhere } from './find.js';
export function mount(box) {
  let id = null;
  const field = (label, input) => make('label', {}, make('span', { textContent: label }), input);
  const title = make('input', { required: true, autocomplete: 'off', maxLength: 120 }), by = make('input', { autocomplete: 'off', maxLength: 120 });
  const text = make('textarea', { required: true, wrap: 'off', spellcheck: false, rows: 14, placeholder: 'G         C\nWords go here\n\nD         G\nChords go on the line above' });
  const head = make('h1'), about = make('p', { className: 'lead' }), out = make('a', { className: 'pad', target: '_blank', rel: 'noopener', textContent: 'Find it on Ultimate Guitar' });
  const say = make('p', { className: 'say', role: 'status' }), gone = pad('Delete', () => { if (gone.sure) { remove(id); location.hash = ''; } else { gone.sure = true; gone.textContent = 'Delete for good'; } });
  const form = make('form', { onsubmit: e => {
    e.preventDefault(); const s = save({ id, title: title.value, by: by.value, text: text.value });
    if (s) location.hash = s.id; else say.textContent = 'This browser could not keep the song. Copy your text before you leave, then try outside a private window.';
  } }, make('div', { className: 'two' }, field('Song', title), field('Artist', by)), field('Chords and words', text), say, make('div', { className: 'side' }, make('button', { className: 'pad wide', textContent: 'Save and open' }), gone));
  box.append(head, about, out, form);
  return { enter({ edit, words = '' } = {}) {
    const s = edit && local(edit); id = s?.id ?? null; say.textContent = ''; gone.hidden = !s; gone.sure = false; gone.textContent = 'Delete';
    head.textContent = s ? 'Change your song.' : 'Add a song.'; about.textContent = 'Paste chords and words, or write your own. It stays on this device.';
    out.hidden = !words; out.href = elsewhere(words); title.value = s?.title ?? words; by.value = s?.by ?? ''; text.value = s ? untag(s.text) : '';
  } };
}
