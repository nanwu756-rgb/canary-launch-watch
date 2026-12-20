// SPDX-License-Identifier: GPL-3.0-only
import { loadArtifacts } from './artifacts.js'
import { simulate } from './signal-round.js'
self.onmessage=async({data})=>{
  try {
    const files=await loadArtifacts(async name=>{
      const response=await fetch('/'+name,{credentials:'omit',mode:'same-origin',redirect:'error'})
      if(!response.ok)throw Error()
      return new Uint8Array(await response.arrayBuffer())
    })
    const result=await simulate(data,files,step=>self.postMessage({step}))
    self.postMessage({result})
  }catch{self.postMessage({error:true})}
  finally{self.close()}
}
