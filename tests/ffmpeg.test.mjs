import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const { program } = createRequire(import.meta.url)('../apps/desktop/ffmpeg.cjs')

test('FFmpeg din instalator are prioritate, altfel se folosește cel din sistem',t=>{
  const folder = mkdtempSync(join(tmpdir(),'deckforge-'))
  t.after(()=>rmSync(folder,{recursive:true}))
  assert.equal(program('ffmpeg',folder),'ffmpeg')
  assert.equal(program('ffprobe',undefined),'ffprobe')
  mkdirSync(join(folder,'ffmpeg'))
  writeFileSync(join(folder,'ffmpeg','ffmpeg.exe'),'')
  assert.equal(program('ffmpeg',folder),join(folder,'ffmpeg','ffmpeg.exe'))
})
