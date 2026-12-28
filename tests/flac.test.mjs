import { test } from 'node:test'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import analyzer from '../apps/desktop/analyze.cjs'

test('analiză FLAC cu semnal de test între două secunde de liniște', async t=>{
  const dir = mkdtempSync(join(tmpdir(),'deckforge-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const file = join(dir,'semnal test.flac')
  const result = spawnSync('ffmpeg',['-v','error','-f','lavfi','-i',
    'sine=frequency=600:duration=1','-af','adelay=1000,apad=pad_dur=1',file])
  if (result.error?.code==='ENOENT') return t.skip('FFmpeg indisponibil')
  assert.equal(result.status,0,result.stderr?.toString())
  const {peaks,bands,level} = await analyzer.analyze(file,3,new AbortController().signal)
  assert.equal(peaks.length,360)
  assert.equal(bands.length,1080)
  assert.equal(bands[180*3+1],255)
  assert.equal(peaks[50],0)
  assert.ok(peaks[180]>10)
  assert.equal(peaks[300],0)
  assert.ok(level.loudness<-15 && level.loudness>-30,String(level.loudness))
  assert.ok(Math.abs(level.peak+18)<1,String(level.peak))
})
