# Conexiuni NOCTACT

O conexiune aduce muzică de pe un serviciu, de exemplu un server personal. Extensia descrie cererile, iar NOCTACT le trimite.
Extensia nu are rețea și nu vede parola, tokenul sau sunetul. Exemple complete: extensions/jellyfin și extensions/plex.

## Manifest

```json
{
  "apiVersion": 2, "kind": "source", "id": "ana.muzica", "name": "Muzica Anei", "version": "1.0.0",
  "description": "Redă muzica de pe serverul Anei.", "main": "index.js",
  "source": {
    "orders": ["name", "artist"],
    "features": ["related", "playlists"],
    "hosts": ["cont.exemplu.ro", "*.exemplu.ro"],
    "open": ["cont.exemplu.ro"],
    "login": {"server": "required", "user": true, "password": true}
  }
}
```

| Câmp | Conținut |
| --- | --- |
| name | Cel mult 30 de caractere. Devine numele paginii din Setări. |
| orders | Sortările pe care le face serverul: name, artist, album, duration |
| features | related pentru fila Remixuri, playlists pentru fila Metadate |
| hosts | Cel mult opt domenii HTTPS, în afara serverului scris de utilizator. `*.` înseamnă orice subdomeniu. |
| open | Domeniile paginilor care se pot deschide în browser la conectare |
| login | Câmpurile formularului. server este required, optional sau none. Parola cere server required. |

permissions, commands, events, settings și background lipsesc. Id-ul rămâne neschimbat la actualizare, pentru că notele și conturile depind de el.

## Operații

```js
const source = {
  *login({user,password}) {
    const data = yield {path:'/login',method:'POST',json:{user,password}}
    return {userId:data.id,user,token:data.accessToken}
  },
  *resume({account}) {
    yield {path:'/me',headers:{Authorization:'Bearer '+account.token}}
    return account
  },
  *list({account,query,offset,limit,order}) {
    const headers = {Authorization:'Bearer '+account.token}
    const data = yield {path:'/tracks',query:{q:query,from:String(offset),count:String(limit)},headers}
    return {total:data.total,items:data.tracks.map(({id,title,artist,seconds})=>
      ({id,name:title,artist,duration:seconds,audio:{path:'/audio/'+id,headers}}))}
  },
  *recall({account,ids}) {return {items:[]}},
  *logout({account}) {return true}
}
function activate(sdk) {sdk.source(source)}
```

Fiecare operație este o funcție generator. `yield` trimite o cerere și primește răspunsul JSON. Operațiile primesc și device, un id stabil al contului, și version, versiunea NOCTACT.

| Operație | Primește | Întoarce |
| --- | --- | --- |
| login | server, user, password | userId, user, token și, opțional, server, refresh, identity, label |
| resume | account | același cont, eventual cu altă adresă sau alt token |
| list | account, query, offset, limit, order | items și total |
| recall | account, ids (cel mult 100) | items, pentru sesiunea restaurată |
| playlists | account, id | o listă de {id, name} care conțin piesa |
| logout | account | true dacă serverul a închis sesiunea |

- O piesă are id, name și audio, plus opțional artist, album, duration în secunde, size în octeți, format, bitrate, year și genres.
- cover este opțional: `{path,headers}` pentru coperta piesei sau a albumului, de pe serverul contului. NOCTACT acceptă JPEG, PNG, WebP, GIF și AVIF, cel mult 2 MiB. Cere o variantă mică, de circa 240 px.
- `{error:'text'}` arată un mesaj. Cu `expired:true`, utilizatorul trebuie să se conecteze din nou.
- identity este un id stabil al serverului. Fără el, notele depind de adresa serverului.
- refresh este un token al contului, primit de la un domeniu din hosts, cu care resume poate cere alt token.
- Extensia nu păstrează stare între operații. Același proces servește toate conturile și se închide după un minut fără cereri.

## Cereri

- path pleacă de la adresa serverului și nu poate ieși de sub ea. url este o adresă HTTPS completă, din hosts.
- method este GET, POST sau DELETE. query este un obiect sau o listă de perechi. headers și json sunt opționale.
- timeout este în milisecunde, cel mult 15000.
- `optional:true` întoarce {ok, status, data} în loc să oprească operația la eroare. status este 0 dacă serverul nu răspunde.
- O listă de cel mult 16 cereri se execută în paralel și întoarce lista răspunsurilor.
- Răspunsul are cel mult 4 MiB. Redirecționările sunt refuzate.

Doar în login se pot cere și pași de la utilizator:

- `{open:adresă,message}` deschide o pagină în browser;
- `{wait:ms}` așteaptă, între 250 și 10000 ms;
- `{choose:[{title,detail}],message}` întoarce indexul ales.

Conectarea durează cel mult cinci minute.

## Secrete

password, token și refresh sunt marcaje, nu valori reale. Pune-le în headers sau în json, iar NOCTACT le înlocuiește la trimitere.
În răspunsuri, orice câmp al cărui nume se termină în token, password sau secret devine marcaj.
Un secret al serverului personal nu poate fi trimis la domeniile din hosts. Un secret nu poate fi pus în adresă, deci serviciile care cer parola sau cheia în adresă nu sunt acceptate încă.
Un câmp secret cu alt nume ajunge neascuns la extensie. Activează exclusiv conexiuni de încredere.
