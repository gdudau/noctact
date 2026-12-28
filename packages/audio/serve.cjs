// Answers the player with a file or with the part of it that was asked for.
function serve(blob,type,request) {
  const headers = {'Access-Control-Allow-Origin':'*','Cache-Control':'no-store'}
  const {size} = blob
  const range = request.headers.get('range')
  let start = 0, end = size-1
  if (range) {
    const parts = /^bytes=(\d*)-(\d*)$/.exec(range)
    if (!parts || (!parts[1] && !parts[2])) return new Response(null,{status:416})
    start = parts[1] ? Number(parts[1]) : Math.max(0,size-Number(parts[2]))
    if (parts[1] && parts[2]) end = Math.min(end,Number(parts[2]))
    if (start>end) return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}})
    headers['Content-Range'] = 'bytes '+start+'-'+end+'/'+size
  }
  headers['Content-Type'] = 'audio/'+type
  headers['Accept-Ranges'] = 'bytes'
  headers['Content-Length'] = String(end-start+1)
  return new Response(request.method==='HEAD' ? null : blob.slice(start,end+1),{status:range?206:200,headers})
}
module.exports = {serve}
