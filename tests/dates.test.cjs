const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

for (const file of ['editor.js', 'export-template.html']) {
  test(file + ' formats calendar dates and preserves other fields', () => {
    const source = fs.readFileSync(__dirname + '/../public/' + file, 'utf8');
    const context = {};
    const start = source.indexOf('const dateLabels');
    vm.runInNewContext(source.slice(start, source.indexOf('\n}', source.indexOf('function displayField', start)) + 2), context);
    assert.equal(context.displayDate('2026-01-05'), '01-05-2026');
    assert.equal(context.displayField('Service date', '2024-02-29'), '02-29-2024');
    assert.equal(context.displayField('Serial number', '2026-01-05'), '2026-01-05');
    assert.equal(context.displayDate('unknown'), 'unknown');
    assert.equal(context.displayDate(''), '');
  });
}
