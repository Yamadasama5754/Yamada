
(()=>{
const a=document.getElementById('song'),b=document.getElementById('snd');
window.busy=true;b.style.display='none';
let stopped=false;
a.onplay=()=>b.textContent='🔊';a.onpause=()=>b.textContent='🔇';
const play=()=>a.play().catch(()=>{});
window.resumeSong=()=>{b.style.display='';if(!stopped)play();};
const kick=e=>{if(!window.busy&&!stopped&&a.paused&&e.target!==b&&!['voice','exit'].includes(e.target.id))play();};
['pointerdown','pointerup','touchend','click','keydown'].forEach(n=>document.addEventListener(n,kick,true));
b.addEventListener('click',()=>{if(a.paused){stopped=false;play();}else{stopped=true;a.pause();}});
})();
