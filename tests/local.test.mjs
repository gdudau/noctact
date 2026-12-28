import { test } from 'node:test'
import assert from 'node:assert/strict'
import { importTracks } from '../packages/sources/local.ts'

test('biblioteca exclude fișierele străine și duplicatele',()=>{
  const song = new File(['abc'],'Test.MP3')
  const other = new File(['abc'],'Test.txt')
  const list = importTracks([song, other],[])
  assert.equal(list.length,1)
  assert.equal(list[0].name,'Test')
  assert.equal(importTracks([song],list).length,1)
  assert.equal(importTracks([new File(['xyz'],'B.flac')],list).length,2)
})
