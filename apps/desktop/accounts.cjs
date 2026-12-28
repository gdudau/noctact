const {randomUUID} = require('node:crypto')
const {readFileSync,renameSync,rmSync,writeFileSync} = require('node:fs')

// Address and user are readable. The token is stored only when the system can encrypt it.
function accounts(file,vault) {
  // A sign-out while the token is being encrypted must win over the pending save.
  let revision = 0
  let unreadable = false
  function read() {
    try {return JSON.parse(readFileSync(file,'utf8'))??{}}
    catch {return {}}
  }
  function write(data) {
    writeFileSync(file+'.tmp',JSON.stringify(data),{mode:0o600})
    renameSync(file+'.tmp',file)
  }
  function device() {
    const data = read()
    if (typeof data.device==='string') return data.device
    const id = randomUUID()
    write({...data,device:id})
    return id
  }
  async function save({server,user,userId,token,refresh,...known},remember) {
    const {label,auto,identity,away} = known
    const data = {device:device(),server,user,label,auto}
    const started = ++revision
    const secret = remember && await seal(token,refresh)
    if (started!==revision) return false
    if (secret) Object.assign(data,{userId,identity,away,...secret})
    unreadable = false
    write(data)
    return !!secret
  }
  async function seal(token,refresh) {
    try {
      if (!await vault.available()) return
      return {token:await vault.encrypt(token),...(refresh && {refresh:await vault.encrypt(refresh)})}
    } catch { /* Without encryption the session lasts until the application closes. */ }
  }
  // What is known without opening the keyring.
  function load() {
    const {device:_,token,refresh:__,...known} = read()
    return {...known,saved:!!token && !unreadable}
  }
  // The only place where the token is decrypted.
  async function unlock() {
    const {device:_,token,refresh,...known} = read()
    if (!token) return known
    const started = revision
    try {
      const main = await vault.decrypt(token)
      const spare = refresh && await vault.decrypt(refresh)
      if (started!==revision) return {}
      unreadable = false
      if (main.stale || spare?.stale) {
        const secret = await seal(main.text,spare?.text)
        if (secret && started===revision) write({...read(),...secret})
      }
      return {...known,token:main.text,...(spare && {refresh:spare.text})}
    } catch {
      // The keyring changed. Ask for a new sign-in.
      unreadable = true
      return known
    }
  }
  const drop = ()=>{
    revision++
    const {device,server,user,label,auto} = read()
    write({device,server,user,label,auto})
  }
  const forget = ()=>{
    revision++
    write({device:device()})
  }
  const erase = ()=>{
    revision++
    rmSync(file,{force:true})
  }
  return {device,save,load,unlock,drop,forget,erase}
}

function systemVault(safeStorage,platform=process.platform) {
  const linux = platform==='linux'
  // Linux marks with v10 what is encrypted with a key that everyone knows.
  const weak = data=>linux && data.subarray(0,3).toString()==='v10'
  return {
    // basic_text is plain obfuscation, so the token would not be protected.
    async available() {
      if (linux && safeStorage.getSelectedStorageBackend()==='basic_text') return false
      return await safeStorage.isAsyncEncryptionAvailable() || safeStorage.isEncryptionAvailable()
    },
    async encrypt(text) {
      let data
      try {data = await safeStorage.encryptStringAsync(text)}
      catch { /* The older method may still reach the keyring. */ }
      if (!data || weak(data)) data = safeStorage.encryptString(text)
      if (weak(data)) throw Error('UNPROTECTED')
      return data.toString('base64')
    },
    // The synchronous call is deprecated. It stays only for tokens that the new one cannot read.
    async decrypt(text) {
      const data = Buffer.from(text,'base64')
      try {
        const {result,shouldReEncrypt} = await safeStorage.decryptStringAsync(data)
        return {text:result,stale:shouldReEncrypt}
      } catch {
        return {text:safeStorage.decryptString(data),stale:true}
      }
    }
  }
}
module.exports = {accounts,systemVault}
