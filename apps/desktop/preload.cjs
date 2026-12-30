const {contextBridge, ipcRenderer, webUtils} = require('electron')

contextBridge.exposeInMainWorld('deckforge', {
  connections: {
    list:()=>ipcRenderer.invoke('connections:list'),
    add:provider=>ipcRenderer.invoke('connections:add',provider),
    remove:id=>ipcRenderer.invoke('connections:remove',id),
    call:(id,method,...args)=>ipcRenderer.invoke('connections:call',id,method,...args),
    onChange:callback=>{
      const listener = ()=>callback()
      ipcRenderer.on('connections:changed',listener)
      return ()=>{ipcRenderer.off('connections:changed',listener)}
    }
  },
  extensions: {
    list:()=>ipcRenderer.invoke('extensions:list'),
    install:kind=>ipcRenderer.invoke('extensions:install',kind),
    installFile:file=>ipcRenderer.invoke('extensions:installFile',webUtils.getPathForFile(file)),
    change:(id,action)=>ipcRenderer.invoke('extensions:change',id,action),
    run:(id,command,state)=>ipcRenderer.invoke('extensions:run',id,command,state),
    configure:(id,key,value)=>ipcRenderer.invoke('extensions:configure',id,key,value),
    template:id=>ipcRenderer.invoke('extensions:template',id),
    toolTemplate:()=>ipcRenderer.invoke('extensions:toolTemplate'),
    themeTemplate:id=>ipcRenderer.invoke('extensions:themeTemplate',id),
    save:(id,file)=>ipcRenderer.invoke('extensions:save',id,file),
    emit:(events,state)=>ipcRenderer.send('extensions:emit',events,state),
    onChange:callback=>{
      const listener = ()=>callback()
      ipcRenderer.on('extensions:changed',listener)
      return ()=>{ipcRenderer.off('extensions:changed',listener)}
    }
  },
  recording: {
    start:(rate,file)=>ipcRenderer.invoke('recording:start',rate,file),
    write:block=>ipcRenderer.send('recording:write',block),
    stop:()=>ipcRenderer.invoke('recording:stop'),
    mp3:()=>ipcRenderer.invoke('recording:mp3'),
    open:()=>ipcRenderer.invoke('recording:open'),
    onEnd:callback=>{
      const listener = (_,saved)=>callback(saved)
      ipcRenderer.on('recording:ended',listener)
      return ()=>{ipcRenderer.off('recording:ended',listener)}
    }
  },
  languages: () => ipcRenderer.invoke('extensions:languages'),
  onLanguages: callback => {
    const listener = ()=>callback()
    ipcRenderer.on('languages:changed',listener)
    return ()=>{ipcRenderer.off('languages:changed',listener)}
  },
  language: id => ipcRenderer.send('language',id),
  themes: () => ipcRenderer.invoke('extensions:themes'),
  onThemes: callback => {
    const listener = ()=>callback()
    ipcRenderer.on('themes:changed',listener)
    return ()=>{ipcRenderer.off('themes:changed',listener)}
  },
  theme: screen => ipcRenderer.send('theme',screen),
  metrics: () => ipcRenderer.invoke('metrics'),
  peaks: (index,id,seconds) => ipcRenderer.invoke('peaks',index,id,seconds),
  sound: (index,id,from) => ipcRenderer.invoke('sound',index,id,from),
  kept: () => ipcRenderer.invoke('library:kept'),
  keep: changes => ipcRenderer.invoke('library:keep',changes),
  snapshot: () => ipcRenderer.invoke('library:snapshot'),
  importFiles: files => ipcRenderer.invoke('library:import',files.map(file=>({
    path:webUtils.getPathForFile(file),size:file.size,modified:file.lastModified
  }))),
  cue: (id,slot,time) => ipcRenderer.invoke('library:cue',id,slot,time),
  tempo:(id,bpm)=>ipcRenderer.invoke('library:tempo',id,bpm),
  listen:on=>ipcRenderer.invoke('library:listen',on),
  playing:on=>ipcRenderer.invoke('library:playing',on),
  energy:(id,value)=>ipcRenderer.invoke('library:energy',id,value),
  grid:(id,bpm,offset,bar)=>ipcRenderer.invoke('library:grid',id,bpm,offset,bar),
  missing:()=>ipcRenderer.invoke('library:missing'),
  remove:ids=>ipcRenderer.invoke('library:remove',ids),
  locate:id=>ipcRenderer.invoke('library:locate',id),
  playlist: change => ipcRenderer.invoke('library:playlist',change),
  key:(id,key)=>ipcRenderer.invoke('library:key',id,key),
  history:()=>ipcRenderer.invoke('library:history'),
  played:play=>ipcRenderer.invoke('library:played',play),
  editHistory:(action,part)=>ipcRenderer.invoke('library:editHistory',action,part),
  guestKey:(id,key)=>ipcRenderer.invoke('library:guestKey',id,key),
  rate:(ids,rating)=>ipcRenderer.invoke('library:rate',ids,rating),
  tag:(ids,slot,on)=>ipcRenderer.invoke('library:tag',ids,slot,on),
  nameTag:(slot,name)=>ipcRenderer.invoke('library:nameTag',slot,name),
  measure:(key,facts,guest)=>ipcRenderer.invoke('library:measure',key,facts,guest),
  distant:scope=>ipcRenderer.invoke('library:distant',scope),
  survey:on=>ipcRenderer.invoke('library:survey',on),
  onSurvey:callback=>{
    const listener = (_,data)=>callback(data)
    ipcRenderer.on('library:survey',listener)
    return ()=>{ipcRenderer.off('library:survey',listener)}
  },
  checkup:on=>ipcRenderer.invoke('library:checkup',on),
  findings:()=>ipcRenderer.invoke('library:findings'),
  onCheckup:callback=>{
    const listener = (_,data)=>callback(data)
    ipcRenderer.on('library:checkup',listener)
    return ()=>{ipcRenderer.off('library:checkup',listener)}
  },
  importList:()=>ipcRenderer.invoke('library:importList'),
  importCollection:program=>ipcRenderer.invoke('library:importCollection',program),
  exportCollection:request=>ipcRenderer.invoke('library:exportCollection',request),
  exportList:id=>ipcRenderer.invoke('library:exportList',id),
  onUpdates: callback => {
    const listener = (_,data)=>callback(data)
    ipcRenderer.on('library:updates',listener)
    return ()=>{ipcRenderer.off('library:updates',listener)}
  },
  cancel: index => ipcRenderer.send('cancel', index)
})
