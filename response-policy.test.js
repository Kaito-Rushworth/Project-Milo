import assert from 'node:assert/strict'
import test from 'node:test'
import { responsePolicy, selectMode } from './response-policy.js'

const user = (text, files = []) => ({
  role: 'user', content: [{ type: 'input_text', text }, ...files.map(text => ({ type: 'input_text', text }))],
})

test('routine questions select quick replies without a classifier request', () => {
  assert.deepEqual(responsePolicy('auto', [user('What is a CSV?')], 'gpt-5.6-terra', 'gpt-5.6-sol'), {
    mode: 'chat', model: 'gpt-5.6-terra', effort: 'none',
  })
})

test('complex questions select a stronger model and high reasoning', () => {
  assert.deepEqual(responsePolicy('auto', [user('Debug this function')], 'gpt-5.6-terra', 'gpt-5.6-sol'), {
    mode: 'deep', model: 'gpt-5.6-sol', effort: 'high',
  })
})

test('attachments, code blocks, and lengthy prompts select deep thinking', () => {
  for (const message of [user('Help', ['Attached code']), user('```js\nreturn 2\n```'), user('x'.repeat(1201))]) {
    assert.equal(selectMode('auto', [message]), 'deep')
  }
})

test('current-information prompts select web research', () => {
  assert.equal(selectMode('auto', [user('What is the weather today?')]), 'research')
})

test('short follow-ups retain the previous complex task', () => {
  const input = [user('Compare these algorithms'), { role: 'assistant', content: 'Example answer' }, user('Why is that?')]
  assert.equal(selectMode('auto', input), 'deep')
})

test('explicit user-selected modes override automatic detection', () => {
  assert.equal(selectMode('chat', [user('Debug this algorithm with the latest data')]), 'chat')
  assert.equal(selectMode('deep', [user('Hi')]), 'deep')
  assert.equal(selectMode('research', [user('Hi')]), 'research')
})

test('custom models avoid the family-specific none reasoning setting', () => {
  assert.equal(responsePolicy('chat', [user('Hi')], 'gpt-6.1-terra', 'gpt-5.6-sol').effort, 'low')
})
