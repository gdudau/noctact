export type Song = Readonly<{title:string,artist:string|null,album:string|null,key:string|null}>
// bpm and rate need decks:read. The rest needs decks:track.
export type Deck = {
  bpm:number|null,rate:number,
  playing:boolean,position:number,duration:number|null,track:Song|null
}
export type Mixer = {crossfader:number,volumes:[number,number],master:number}
export type Summary = Readonly<{
  tracks:number
  timed:number
  seconds:number
  playlists:number
  cues:number
}>
export type LibraryTrack = Readonly<{
  id:string,title:string,artist:string|null,album:string|null,
  bpm:number|null,key:string|null,duration:number|null
}>

// The translated text from "translations" in the manifest, or the text itself. {name} is replaced from values.
export type Translate = (text:string,values?:Record<string,string|number>)=>string

// SDK 1: one process per command, data read when the command starts.
export interface DeckForge {
  readonly decks?: readonly [Pick<Deck,'bpm'|'rate'>,Pick<Deck,'bpm'|'rate'>]
  readonly library?: Summary
  register(command:string,handler:()=>string):void
  tr:Translate
}

// SDK 2: every handler receives fresh data. Fields without permission are missing.
export type Values = Readonly<Record<string,number|string|boolean>>
export type Context = Readonly<{settings?:Values,decks?:readonly [Partial<Deck>,Partial<Deck>],mixer?:Readonly<Mixer>}>
export type CommandContext = Context & Readonly<{library?:Summary,tracks?:readonly LibraryTrack[]}>
export type DeckEvent = 'deck.load'|'deck.play'|'deck.pause'|'deck.tempo'
export type EventName = DeckEvent|'mixer.change'
// track is an id from tracks and needs tracks:offer. save needs file:save.
export type Item = {text:string,detail?:string,track?:string}
export type SavedFile = {name:string,text:string}
export type Action = {title:string,command:string,save?:undefined}|{title:string,save:SavedFile,command?:undefined}
// Needs mixer:control and works only in the answer to a command. ms is at most 120000.
export type Move = {crossfader:number,ms:number,stop?:undefined}|{stop:true}
export type Result = {text?:string,items?:Item[],actions?:Action[],mixer?:Move}
export interface DeckForge2 {
  register(command:string,handler:(context:CommandContext)=>string|Result):void
  on(name:DeckEvent,handler:(deck:Partial<Deck>&{deck:'A'|'B'},context:Context)=>void):void
  on(name:'mixer.change',handler:(mixer:Mixer,context:Context)=>void):void
  // Its context holds only the settings.
  on(name:'settings.change',handler:(values:Values,context:Context)=>void):void
  // The language changed. A list that stays on screen can be shown again.
  on(name:'language.change',handler:()=>void):void
  show(content:string|Result):void
  tr:Translate
}

// A connection (kind "source") describes requests and the application performs them.
// token, password and refresh are marks. They become real only in headers and in json.
export type Request = {path?:string,url?:string,method?:'GET'|'POST'|'DELETE',query?:Record<string,string>|[string,string][],
  headers?:Record<string,string>,json?:unknown,optional?:boolean,timeout?:number}
export type Answer = {ok:boolean,status:number,data:any}
export type Step = {open:string,message:string}|{wait:number}|{choose:{title:string,detail?:string}[],message:string}
export type SourceAccount = {server?:string,userId:string,user:string,token:string,refresh?:string,identity?:string,label?:string}
export type SourceTrack = {id:string,name:string,artist?:string,album?:string,duration?:number,size?:number,format?:string,
  bitrate?:number,year?:number,genres?:string,audio:{path:string,headers?:Record<string,string>}}
type Failure = {error:string,expired?:boolean}
type Operation<Input,Output> = (input:Input&{device:string,version:string})=>Generator<Request|Request[]|Step,Output|Failure,any>
type With<Input={}> = Input&{account:SourceAccount}
export interface Source {
  login:Operation<{server:string,user:string,password:string},SourceAccount>
  resume:Operation<With,SourceAccount>
  list:Operation<With<{query:string,offset:number,limit:number,order:{field:string,desc:boolean}|null}>,{items:SourceTrack[],total?:number}>
  recall:Operation<With<{ids:string[]}>,{items:SourceTrack[]}>
  playlists?:Operation<With<{id:string}>,{id:string,name:string}[]>
  logout:Operation<With,boolean>
}
export interface DeckForgeSource {source(operations:Source):void,tr:Translate}
export type SourceInfo = {provider:string,orders:string[],features:string[],hosts:string[],open:string[],
  login:{server:'required'|'optional'|'none',user:boolean,password:boolean}}

export type Permission = 'decks:read'|'decks:track'|'library:stats'|'library:read'|'mixer:read'|'tracks:offer'|'file:save'|'mixer:control'
export type Setting = {id:string,title:string}&(
  {type:'number',value:number,min:number,max:number,step:number}|{type:'toggle',value:boolean}|
  {type:'text',value:string}|{type:'choice',value:string,options:{value:string,title:string}[]})
// What the interface receives after the host checked the answer. Null means nothing to show.
export type Shown = {text:string,items:Item[],actions:Action[],mixer?:Move}|null
export type Kind = 'tool'|'source'|'language'|'theme'
export type Extension = {
  id:string
  kind:Kind
  source?:SourceInfo
  // How much of the interface a language pack translates.
  language?:{code:string,done:number,total:number,unknown:number}
  // What a theme changes, and the texts that are hard to read in it.
  theme?:{base:'dark'|'light',changed:number,total:number,weak:{text:string,back:string,ratio:number}[]}
  name:string
  version:string
  description:string
  commands:{id:string,title:string}[]
  permissions:Permission[]
  events:EventName[]
  settings:Setting[]
  background:boolean
  enabled:boolean
  bundled:boolean
  running:boolean
  shown:Shown
  problem:string
  // Installed, but unreadable by this version. It can only be removed.
  broken?:boolean
}
// The interface keeps the id to recognise a new track. The host does not pass it on.
export type State = {decks:(Deck&{id?:string})[],mixer:Mixer}
export interface ExtensionBridge {
  list():Promise<Extension[]>
  // From an archive or from a folder. The person chooses it in a window of the system.
  install(kind:'zip'|'folder'):Promise<Extension[]>
  // The same for an archive or a folder dropped on the page.
  installFile(file:File):Promise<Extension[]>
  change(id:string,action:'enable'|'disable'|'remove'|'restart'):Promise<Extension[]>
  run(id:string,command:string,state:State):Promise<Shown>
  configure(id:string,key:string,value:Setting['value']):Promise<Extension[]>
  // Writes the files for a translator and returns their folder.
  template(id?:string):Promise<string|null>
  // The same for a new extension with code.
  toolTemplate():Promise<string|null>
  // The same for a theme, starting from the colours of another one.
  themeTemplate(id:string):Promise<string|null>
  save(id:string,file:SavedFile):Promise<string|null>
  emit(events:{name:EventName,side?:number}[],state:State):void
  onChange(listener:()=>void):()=>void
}
