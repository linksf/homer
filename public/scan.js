'use strict';

async function scanPhoto(file) {
  if (!file || file.size > 25 * 1024 * 1024) throw Error('size');
  const image = new Image();
  const url = URL.createObjectURL(file);
  try {
    image.src = url;
    await image.decode();
    const ratio = Math.min(1, 1920 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.naturalWidth * ratio);
    canvas.height = Math.round(image.naturalHeight * ratio);
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [.9, .75, .55]) {
      const jpeg = canvas.toDataURL('image/jpeg', quality);
      if (jpeg.startsWith('data:image/jpeg;base64,') && jpeg.length < 2800000) return jpeg;
    }
    throw Error('size');
  } finally { URL.revokeObjectURL(url); }
}

function scanRuleKey(title) {
  return title.toLowerCase().replace(/\s+/g,' ').trim();
}

function addScanRules(record, instance, tasks) {
  const object = domainObject(record, instance.objectId);
  const titles = new Set(object.rules.map(rule => scanRuleKey(rule.title)));
  for (const {title, months} of tasks) {
    const key = scanRuleKey(title);
    if (!key || titles.has(key) || !Number.isInteger(months) || months < 1 || months > 120) continue;
    titles.add(key);
    const rule = saveDomainRule(record, object.id, {id:null, title, intervalMonths:months,
      source:'AI estimate · verify against the owner’s manual', notes:''});
    for (const item of record.domain.instances.filter(i => i.objectId === object.id)) {
      const schedule = item.schedules.find(s => s.ruleId === rule.id);
      if (!schedule.anchorDate) setScheduleAnchor(record, item.id, schedule.id, dateToday());
    }
  }
}

// Run the same matching/fork logic on a disposable copy before committing changes.
function confirmScanRules(record, index, row, place, baseId, tasks) {
  if (!tasks.length) return true;
  const preview = JSON.parse(JSON.stringify(record));
  const instance = saveDomainInstance(preview,'equipment',index,row,place.room,place.area,baseId);
  const others = preview.domain.instances.filter(i => i.objectId === instance.objectId && i !== instance);
  const existing = domainObject(preview,instance.objectId).rules.map(r => scanRuleKey(r.title));
  const added = tasks.filter(t => !existing.includes(scanRuleKey(t.title)));
  if (!others.length || !added.length) return true;
  return confirm('These rules will also apply to '+others.length+' other linked appliance(s):\n'+
    added.map(t => t.title).join('\n')+'\nSave shared rules?');
}

function applianceScanner(form, draft, fields, save) {
  if(globalThis.HomerDemo)return;
  const panel = make('div',null,'scan-panel');
  form.querySelector('h3').after(panel);
  panel.append(make('strong','Scan an appliance'));
  if (!uid) {
    panel.append(make('p','Sign in to scan a photo, or enter details below.'));
    return null;
  }
  const token = generation;
  const current = () => token === generation && entryEditor === draft && form.isConnected;
  const tools = make('div',null,'tools'), preview = make('img'), message = make('p');
  const review = make('div',null,'scan-rules');
  message.setAttribute('role','status');
  preview.alt = 'Photo to scan';
  preview.hidden = true;
  let photo = '', busy = false, choices = [], identity = '';
  const identityKey = () => JSON.stringify(fields.slice(0,3).map(f => f.read().toLowerCase()));
  function checkIdentity() {
    if (identity && identity !== identityKey()) {
      choices = []; identity = '';
      review.replaceChildren(make('p','Appliance changed. Scan again for matching reminders.'));
    }
  }
  form.addEventListener('input',checkIdentity);
  form.addEventListener('change',checkIdentity);
  function lock(value) {
    busy = value;
    save.disabled = value;
    for (const b of tools.querySelectorAll('button')) b.disabled = value;
    run.disabled = value;
  }
  function clearPhoto() {
    photo = ''; preview.hidden = run.hidden = remove.hidden = true;
    preview.removeAttribute('src');
  }
  for (const camera of [true,false]) {
    const picker = make('input');
    picker.type = 'file'; picker.accept = 'image/*'; picker.hidden = true;
    if (camera) picker.setAttribute('capture','environment');
    picker.onchange = async () => {
      const file = picker.files[0];
      picker.value = '';
      if (!file || busy) return;
      clearPhoto(); lock(true);
      message.textContent = 'Preparing photo…';
      try {
        photo = await scanPhoto(file);
        if (!current()) return;
        preview.src = photo;
        preview.hidden = run.hidden = remove.hidden = false;
        message.textContent = 'Scan sends this photo to Google Vertex AI. Homer does not save the image.';
      } catch {
        message.textContent = 'Try a smaller JPEG or PNG (up to 25 MB).';
      } finally { lock(false); }
    };
    tools.append(picker, homeButton(camera ? 'Take photo' : 'Choose photo', () => picker.click()));
  }
  const run = homeButton('Scan photo', async () => {
    if (!current() || !photo || busy) return;
    if (!navigator.onLine) { message.textContent = 'Connect to the internet to scan.'; return; }
    lock(true);
    message.textContent = 'Reading details and preparing reminders…';
    try {
      const {data} = await firebase.functions().httpsCallable('scan_appliance')({photo:photo.split(',')[1]});
      if (!current()) return;
      const type = equipmentTypes.find(t => t.toLowerCase() === data.type.toLowerCase()) || data.type;
      const values = [type, data.brand, data.model, data.serial];
      if (!values.some(Boolean)) {
        message.textContent = 'No appliance identified. Try a close-up of the model tag.';
        return;
      }
      const conflicts = values.some((v,i) => v && fields[i].read() && fields[i].read() !== v);
      if (conflicts && !confirm('Replace conflicting fields with these readings?\n'+
          values.map((v,i) => v ? sections.equipment[2][i]+': '+v : '').filter(Boolean).join('\n'))) {
        message.textContent = 'No fields changed.'; return;
      }
      values.forEach((v,i) => { if (v) fields[i].set(v); });
      clearPhoto();
      message.textContent = (data.model ? 'Check the model and serial against the tag.' :
        'Model not read. Try a closer tag photo or enter it manually.')+' Unread fields stay unchanged.';
      choices = []; review.replaceChildren(); identity = identityKey();
      if (!data.tasks.length) return;
      review.append(make('strong','Suggested maintenance'),
        make('p','AI estimates, not verified against a manual. Select the reminders to add. Intervals start at installation or today if unknown. Existing rules with the same title are kept.'));
      for (const task of data.tasks) {
        const label = make('label'), box = make('input'), months = make('input');
        box.type = 'checkbox'; months.type = 'number'; months.min = '1'; months.max = '120';
        months.value = task.months; months.disabled = true; months.required = true;
        months.setAttribute('aria-label',task.title+' interval in months');
        box.onchange = () => { months.disabled = !box.checked; };
        label.append(box,document.createTextNode(task.title));
        const row = make('div',null,'scan-task');
        row.append(label,months,make('span','mo'));
        review.append(row); choices.push({box,months,title:task.title});
      }
    } catch (err) {
      if (current()) message.textContent = err.code === 'functions/resource-exhausted' ?
        'Daily scan limit reached. Enter details manually.' : 'Scan unavailable. Retry or enter details manually.';
    } finally { lock(false); }
  },true);
  const remove = homeButton('Remove photo', () => { clearPhoto(); message.textContent = ''; });
  clearPhoto();
  panel.append(make('p','Use a clear photo of one appliance or its model tag.'),tools,preview,message,run,remove);
  return {review, tasks() {
    if (busy || !current()) return null;
    checkIdentity();
    return choices.filter(c => c.box.checked).map(c => ({title:c.title,months:c.months.valueAsNumber}));
  }};
}
