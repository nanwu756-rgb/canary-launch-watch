// Original soft synth cue. Write a mono f32 stream for FFmpeg.
import { writeFileSync } from 'node:fs'
export function score(seconds) {
  const sr = 44100, samples = new Float32Array(sr*seconds)
  function note(t, midi, len, vol) {
    const w = 2*Math.PI*440*2**((midi-69)/12)
    for(let i=0; i<len*sr && i+Math.round(t*sr)<samples.length;i++){
      const u = i/sr
      const env = (1-Math.exp(-60*u))*Math.exp(-4*u/len)*Math.min(1,12*(len-u))
      const x = w*u
      samples[i+Math.round(t*sr)] += vol*env*(Math.sin(x+.16*Math.sin(2*x))+.12*Math.sin(2.003*x)+.06*Math.sin(3*x))
    }
  }
  const chords=[[50,57,61,66,69,76],[45,52,61,64,71,73],[47,54,62,66,69,74],[43,50,59,62,69,71]]
  for(let bar=0;bar<seconds/4;bar++){
    const c=chords[bar%4]
    note(bar*4,c[0],4,.10)
    note(bar*4+.05,c[2],3,.055)
    note(bar*4+.1,c[3],3,.055)
    const line = [[4,5,4,2],[3,4,5,4],[5,3,2,4],[3,4,3,2]][bar%4]
    for (let j=0;j<4;j++) {
      const t=bar*4+[0,1.5,2,3.25][j]
      if (bar%8===5 && j>1) continue
      note(t,c[line[j]]+(bar%8<4?0:12),1.9,.061)
      note(t+.375,c[line[j]]+(bar%8<4?0:12),1.45,.014)
    }
  }
  for(let i=0;i<samples.length;i++) samples[i]*=Math.min(1,i/sr,(samples.length-i)/sr/2.3)
  writeFileSync('.local/canary.f32',Buffer.from(samples.buffer))
}
