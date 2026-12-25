// Family comments: a list and a form, stored on the site so that everyone with the password sees them.
const NOTES = '/api/notes';
async function callNotes(path = '', body) {
  if (!location.protocol.startsWith('http')) throw new Error('Comments work on the live site, not on a saved copy.');
  let res;
  try { res = await fetch(NOTES + path, body ? {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(body)} : {}); }
  catch { throw new Error('No connection. Please try again.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data;
}
const noteDay = s => new Date(s).toLocaleDateString('en-US', {year: 'numeric', month: 'long', day: 'numeric'});
const noteTitle = about => { const [k, id] = [about[0], about.slice(2)]; return (k === 'p' ? P.get(id)?.n : A.get(id)?.t) || 'the archive'; };
const noteHTML = (n, place) => `<div class="cm"><b>${esc(n.who)}</b><time>${esc(noteDay(n.at))}</time>${place ? `<button class="pn" data-go="${n.about[0]}=${esc(n.about.slice(2))}">${esc(noteTitle(n.about))}</button>` : ''}${n.face ? `<p><i class="fn">${+n.face}</i> ${esc(n.name || '')}</p>` : ''}${n.text ? `<p>${esc(n.text)}</p>` : ''}${n.photo ? `<a href="${NOTES}?photo=${encodeURIComponent(n.photo)}" target="_blank" rel="noopener"><img src="${NOTES}?photo=${encodeURIComponent(n.photo)}" alt="Photo from ${esc(n.who)}" loading="lazy"></a>` : ''}</div>`;
async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const k = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', .84);
  } catch { throw new Error('That picture could not be opened. A JPG or PNG works best.'); } finally { URL.revokeObjectURL(url); }
}
const formHTML = (faces, draft) => `<form class="cf">
  ${faces ? `<div class="two"><label>Number<select name="face"><option value="">Pick a face</option>${faces.f.map((_, i) => `<option value="${i + 1}">${i + 1}${faces.named[i + 1] ? ' · ' + esc(P.get(faces.named[i + 1]).n) : ''}</option>`).join('')}</select></label><label>Who is it?<input name="name" maxlength="120" autocomplete="off"></label></div>` : ''}
  <label>${faces ? 'Anything else about this photo' : 'A story, a date, a correction'}<textarea name="text" maxlength="6000">${esc(draft || '')}</textarea></label>
  <div class="two"><label>Your name<input name="who" maxlength="60" required autocomplete="name" value="${esc(store.get('who') || (me ? plain(P.get(me).n) : ''))}"></label><label>Add a photo<input name="photo" type="file" accept="image/*"></label></div>
  <button class="dark">Post comment</button><p class="hint" role="status">Everyone with the family password can read this.</p></form>`;
function mountComments(box, about, faces) {
  const draftKey = 'draft:' + about, old = about[0] === 'p' ? store.get('note:' + about.slice(2)) : '';
  box.innerHTML = `<div class="cl"><p class="hint">Loading comments</p></div>${formHTML(faces, store.get(draftKey) || old)}`;
  const listBox = $('.cl', box), form = $('form', box), say = $('[role=status]', box);
  let notes = [];
  const draw = () => { listBox.innerHTML = notes.map(n => noteHTML(n)).join('') || '<p class="hint">No comments yet. Yours would be the first.</p>'; };
  callNotes('?about=' + encodeURIComponent(about)).then(d => { notes = d.notes; draw(); }, e => { listBox.innerHTML = `<p class="hint">${esc(e.message)}</p>`; });
  form.text.oninput = () => store.set(draftKey, form.text.value);
  form.onsubmit = async e => {
    e.preventDefault(); const go = $('.dark', form); go.disabled = true; say.textContent = 'Posting';
    try {
      const file = form.photo.files[0], body = {about, who: form.who.value, text: form.text.value, ...(faces && form.face.value ? {face: +form.face.value, name: form.elements.name.value} : {}), ...(file ? {photo: await shrink(file)} : {})};
      const {note} = await callNotes('', body);
      store.set('who', body.who); store.set(draftKey, ''); if (old) store.set('note:' + about.slice(2), '');
      notes = [note, ...notes]; draw(); form.text.value = ''; form.photo.value = ''; if (faces) { form.face.value = ''; form.elements.name.value = ''; }
      say.textContent = 'Posted. Thank you.';
    } catch (err) { say.textContent = err.message; }
    go.disabled = false;
  };
}
async function drawRecent(box) {
  try { const {notes} = await callNotes(); box.innerHTML = notes.length ? `<h3>Latest comments</h3>${notes.map(n => noteHTML(n, true)).join('')}` : ''; } catch { box.innerHTML = ''; }
}
