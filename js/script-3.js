
(()=>{
const lock=document.getElementById('lock'),out=document.getElementById('left'),end=new Date(2027,0,1).getTime();
if(location.hash==='#test'){lock.remove();return;} // للتجربة فقط
const two=n=>String(n).padStart(2,'0');let timer;
const tick=()=>{const s=Math.ceil((end-Date.now())/1000);
  if(s<=0){clearInterval(timer);lock.remove();return;}
  const d=Math.floor(s/86400);out.textContent=(d?d+'d ':'')+two(Math.floor(s/3600)%24)+':'+two(Math.floor(s/60)%60)+':'+two(s%60);};
timer=setInterval(tick,250);tick();
})();
