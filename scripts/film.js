// SPDX-License-Identifier: GPL-3.0-only
// Self-hosted film and keyboard-accessible chapter transcript. Reuse the
// recorder's timeline so the page and caption tracks cannot silently diverge.
import {readFile,writeFile,copyFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {scenes} from './scenes.js'

const timing=sec=>new Date(1000*sec).toISOString().slice(11,19)
const esc=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export async function film(out){
  for(const [lang,j] of [['en',1],['zh',2]]){
    const subtitles=scenes.map((s,i)=>[i+1,timing(i*8)+',000 --> '+timing((i+1)*8)+',000',s[j]+'\n'].join('\n')).join('\n')
    assert.equal(await readFile('demo/Canary.'+lang+'.srt','utf8'),subtitles,'Rebuild the subtitles and video together')
    await writeFile(out+'/Canary.'+lang+'.vtt','WEBVTT\n\n'+subtitles.replace(/,(?=000\b)/g,'.'))
  }
  await copyFile('demo/Canary.mp4',out+'/Canary.mp4')
  await copyFile('src/chapters.js',out+'/assets/chapters.js')
  await writeFile(out+'/film.html',`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer"><link rel="icon" href="/canary.svg">
<title>Canary · Four reports, three public decision proofs</title>
<meta name="description" content="A 2 minute 48 second walkthrough of a private community report on BSC testnet.">
<meta property="og:title" content="Canary · Four reports, three public decision proofs">
<meta property="og:image" content="/poster.png">
<style>
*{box-sizing:border-box}body{margin:0;background:#f8f9f5;color:#182b23;font:16px/1.45 system-ui,sans-serif}a{color:#195239;text-underline-offset:3px}header,main,footer{width:min(92%,1090px);margin:auto}header,nav,header a,footer{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap}header{padding:20px 0}header a{text-decoration:none;color:inherit;font-weight:700}header a:first-child{font-size:25px;letter-spacing:-1px;gap:8px}header a:last-child{font-size:14px;background:#ffdf5d;padding:10px 15px;border-radius:11px}
h1{font-size:clamp(30px,4vw,45px);line-height:1.08;letter-spacing:-.052em;margin:10px 0}h2{font-size:25px;margin:30px 0 5px;letter-spacing:-.03em}p{color:#51635a;margin:10px 0 18px}
video{display:block;width:100%;aspect-ratio:16/9;background:#142c23;border-radius:18px;object-fit:contain;scroll-margin-top:16px}
nav,footer{font-size:14px;margin:14px auto;gap:12px}strong{font-size:13px;color:#22614a;letter-spacing:.1em}
ol{margin:0;padding:0;list-style:none}li{display:grid;grid-template-columns:minmax(0,30%) 1fr;align-items:baseline;gap:18px;border-top:1px solid #d9e2d9;padding:16px 0}button{font:inherit;font-weight:680;background:none;border:none;text-align:left;padding:2px;color:#184e3b;cursor:pointer}time{font:600 13px monospace;display:inline-block;margin-right:10px;background:#fce99d;padding:4px 6px;border-radius:6px}button:hover{text-decoration:underline}button[aria-current=true] time{background:#1a402f;color:#fff}button:focus-visible,a:focus-visible{outline:3px solid #1778ba}
@media(max-width:780px){li{grid-template-columns:1fr;gap:5px}header a:last-child{padding:9px;font-size:13px}header a:first-child{font-size:22px}p{font-size:15px}nav{justify-content:start}video{border-radius:10px}}
</style></head>
<body><header><a href="/"><img src="/canary.svg" width="37" height="37" alt="">Canary</a><a href="/">Try the demo ↗</a></header>
<main><strong>FOUR.MEME　 /　 BSC TESTNET　 ·　 2:48</strong>
<h1>Four reports, three public decision proofs</h1>
<p>A real testnet launch. Five simulated choices under one operator. See what stays inside the group and what anyone can verify.</p>
<video controls playsinline preload="none" poster="/poster.png" aria-label="Canary walkthrough with English on-screen text and instrumental music">
<source src="/Canary.mp4" type="video/mp4">
<track kind="captions" src="/Canary.en.vtt" srclang="en" label="English">
<track kind="captions" src="/Canary.zh.vtt" srclang="zh" label="简体中文">
</video>
<nav aria-label="Video resources"><span id="playback" role="status">On-screen English · Optional English and Chinese captions · Music only</span><a href="/Canary.mp4" download>Download MP4 ↓</a></nav>
<h2>Jump to a chapter</h2><p>Choose a timestamp to play that part. The walkthrough condenses local processing time.</p>
<ol>${scenes.map(([title,body],i)=>'<li><button type="button" data-time="'+(8*i)+'"><time>'+timing(8*i).slice(3)+'</time>'+esc(title)+'</button><span>'+esc(body)+'</span></li>').join('\n')}</ol>
</main><footer><a href="/">Launch signal</a><a href="/source.zip" download>Source · GPLv3 ↓</a><a href="/THIRD-PARTY.txt">Open-source notices</a></footer>
<script type="module" src="/assets/chapters.js"></script></body></html>`)
}
