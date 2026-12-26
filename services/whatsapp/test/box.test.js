import test from 'node:test';
import assert from 'node:assert/strict';
import { openBox } from '../src/box.js';

const box = await openBox('مفتاح-تجربة-طويل-بما-يكفي-1234567890');

test('اللي ينقفل ينفتح مثل ما هو', async () => {
  const x = await box.lock('w1|halaqa@0|s1', ['966500000001', 'عبدالله']);
  assert.deepEqual(await box.open('w1|halaqa@0|s1', x), ['966500000001', 'عبدالله']);
});

test('المحفوظ ما يبين فيه الرقم ولا الاسم، ويختلف كل مرة', async () => {
  const a = await box.lock('id', ['966500000001', 'عبدالله']);
  const b = await box.lock('id', ['966500000001', 'عبدالله']);
  assert.ok(!Buffer.from(a, 'base64').includes('966500000001'));
  assert.ok(!Buffer.from(a, 'base64').includes('عبدالله'));
  assert.notEqual(a, b);
});

test('ما ينفتح لرسالة ثانية ولا بمفتاح ثاني', async () => {
  const x = await box.lock('id-1', ['966500000001']);
  await assert.rejects(box.open('id-2', x));
  await assert.rejects((await openBox('مفتاح-ثاني-طويل-بما-يكفي-0987654321')).open('id-1', x));
});

test('بصمة الرقم ثابتة لنفس الرقم، ومختلفة لغيره، وما فيها الرقم', async () => {
  const m = await box.mark('966500000001');
  assert.equal(m, await box.mark('966500000001'));
  assert.notEqual(m, await box.mark('966500000002'));
  assert.ok(!m.includes('966500000001'));
});

test('مفتاح قصير أو ناقص ما يقبله', async () => {
  await assert.rejects(openBox('short'));
  await assert.rejects(openBox(undefined));
});
