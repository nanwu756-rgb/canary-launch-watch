// SPDX-License-Identifier: GPL-3.0-only
const video=document.querySelector('video')
const chapters=[...document.querySelectorAll('button[data-time]')]
const status=document.querySelector('#playback')
const info=status.textContent
let loading,selection=0
// Pages can answer a byte range with the complete MP4. Chromium then
// reports a zero-length seekable window, even after playback starts.
// Probe only on chapter navigation. Use a full response as the media
// itself so an unseekable host needs just one fetch for all the jumps.
async function prepare(){
  const response=await fetch(video.querySelector('source').src,{
    headers:{Range:'bytes=0-0'},credentials:'omit'
  })
  if(response.status===206){
    await response.body?.cancel()
    return
  }
  if(response.status!==200||!response.headers.get('content-type')?.startsWith('video/mp4'))
    throw new Error('Film unavailable')
  const file=await response.blob()
  if(!file.size||file.size>25*1024*1024)throw new Error('Unexpected film size')
  // The document owns one object URL, released on unload.
  video.src=URL.createObjectURL(file)
}
for(const button of chapters)button.onclick=async()=>{
  const ticket=++selection
  const time=Number(button.dataset.time)
  video.focus({preventScroll:true})
  video.scrollIntoView({block:'center'})
  if(!video.seekable.length||video.seekable.end(video.seekable.length-1)<time){
    video.pause()
    status.textContent='Loading chapter '+button.querySelector('time').textContent+'…'
    try{
      loading??=prepare()
      await loading
    }catch{
      if(ticket!==selection)return
      loading=undefined
      status.textContent='Chapter unavailable. Retry, press Play, or download the MP4.'
      return
    }
  }
  if(ticket!==selection)return
  status.textContent=info
  video.currentTime=time
  try{await video.play()}catch{
    if(ticket===selection)status.textContent='Press Play to continue from the selected chapter.'
  }
}
video.onplaying=()=>{status.textContent=info}
let active
video.ontimeupdate=()=>{
  const next=chapters.findLast(b=>video.currentTime>=Number(b.dataset.time))
  if(active===next)return
  active?.removeAttribute('aria-current')
  next?.setAttribute('aria-current','true')
  active=next
}
