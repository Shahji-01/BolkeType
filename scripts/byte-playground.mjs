// Single-file, offline interaction preview. No Electron APIs or microphone.
import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const { outputFiles } = await build({
  stdin: {
    contents: `
    import {createRoot} from 'react-dom/client';
    import {Byte} from './apps/desktop/src/Byte';
    createRoot(document.getElementById('root')).render(<Byte/>);
  `,
    resolveDir: process.cwd(),
    loader: 'tsx',
  },
  outdir: 'out',
  bundle: true,
  minify: true,
  write: false,
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
});
const get = (ext) => outputFiles.find((f) => f.path.endsWith(ext)).text;
const img = (await readFile('apps/desktop/public/byte.png')).toString('base64');
const script = get('.js')
  .replace('./byte.png', 'data:image/png;base64,' + img)
  .replaceAll('</script', '<\\/script');
const content = `<!doctype html><html class="byte-window"><meta charset="utf-8"><style>${get('.css')}</style>
<body><div id="root"></div><script>
let emit,finish,meter;
function state(state){emit({type:'byte.state',state})}
window.gupshup={
  subscribe(fn){emit=fn;return ()=>{}},
  async request(name,p){
    if(name==='byte.ready')state('IDLE');
    if(name==='byte.move')parent.moveByte(p.dx,p.dy);
    if(name==='window.open'||name==='byte.menu')parent.resetByte();
    if(name==='record.press'){
      clearTimeout(finish);
      state('RECORDING');
      meter=setInterval(()=>emit({type:'level',level:.45+.4*Math.sin(performance.now()/126)}),90);
    }
    if(name==='record.release'){
      clearInterval(meter);
      state('TRANSCRIBING');
      finish=setTimeout(()=>state('COMPLETED'),1100)
    }
  }
};
${script}
</script></body></html>`;
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Meet Byte · GupShup Likho</title>
<style>
body{margin:0;color:#f7f1e9;background:radial-gradient(ellipse at 50% 40%,#393633,#18181b 75%);height:100dvh;text-align:center;font-family:system-ui;overflow:hidden;user-select:none}
h1{font-weight:530;letter-spacing:-.055em;margin:0;font-size:clamp(32px,7vh,70px)}
header{padding-top:6vh}
small{color:#ffc28a;text-transform:uppercase;letter-spacing:.18em;font:bold 12px monospace}
footer{position:absolute;bottom:6%;width:100%;font-size:clamp(13px,2.4vh,19px)}
p{margin:8px 18px;color:#c0b9b5;font-size:.82em}
iframe{border:0;position:fixed;inset:0;width:min(74vw,52vh,360px);aspect-ratio:1;height:auto;color-scheme:normal}
</style>
<header><small>GupShup Likho</small><h1>Meet Byte</h1></header>
<footer>Hover for a wink · Tap for hearts · Drag to play<p>Hold to simulate dictation. This demo never uses your microphone.</p><p>Double-click to recenter.</p></footer>
<iframe title="Byte companion" allow="microphone 'none'"></iframe>
<script>
const frame=document.querySelector('iframe');
function moveByte(dx,dy){
  frame.style.left=Math.max(0,Math.min(innerWidth-frame.offsetWidth,frame.offsetLeft+dx))+'px';
  frame.style.top=Math.max(0,Math.min(innerHeight-frame.offsetHeight,frame.offsetTop+dy))+'px';
}
function resetByte(){
  moveByte((innerWidth-frame.offsetWidth)/2-frame.offsetLeft,(innerHeight-frame.offsetHeight)/2-frame.offsetTop);
}
window.onresize=resetByte;
resetByte();
frame.srcdoc=${JSON.stringify(content).replaceAll('<', '\\u003c')};
</script></html>`;
await mkdir('release', { recursive: true });
await writeFile('release/Meet-Byte.html', html);
