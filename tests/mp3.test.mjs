import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,readdir,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {record} from '../apps/desktop/tape.cjs'
import {available,options,valid} from '../apps/desktop/mp3File.cjs'
import {chosen,readTaping} from '../packages/recording/format.ts'
import {mp3Rate,mp3Weight,modes,qualities,readMp3} from '../packages/recording/mp3.ts'

const usual = {mode:'cbr',bitrate:320,quality:0,rate:0,joint:true}
const encoder = await available()
async function folder(t) {
  const path = await mkdtemp(join(tmpdir(),'deckforge-mp3-'))
  t.after(()=>rm(path,{recursive:true,force:true}))
  return path
}

test('fiecare opțiune din interfață este acceptată de procesul desktop',()=>{
  for (const {id:mode,bitrates} of modes) for (const rate of [0,32000,44100,48000]) {
    for (const bitrate of bitrates) assert.ok(valid(readMp3({mode,bitrate,rate})))
    if (mode==='vbr') for (const {id:quality} of qualities) assert.ok(valid(readMp3({mode,quality,rate})))
  }
  for (const wrong of [undefined,{},{...usual,mode:'toString'},{...usual,bitrate:'320k'},{...usual,rate:96000},{...usual,joint:1},{...usual,mode:'abr'}])
    assert.ok(!valid(wrong))
  assert.deepEqual(readMp3({mode:'abr',bitrate:320,joint:false}),{...usual,mode:'abr',bitrate:256,joint:false})
})

test('opțiunile devin argumente FFmpeg, iar frecvența mixului rămâne când MP3 o acceptă',()=>{
  const line = (patch,mix=48000)=>options({...usual,...patch},mix).join(' ')
  assert.match(line({}),/-b:a 320k -abr 0 .*-joint_stereo 1 -ar 48000$/)
  assert.match(line({mode:'abr',bitrate:192,joint:false}),/-b:a 192k -abr 1 .*-joint_stereo 0/)
  assert.match(line({mode:'vbr',quality:2,rate:44100}),/-q:a 2 .*-ar 44100$/)
  assert.match(line({},96000),/-ar 48000$/)
  assert.deepEqual([mp3Rate(44100),mp3Rate(96000)],[44100,48000])
  assert.deepEqual([mp3Weight(usual),mp3Weight({...usual,mode:'vbr'})],[144,110])
})

test('setările WAV din versiunea anterioară se păstrează',()=>{
  const old = readTaping({wav:{format:'float',bits:32,rate:44100}})
  assert.deepEqual(chosen(old),{type:'wav',format:'float',bits:32,rate:44100})
  assert.deepEqual(chosen(readTaping({type:'mp3'})),{type:'mp3',...usual})
  assert.equal(readTaping({type:'exe'}).type,'wav')
})

test('fără FFmpeg înregistrarea nu pornește și nu lasă un fișier gol',async t=>{
  const place = await folder(t)
  await assert.rejects(record(place,48000,{type:'mp3',...usual},{program:'ffmpeg-care-nu-exista'}),{code:'FFMPEG'})
  assert.deepEqual(await readdir(place),[])
})

test('fișierul MP3 are codarea, frecvența și durata cerute',{skip:!encoder},async t=>{
  const place = await folder(t)
  const samples = Float32Array.from({length:9600},(_,i)=>.4*Math.sin(2*Math.PI*440*Math.floor(i/2)/48000))
  await Promise.all([[{},48000,320000],[{mode:'vbr',quality:4,rate:44100},44100],[{mode:'abr',bitrate:128,rate:32000},32000]].map(async([patch,rate,bits],i)=>{
    const tape = await record(place,48000,{type:'mp3',...usual,...patch},{date:new Date(2026,0,1+i)})
    for (let n=0;n<30;n++) tape.write(samples)
    const saved = await tape.finish()
    assert.deepEqual([saved.problem,saved.seconds],[undefined,3])
    const {streams:[info],format} = JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',join(place,saved.name)],{encoding:'utf8'}))
    assert.deepEqual([info.codec_name,+info.sample_rate,info.channels],['mp3',rate,2])
    if (bits) assert.equal(+info.bit_rate,bits)
    assert.ok(Math.abs(+format.duration-3)<.1,format.duration)
    assert.equal(format.tags.title+'.mp3',saved.name)
  }))
})
