import { test } from 'node:test'
import assert from 'node:assert/strict'
import { settle } from '../packages/audio/settle.mjs'

function player() {
  return Object.assign(new EventTarget(),{defaultPlaybackRate:.98,playbackRate:.98})
}

test('corecția scurtă revine la tempoul ales, chiar dacă acesta se schimbă',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const media = player()
  settle(media,()=>.0245)
  t.mock.timers.tick(250)
  assert.ok(Math.abs(media.playbackRate-.98*1.05)<1e-9)
  media.defaultPlaybackRate = 1.02
  t.mock.timers.tick(500)
  assert.equal(media.playbackRate,1.02)
})

test('pauza sau navigarea opresc imediat corecția',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  for (const name of ['pause','seeking','emptied']) {
    const media = player()
    settle(media,()=>-.05)
    t.mock.timers.tick(250)
    assert.ok(media.playbackRate<.98)
    media.dispatchEvent(new Event(name))
    assert.equal(media.playbackRate,.98)
  }
})

test('diferențele neglijabile, prea mari sau necunoscute nu schimbă viteza',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  for (const error of [.001,.4,NaN]) {
    const media = player()
    settle(media,()=>error)
    t.mock.timers.tick(250)
    assert.equal(media.playbackRate,.98)
  }
})

test('la viteza naturală cu key lock corecția nu schimbă viteza',async()=>{
  const {settle} = await import('../packages/audio/settle.mjs')
  for (const [error,moved] of [[.008,0],[.03,.03]]) {
    const media = Object.assign(new EventTarget(),{defaultPlaybackRate:1,playbackRate:1,preservesPitch:true,currentTime:5})
    settle(media,()=>error)
    await new Promise(done=>setTimeout(done,300))
    assert.equal(media.playbackRate,1)
    assert.ok(Math.abs(media.currentTime-5-moved)<1e-9)
  }
})
