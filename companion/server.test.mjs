import { test } from 'node:test'
import assert from 'node:assert/strict'
import { allowed, routeModel, edgeTarget, run, lines } from './server.ts'
import { health, validSample } from '../src/lib/telemetry.ts'

const task = {
  goal: 'Check UI health',
  document: '',
  context: '',
  health: 'healthy',
  model: 'Auto',
}
test('route only to installed models', () => {
  const models = ['qwen', 'llava', 'coder']
  assert.equal(routeModel(models, 'Auto', 'debug code'), 'coder')
  assert.equal(routeModel(models, 'Auto', 'inspect Edge'), 'llava')
  assert.equal(routeModel(models, 'unknown', 'hi'), undefined)
})
test('desktop tools are not offered without an explicit target', () => {
  assert.deepEqual(allowed(task), ['ui_health'])
  assert.deepEqual(allowed({ ...task, goal: 'Open Notepad' }), ['ui_health', 'open_notepad'])
  assert.throws(() => edgeTarget('open http://example.org'))
  assert.throws(() => edgeTarget('https://localhost/'))
  assert.throws(() => edgeTarget('https://127.0.0.1/'))
  assert.equal(edgeTarget('Inspect https://example.org/docs').pathname, '/docs')
})
test('NDJSON handles partial UTF-8 and a final unterminated line', async () => {
  const bytes = Buffer.from('{"message":{"content":"é"}}\n{"done":true}')
  const stream = new ReadableStream({
    start(c) {
      for (const byte of bytes) c.enqueue(Uint8Array.of(byte))
      c.close()
    },
  })
  const chunks = await Array.fromAsync(lines(stream))
  assert.equal(chunks[0].message.content, 'é')
  assert.equal(chunks[1].done, true)
})
test('tool results are fed into the next round; thinking text is not emitted', async (t) => {
  let round = 0
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.endsWith('/tags')) return Response.json({ models: [{ name: 'qwen' }] })
    const data = JSON.parse(options.body)
    if (round++ === 0)
      return Response.json({
        message: {
          thinking: 'private',
          tool_calls: [{ function: { name: 'ui_health', arguments: {} } }],
        },
        done: true,
      })
    assert.equal(data.messages.at(-1).content, 'healthy')
    return new Response('{"message":{"content":"OK"}}\n{"done":true}\n')
  })
  const out = []
  await run(task, new AbortController().signal, (event) => out.push(event))
  assert.deepEqual(out.at(-1), { done: true, tools: ['ui_health'] })
  assert.equal(out.at(-2).text, 'OK')
  assert.ok(!JSON.stringify(out).includes('private'))
})
test('unknown tools, repeated calls and truncated responses fail closed', async (t) => {
  let reply
  t.mock.method(globalThis, 'fetch', async (url) =>
    url.endsWith('/tags') ? Response.json({ models: [{ name: 'qwen' }] }) : Response.json(reply),
  )
  for (const name of ['unknown', 'ui_health', 'open_notepad']) {
    reply = { message: { tool_calls: [{ function: { name, arguments: {} } }] }, done: true }
    await assert.rejects(
      run(task, new AbortController().signal, () => {}),
      /Unapproved/,
    )
  }
  reply = { message: { content: 'partial' } }
  await assert.rejects(
    run(task, new AbortController().signal, () => {}),
    /Incomplete/,
  )
})
export const sample = {
  fps: 60,
  draw: 4,
  particles: 1600,
  blank: false,
  reduced: false,
  phase: 'Ready',
  confidence: 100,
  tool: 'None',
  ghost: false,
  heap: null,
  gestureMs: null,
  detections: 0,
  attempts: 0,
  actions: 0,
  errors: 0,
  events: 5,
  chunks: 0,
  stalls: 0,
  pinches: 0,
  candidates: 0,
}
test('monitor accepts metrics only and flags projection degradation', () => {
  assert.ok(validSample(sample))
  assert.ok(!validSample({ ...sample, prompt: 'secret' }))
  assert.ok(!validSample({ ...sample, phase: 'not allowed' }))
  assert.ok(!validSample({ ...sample, confidence: 101 }))
  assert.ok(!validSample({ ...sample, pinches: 1 }))
  assert.equal(health({ ...sample, blank: true }), 'Check projection')
  assert.equal(health({ ...sample, fps: 20 }), 'Low frame rate')
  assert.equal(health({ ...sample, fps: 12, reduced: true }), 'Healthy')
})
