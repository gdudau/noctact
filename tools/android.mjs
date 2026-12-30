// Face aplicația Android (APK), fără Gradle.
//   npm run pack:android                 release/NOCTACT-<versiune>-android.apk
//   npm run pack:android -- --probă      o variantă care se poate inspecta, doar pentru teste
import { execFileSync, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../',import.meta.url))
const app = join(root,'apps/android'), work = join(root,'node_modules/.cache/noctact-android')
const trial = process.argv.slice(2).some(arg=>arg.startsWith('--prob'))
const {version} = JSON.parse(readFileSync(join(root,'package.json'),'utf8'))

const run = (program,...args)=>execFileSync(program,args,{cwd:root,stdio:['ignore','inherit','inherit']})
// Comanda javac din PATH poate fi mai veche decât java, deci uneltele se iau din același loc cu java.
const settings = spawnSync('java',['-XshowSettings:properties','-version'],{encoding:'utf8'}).stderr??''
const java = name=>join(process.env.JAVA_HOME ?? /java\.home = (.+)/.exec(settings)?.[1]?.trim() ?? '','bin',name)
const newest = folder=>readdirSync(folder).filter(name=>/^[\d.]+$|^android-\d+$/.test(name))
  .sort((a,b)=>a.localeCompare(b,'en',{numeric:true})).at(-1)
const all = (folder,end)=>readdirSync(folder,{recursive:true}).filter(name=>name.endsWith(end)).map(name=>join(folder,name))

// 0.42.1 devine 4201. Android acceptă o actualizare doar dacă numărul crește.
export const code = text=>text.split('.').reduce((sum,part)=>sum*100+Number(part),0)

// Cheia stă în afara proiectului. Fără ea nu se mai pot face actualizări pentru aplicația deja instalată.
function key() {
  const file = process.env.NOCTACT_KEYSTORE ?? join(homedir(),'.config/noctact/android.p12'), secret = file+'.password'
  if (existsSync(file)) return {file,secret}
  mkdirSync(dirname(file),{recursive:true,mode:0o700})
  writeFileSync(secret,randomBytes(24).toString('hex'),{mode:0o600,flag:'wx'})
  run(java('keytool'),'-genkeypair','-storetype','PKCS12','-keystore',file,'-storepass:file',secret,'-alias','noctact',
    '-keyalg','RSA','-keysize','3072','-validity','10950','-dname','CN=NOCTACT')
  chmodSync(file,0o600)
  console.log('\nCheie nouă de semnare: '+file+'\nPăstrează o copie a ei și a fișierului .password.\n')
  return {file,secret}
}

function build() {
  const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT
  if (!sdk || !existsSync(sdk)) throw Error('Setează ANDROID_HOME la directorul Android SDK.')
  const tools = join(sdk,'build-tools',newest(join(sdk,'build-tools')))
  const system = join(sdk,'platforms',newest(join(sdk,'platforms')),'android.jar')
  rmSync(work,{recursive:true,force:true})
  for (const name of ['assets','java','classes','dex']) mkdirSync(join(work,name),{recursive:true})
  mkdirSync(join(root,'release'),{recursive:true})
  run(process.execPath,join(root,'node_modules/vite/bin/vite.js'),'build','--config',join(app,'vite.config.mjs'),'--logLevel','warn')
  cpSync(join(work,'www'),join(work,'assets/www'),{recursive:true})
  cpSync(join(root,'LICENSE'),join(work,'assets/LICENSE'))
  cpSync(join(app,'licenses'),join(work,'assets/licenses'),{recursive:true})
  const bare = join(work,'bare.apk'), aligned = join(work,'aligned.apk')
  run(join(tools,'aapt2'),'compile','--dir',join(app,'res'),'-o',join(work,'res.zip'))
  run(join(tools,'aapt2'),'link','-o',bare,'-I',system,'--manifest',join(app,'AndroidManifest.xml'),'--java',join(work,'java'),
    '--version-name',version,'--version-code',String(code(version)),'-A',join(work,'assets'),...(trial ? ['--debug-mode'] : []),join(work,'res.zip'))
  run(java('javac'),'--release','17','-Xlint:-options','-classpath',system,'-d',join(work,'classes'),...all(join(app,'java'),'.java'),...all(join(work,'java'),'.java'))
  run(join(tools,'d8'),'--release','--min-api','30','--lib',system,'--output',join(work,'dex'),...all(join(work,'classes'),'.class'))
  run(java('jar'),'--update','--file',bare,'-C',join(work,'dex'),'classes.dex')
  run(join(tools,'zipalign'),'-f','4',bare,aligned)
  const {file,secret} = key()
  const target = join(root,'release',`NOCTACT-${version}-android${trial ? '-proba' : ''}.apk`)
  run(join(tools,'apksigner'),'sign','--ks',file,'--ks-pass','file:'+secret,'--v4-signing-enabled','false','--out',target,aligned)
  console.log(target)
}
if (process.argv[1]===fileURLToPath(import.meta.url)) build()
