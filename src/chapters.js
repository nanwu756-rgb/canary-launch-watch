// SPDX-License-Identifier: GPL-3.0-only
const video=document.querySelector('video')
const chapters=[...document.querySelectorAll('button[data-time]')]
for(const button of chapters)button.onclick=()=>{
  video.currentTime=Number(button.dataset.time)
  video.focus({preventScroll:true})
  video.scrollIntoView({block:'center'})
  video.play().catch(()=>{/* native controls remain available */})
}
let active
video.ontimeupdate=()=>{
  const next=chapters.findLast(b=>video.currentTime>=Number(b.dataset.time))
  if(active===next)return
  active?.removeAttribute('aria-current')
  next?.setAttribute('aria-current','true')
  active=next
}
