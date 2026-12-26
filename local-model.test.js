import assert from 'node:assert/strict'
import test from 'node:test'
import { localMessages, localReply, localHealth } from './local-model.js'

const user = (text, files = []) => ({ role: 'user', content: [{ type: 'input_text', text }, ...files.map(text => ({ type: 'input_text', text }))] })
const collect = stream => Array.fromAsync(stream)

test('local context keeps roles and complete conversation pairs with text attachments', () => {
  const context = localMessages([user('Old '.repeat(3000)), { role: 'assistant', content: 'Old reply' }, user('Explain', ['sample file'])])
  assert.equal(context.trimmed, true)
  assert.deepEqual(context.messages.map(item => item.role), ['system', 'user'])
  assert.equal(context.messages.at(-1).content, 'Explain\n\nsample file')
})

test('oversized UTF-8 input is rejected without silent truncation', () => {
  assert.throws(() => localMessages([user('🦈'.repeat(2600))]), /too large/)
})

test('local stream excludes thinking output and completes with visible text', async t => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.endsWith('/api/show')) return Response.json({ thinking: { values: [false, true], default: false } })
    assert.equal(url, 'http://127.0.0.1:11434/api/chat')
    const body = JSON.parse(options.body)
    assert.equal(body.model, 'qwen3:4b')
    assert.equal(body.think, false)
    assert.equal(body.stream, true)
    const events = [{ message: { thinking: 'private model output' } }, { message: { content: 'Hello' } }, { done: true, done_reason: 'stop' }]
    return new Response(events.map(event => JSON.stringify(event)).join('\n'))
  })
  const events = await collect(localReply({ mode: 'auto', input: [user('Hi')] }, new AbortController().signal, 'qwen3:4b'))
  assert.equal(events[0].mode, 'chat')
  assert.equal(events.filter(event => event.type === 'delta').map(event => event.text).join(''), 'Hello')
  assert.equal(events.at(-1).type, 'done')
  assert.doesNotMatch(JSON.stringify(events), /private model output/)
})

test('local Deep think enables reasoning and Auto current questions stay local', async t => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.endsWith('/api/show')) return Response.json({ thinking: { values: [false, true], default: false } })
    const body = JSON.parse(options.body)
    const deep = body.messages.at(-1).content.includes('Debug')
    assert.equal(body.think, deep)
    return new Response(JSON.stringify({ message: { content: 'An answer' }, done: true }))
  })
  for (const prompt of ['Debug this code', 'What is the weather today?']) {
    const events = await collect(localReply({ mode: 'auto', input: [user(prompt)] }, new AbortController().signal, 'qwen3:4b'))
    assert.equal(events[0].mode, prompt.startsWith('Debug') ? 'deep' : 'chat')
  }
})

test('local explicit Research is rejected before any network request', async () => {
  await assert.rejects(collect(localReply({ mode: 'research', input: [user('news')] }, new AbortController().signal, 'qwen3:4b')), /Web research is unavailable/)
})

test('thinking-only models keep thinking enabled so Ollama separates its private channel', async t => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.endsWith('/api/show')) return Response.json({ thinking: { values: [true], default: true } })
    assert.equal(JSON.parse(options.body).think, true)
    return new Response(JSON.stringify({ message: { content: 'Final answer' }, done: true }))
  })
  await collect(localReply({ mode: 'chat', input: [user('Hi')] }, new AbortController().signal, 'qwen3:4b'))
})

test('instruction-only models use their supported control even in Deep think', async t => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.endsWith('/api/show')) return Response.json({ thinking: { values: [false], default: false } })
    const body = JSON.parse(options.body)
    assert.equal(body.think, false)
    assert.match(body.messages[0].content, /Check assumptions/)
    return new Response(JSON.stringify({ message: { content: 'Final answer' }, done: true }))
  })
  await collect(localReply({ mode: 'deep', input: [user('Debug')] }, new AbortController().signal, 'qwen3:4b-instruct'))
})

test('connection errors, incomplete replies, and output limits remain visible', async t => {
  const stub = t.mock.method(globalThis, 'fetch', async () => { throw new Error('connection refused') })
  const reply = () => collect(localReply({ mode: 'chat', input: [user('Hi')] }, new AbortController().signal, 'qwen3:4b'))
  await assert.rejects(reply(), /could not reach Ollama/)
  stub.mock.mockImplementation(async url => url.endsWith('/api/show') ? Response.json({}) : new Response(JSON.stringify({ message: { content: 'Partial' } })))
  await assert.rejects(reply(), /disconnected/)
  stub.mock.mockImplementation(async url => url.endsWith('/api/show') ? Response.json({}) : new Response(JSON.stringify({ message: { content: 'Partial' }, done: true, done_reason: 'length' })))
  await assert.rejects(reply(), /length limit/)
})

test('health checks require the configured model to be downloaded', async t => {
  const stub = t.mock.method(globalThis, 'fetch', async () => Response.json({ models: [] }))
  assert.equal((await localHealth('qwen3:4b')).ready, false)
  stub.mock.mockImplementation(async () => Response.json({ models: [{ name: 'qwen3:4b' }] }))
  assert.equal((await localHealth('qwen3:4b')).ready, true)
})
