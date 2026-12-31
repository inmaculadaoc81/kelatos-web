{
const $=i=>document.getElementById(i),mb=$('menuBtn'),m=$('menu'),abrir=o=>{m.hidden=!o;mb.setAttribute('aria-expanded',o)};
mb.onclick=()=>abrir(m.hidden);m.onclick=()=>abrir(false);
// Marca en el menú la sección visible
const enl=[...document.querySelectorAll('.nav nav a[href^="#"]')].map(a=>[a,document.querySelector(a.hash)]).filter(e=>e[1]);
if($('empresas')){const espia=()=>{let act;for(const[a,s]of enl)if(s.getBoundingClientRect().top<innerHeight*.4)act=a;enl.forEach(([a])=>a.classList.toggle('on',a===act))};addEventListener('scroll',espia,{passive:true});espia()}
// Mismo envío que la web actual (/api/contacto)
const f=$('contacto-form');
if(f){const s=$('status'),ts=Date.now();f.onsubmit=async ev=>{ev.preventDefault();const b=f.querySelector('button');if(b.disabled)return;b.disabled=true;s.textContent='Enviando…';
try{const r=await fetch('/api/contacto',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...Object.fromEntries(new FormData(f)),ts})});const j=await r.json();if(!r.ok||!j.ok)throw 0;s.textContent='Recibido. Te respondemos con el siguiente paso.';f.reset()}
catch{s.textContent='No se ha podido enviar. Llama al +34 918 29 46 60 o escríbenos por WhatsApp.'}finally{b.disabled=false}}}
}
