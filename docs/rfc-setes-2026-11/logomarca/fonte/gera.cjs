const fs=require('fs'),ot=require('opentype.js');const OUT=process.argv[2];fs.mkdirSync(OUT,{recursive:true});
const b=fs.readFileSync(__dirname+'/node_modules/@fontsource/outfit/files/outfit-latin-600-normal.woff');
const f=ot.parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));
const word=(size,x,y,sp)=>{let d='',cx=x;for(const c of 'SOLUTOS'){const g=f.charToGlyph(c);d+=g.getPath(cx,y,size).toPathData(2);cx+=g.advanceWidth*size/f.unitsPerEm+sp}return{d,w:cx-sp-x}};
// p = principal, v = verde, c = recorte (cor do fundo sob o símbolo)
const cores={claro:{p:'#0E3F5F',v:'#1FA565',t:'#0E3F5F'},escuro:{p:'#FFFFFF',v:'#34C77F',t:'#FFFFFF'},mono:{p:'#0E3F5F',v:'#0E3F5F',t:'#0E3F5F'}};
const balao='M32 4C46.4 4 58 15.2 58 29S46.4 54 32 54C28.6 54 25.300 53.400 22.300 52.200C17.500 56.300 11.500 59 5.500 59.500C9.300 55.500 11.600 50.800 12.200 46C8.300 41.500 6 35.500 6 29C6 15.200 17.600 4 32 4Z';
const folha=(x1,y1,x2,y2,b1,b2)=>{const dx=x2-x1,dy=y2-y1,n=(t,k)=>`${(x1+dx*t-dy*k).toFixed(2)} ${(y1+dy*t+dx*k).toFixed(2)}`;return `M${x1} ${y1}C${n(.2,b1)} ${n(.7,b1)} ${x2} ${y2}C${n(.8,b2)} ${n(.3,b2)} ${x1} ${y1}Z`};
const sim={
 1:(k,m)=>{const id='m1'+m;return m==='mono'?`<mask id="${id}"><rect width="64" height="64" fill="#fff"/><path d="M19.500 30L28.500 38.500L45 20.500" fill="none" stroke="#000" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></mask><path d="${balao}" fill="${k.p}" mask="url(#${id})"/>`
  :`<path d="${balao}" fill="${k.p}"/><path d="M19.500 30L28.500 38.500L45 20.500" fill="none" stroke="${m==='claro'?'#4FD694':'#1FA565'}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`},
 2:(k,m)=>{const id='m2'+m;return `<defs><clipPath id="c${id}"><path d="${balao}"/></clipPath><mask id="${id}"><rect width="64" height="64" fill="#fff"/><path d="M47 -2C22 8 20 22 33 29S44 50 18 62" fill="none" stroke="#000" stroke-width="0"/><path d="M19.500 30L28.500 38.500L45 20.500" fill="none" stroke="#000" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>${m==='mono'?'<path d="M50 2C64 20 58 44 22 53" fill="none" stroke="#000" stroke-width="3"/>':''}</mask></defs><g clip-path="url(#c${id})" mask="url(#${id})"><rect width="64" height="64" fill="${k.p}"/><path d="M50 2C64 20 58 44 22 53L22 64H64V0Z" fill="${k.v}"/></g>`},
 3:(k,m)=>{const id='m3'+m;const L=folha(28,43,60,5,.16,-.13),C=folha(28.500,43.500,16.500,25,.2,-.17);return `<defs><mask id="${id}"><rect width="64" height="64" fill="#fff"/><path d="${L}" fill="#000" stroke="#000" stroke-width="7"/></mask></defs><path d="M31 7.500C44 7.500 53.500 17 53.500 29.500S44 51 31 51C27.800 51 24.800 50.400 22 49.300C18.300 52.300 14 54.500 9.500 55.500C12 52 13.300 48.500 13.500 44.300C10 40.300 8 35.200 8 29.500C8 17 18 7.500 31 7.500Z" fill="none" stroke="${k.p}" stroke-width="6" stroke-linejoin="round" mask="url(#${id})"/><path d="${C}" fill="${k.v}"/><path d="${L}" fill="${k.v}"/>`}};
const svg=(w,h,c)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="SOLUTOS">${c}</svg>\n`;
for(const n of [1,2,3])for(const m of ['claro','escuro','mono']){const k=cores[m],s=sim[n](k,m);
 const pre=`${OUT}/esboco-${n}`;const h=word(40,76,46,1.500);
 fs.writeFileSync(`${pre}-simbolo-${m}.svg`,svg(64,64,s));
 fs.writeFileSync(`${pre}-horizontal-${m}.svg`,svg(Math.ceil(76+h.w+2),64,s+`<path d="${h.d}" fill="${k.t}"/>`));
 if(m!=='mono'){const v=word(26,0,0,1.500),W=Math.ceil(v.w+4),x=(W-v.w)/2;const vv=word(26,x,92,1.500);
 fs.writeFileSync(`${pre}-vertical-${m}.svg`,svg(W,96,`<g transform="translate(${(W-64)/2} 0)">${s}</g><path d="${vv.d}" fill="${k.t}"/>`))}}
