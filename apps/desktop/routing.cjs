// Effect programs such as JamesDSP or EasyEffects move every stream to their own output. That sent
// the headphones to the speakers. PipeWire leaves a stream alone when it carries this property.
const pin = 'node.dont-move=true'

function pinStreams(env=process.env,platform=process.platform) {
  if (platform!=='linux' || env.PULSE_PROP?.includes('node.dont-move')) return
  env.PULSE_PROP = [env.PULSE_PROP,pin].filter(Boolean).join(' ')
}
module.exports = {pinStreams}
