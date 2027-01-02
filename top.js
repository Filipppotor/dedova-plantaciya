// Рейтинг, кто в игре и стук в калитку. Своего сервера нет: карточки огородов лежат на открытом канале MQTT.
// Данные чужие, поэтому всё проверяется и выводится только текстом.
(function(){
var ROOT='dedova-plantaciya/r1/',URLS=window.dedBrokers||['wss://broker.hivemq.com:8884/mqtt','wss://broker.emqx.io:8084/mqtt'],$=function(i){return document.getElementById(i)},E=new TextEncoder(),D=new TextDecoder();
var LS={get:function(k){try{return localStorage.getItem('ded-top-'+k)||''}catch(x){return ''}},set:function(k,v){try{localStorage.setItem('ded-top-'+k,v)}catch(x){}}};
function rid(n){return Array.from(crypto.getRandomValues(new Uint8Array(n))).map(function(b){return ('0'+b.toString(16)).slice(-2)}).join('')}
// пустые двойники, убранные хозяином игры: их имя снова свободно
var DROP={'06b905db77f4':1};try{var da=JSON.parse(LS.get('acc')||'null');if(da&&DROP[da.i])['acc','nick','name','id','t'].forEach(function(k){LS.set(k,'')})}catch(x){}
var ID=LS.get('id');if(DROP[ID])ID='';if(!/^[a-f0-9]{12}$/.test(ID)){ID=rid(6);LS.set('id',ID)}
var acc=null;try{acc=JSON.parse(LS.get('acc')||'null')}catch(x){}if(acc&&!(acc.n&&acc.s&&acc.p&&acc.w))acc=null;if(acc)ID=acc.i;
var name=LS.get('name'),nick=acc?acc.n:LS.get('nick')||name,A={},P={},card=null,sent='',sentT=0,playing=false,gate='',open_=false,onlyOn=false,peek=null,pend=null,peers=[],seen={},knock=null,mute={},ask=null,left=false;
function now(){return Math.floor(Date.now()/1000)}
function clean(s){return String(s==null?'':s).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'').replace(/\s+/g,' ').trim().slice(0,14)}
function num(v,m){v=Math.floor(Number(v));return v>=0&&v<=m?v:0}
function on(i){return P[i]&&Date.now()-P[i]<95000}

// ---------- связь ----------
function str(s){var b=E.encode(s);return [b.length>>8,b.length&255].concat(Array.from(b))}
function pack(t,b){var n=b.length,l=[];do{var d=n%128;n=n>>7;l.push(n?d|128:d)}while(n);return new Uint8Array([t].concat(l,b))}
function Peer(url){var p=this;p.url=url;p.up=false;p.stop=false;p.open()}
Peer.prototype.open=function(){var p=this,w;if(p.stop)return;try{w=new WebSocket(p.url,['mqtt'])}catch(x){setTimeout(function(){p.open()},12000);return}p.w=w;w.binaryType='arraybuffer';var buf=new Uint8Array(0);
w.onopen=function(){w.send(pack(16,str('MQTT').concat([4,2,0,180],str('dt'+rid(8)))))};
w.onmessage=function(e){var a=new Uint8Array(e.data),b=new Uint8Array(buf.length+a.length);b.set(buf);b.set(a,buf.length);buf=b;for(;;){var n=0,m=1,i=1,ok=false;while(i<buf.length&&i<5){n+=(buf[i]&127)*m;m*=128;if(!(buf[i++]&128)){ok=true;break}}if(!ok||buf.length<i+n)return;if(n>60000){w.close();return}var t=buf[0],q=buf.slice(i,i+n);buf=buf.slice(i+n);
if(t===32){if(q[1]===0){p.up=true;if(!upT)upT=Date.now();p.sub();hello();setTimeout(draw,1500)}}else if((t&240)===48){var tl=q[0]*256+q[1];try{got(D.decode(q.slice(2,2+tl)),D.decode(q.slice(2+tl)))}catch(x){}}}};
w.onclose=function(){p.up=false;clearInterval(p.t);status();setTimeout(function(){p.open()},8000+Math.random()*4000)};clearInterval(p.t);p.t=setInterval(function(){if(p.up&&w.readyState===1)w.send(new Uint8Array([192,0]))},50000)};
Peer.prototype.sub=function(){var b=[0,1];['g/+','a/+','p','w','k/'+ID].concat(acc?['s/'+ID]:[]).forEach(function(t){b=b.concat(str(ROOT+t),[0])});this.w.send(pack(130,b));status()};
Peer.prototype.pub=function(t,s,keep){if(this.up&&this.w.readyState===1)this.w.send(pack(keep?49:48,str(ROOT+t).concat(Array.from(E.encode(s)))))};
function link(){if(!peers.length)peers=URLS.map(function(u){return new Peer(u)})}
function pub(t,o,keep){var s=o===''?'':JSON.stringify(o);peers.forEach(function(p){p.pub(t,s,keep)})}
function live(){return peers.some(function(p){return p.up})}
var upT=0;function resub(){peers.forEach(function(p){if(p.up)p.sub()})}
function hello(){if(open_)pub('w',{i:ID});beat();sentT=0;push()}
function beat(){if(name&&playing)pub('p',{i:ID})}
function push(){if(!name||!card||left||!live()||!synced)return;var o={i:ID,n:name,s:card.s,b:card.b,c:card.c,t:now()};A[ID]=o;var k=name+card.c+card.s;if(k===sent&&Date.now()-sentT<600000||Date.now()-sentT<20000&&sentT)return;sent=k;sentT=Date.now();if(!acc){pub('g/'+ID,o,true);return}o.k=acc.p;sign(gText(o)).then(function(g){o.g=g;pub('g/'+ID,o,true)})}
function gText(o){return ['g',o.i,o.n,o.s,o.b,o.c,o.t].join('|')}

function got(t,s){if(t.indexOf(ROOT)!==0)return;t=t.slice(ROOT.length);var o=null;if(s){try{o=JSON.parse(s)}catch(x){return}if(!o||typeof o!=='object')return}
if(t.slice(0,2)==='g/'){var i=t.slice(2);if(!/^[a-f0-9]{12}$/.test(i)||i===ID||DROP[i])return;if(!o){delete A[i];draw();return}var n=clean(o.n);if(!n||typeof o.c!=='string'||o.c.length>400||!/^[0-9|,_.\-]+$/.test(o.c))return;if(!A[i]&&Object.keys(A).length>400)return;var ts=num(o.t,now()+600);if(A[i]&&A[i].t>ts)return;var put=function(){A[i]={i:i,n:n,s:num(o.s,1e9),b:num(o.b,1e9),c:o.c,t:ts,k:o.k||''};draw();if(peek&&peek.i===i&&A[i].c!==peek.c)show(i)};var own=owner(i);if(own&&o.k!==own.p)return;if(!o.k){put();return}if(typeof o.k!=='string'||typeof o.g!=='string')return;check(o.k,gText({i:i,n:o.n,s:o.s,b:o.b,c:o.c,t:o.t}),o.g).then(function(ok){if(ok)put()});return}
if(t.slice(0,2)==='a/'){claimed(t.slice(2),o);return}if(t==='s/'+ID){cloudGot(o);return}
if(!o)return;if(t==='w'){beat();return}
if(!/^[a-f0-9]{12}$/.test(o.i)||o.i===ID)return;if(t==='p'){var was=on(o.i);P[o.i]=Date.now();if(!was){draw();mark()}return}
if(t==='k/'+ID){if(typeof o.q!=='string'||o.q.length>32)return;var u=o.q+(o.r?'r':'a');if(seen[u])return;seen[u]=1;o.r?answer(o):knocked(o)}}

// ---------- аккаунт ----------
// Имя занимает тот, кто записал его первым: запись подписана ключом владельца. Огород хранится на том же канале зашифрованным,
// ключ от него есть только у владельца: в этом браузере, в его Телеграме и в коде аккаунта.
var SG={name:'ECDSA',namedCurve:'P-256'},SV={name:'ECDSA',hash:'SHA-256'},C={},heal={},signer=null,cloud=null,local='',synced=!acc,myT=0,lastPush=0,lastState='',claiming=0,bound=!!acc;
var AB='ABCDEFGHJKMNPQRSTUVWXYZ23456789',LOOK={a:'а',c:'с',e:'е',o:'о',p:'р',x:'х',y:'у',k:'к',m:'м',h:'н',t:'т',b:'в'};
function nz(n){var z=clean(n).toLowerCase().replace(/ё/g,'е').replace(/[a-z]/g,function(c){return LOOK[c]||c}).replace(/[\s._\-]+/g,'');return z||clean(n)}
function nk(n){return crypto.subtle.digest('SHA-256',E.encode('ded|'+nz(n))).then(function(h){return Array.from(new Uint8Array(h)).slice(0,10).map(function(b){return ('0'+b.toString(16)).slice(-2)}).join('')})}
function sign(t){if(!signer)signer=crypto.subtle.importKey('jwk',acc.w,SG,false,['sign']);return signer.then(function(k){return crypto.subtle.sign(SV,k,E.encode(t))}).then(b64)}
function check(p,t,g){try{return crypto.subtle.importKey('raw',un(p),SG,false,['verify']).then(function(k){return crypto.subtle.verify(SV,k,un(g),E.encode(t))}).catch(function(){return false})}catch(x){return Promise.resolve(false)}}
function aes(s,i){return crypto.subtle.importKey('raw',E.encode(s),'PBKDF2',false,['deriveKey']).then(function(k){return crypto.subtle.deriveKey({name:'PBKDF2',salt:E.encode('ded'+i),iterations:120000,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])})}
function big(b){var a=new Uint8Array(b),s='';for(var i=0;i<a.length;i+=4096)s+=String.fromCharCode.apply(null,a.subarray(i,i+4096));return btoa(s)}function unbig(s){return Uint8Array.from(atob(s),function(c){return c.charCodeAt(0)})}
function enc(k,bytes){var v=crypto.getRandomValues(new Uint8Array(12));return crypto.subtle.encrypt({name:'AES-GCM',iv:v},k,bytes).then(function(d){return b64(v)+'.'+big(d)})}
function dec(k,s){var a=s.split('.');return crypto.subtle.decrypt({name:'AES-GCM',iv:unbig(a[0])},k,unbig(a[1]))}
function aText(o){return ['a',o.n,o.i,o.p,o.t,o.e,o.x?1:0].join('|')}
function wait(ms){return new Promise(function(r){setTimeout(r,ms)})}
function until(f,ms){return new Promise(function(r){var t=Date.now();(function q(){if(f())r(true);else if(Date.now()-t>ms)r(false);else setTimeout(q,120)})()})}
function owner(i){for(var k in C)if(C[k].i===i&&!C[k].x)return C[k];return null}
try{var old=JSON.parse(LS.get('claims')||'{}');for(var ok_ in old)if(!DROP[old[ok_].i])C[ok_]=old[ok_]}catch(x){}var fresh={};
function keep(){var K=Object.keys(C).sort(function(a,b){return C[b].t-C[a].t}).slice(0,250),o={};K.forEach(function(k){o[k]=C[k]});LS.set('claims',JSON.stringify(o))}
function claimed(key,o){if(!o||typeof o.n!=='string'||o.n!==clean(o.n)||!/^[a-f0-9]{12}$/.test(o.i)||typeof o.p!=='string'||o.p.length>120||typeof o.e!=='string'||o.e.length>900||typeof o.g!=='string'||!(o.t>0))return;
Promise.all([nk(o.n),check(o.p,aText(o),o.g)]).then(function(z){if(z[0]!==key||!z[1])return;if(DROP[o.i]){if(C[key]){fresh[key]=1;again(key,C[key])}return}fresh[key]=1;var cur=C[key];
if(acc&&key===acc.key&&o.p!==acc.p){if(o.x)return;if(claiming&&o.t<=acc.t){C[key]=o;return}again(key,cur);return}
if(!cur||cur.x||cur.p===o.p&&o.t>=cur.t){if(!cur||cur.p!==o.p||o.t>cur.t){C[key]=o;keep();draw()}}else if(cur.p!==o.p){if(o.x)return;if(o.t<cur.t){C[key]=o;keep();draw()}else again(key,cur)}})}
// подписанные записи может вернуть на место любой, кто их помнит
function again(key,c){if(!c||heal[key]>Date.now())return;heal[key]=Date.now()+30000;pub('a/'+key,c,true)}
setInterval(function(){if(!upT||Date.now()-upT<9000||!live())return;Object.keys(C).forEach(function(k){if(!fresh[k]){fresh[k]=1;again(k,C[k])}})},5000);

function tg(){var w=window.dedTg;return w&&w.CloudStorage&&w.isVersionAtLeast&&w.isVersionAtLeast('6.9')&&w.initData?w.CloudStorage:null}
function tgSave(){var t=tg();if(t&&acc)try{t.setItem('acc',JSON.stringify({n:acc.n,s:acc.s}),function(){})}catch(x){}}
function tgLoad(){return new Promise(function(r){var t=tg();if(!t){r(null);return}setTimeout(function(){r(null)},3500);try{t.getItem('acc',function(e,v){try{r(v?JSON.parse(v):null)}catch(x){r(null)}})}catch(x){r(null)}})}
function setAcc(a){acc=a;signer=null;ID=a.i;nick=a.n;LS.set('id',ID);LS.set('acc',JSON.stringify(a));LS.set('nick',a.n);if(name||rated){name=a.n;LS.set('name',name)}tgSave();if(U)U.SendMessage('Game','SetName',a.n)}
var rated=false;
function ready(){link();return until(live,9000).then(function(ok){if(!ok)throw 'offline';return until(function(){return Date.now()-upT>2600},3000)})}
// занять имя; legacy: игрок уже был под этим именем до аккаунтов
function claim(n,legacy){n=clean(n);if(!n)return Promise.reject('empty');var key,rec,was=acc,oldID=ID;return ready().then(function(){return nk(n)}).then(function(k){key=k;if(acc&&acc.key===key&&acc.n===n)throw 'same';var c=C[key];if(c&&!c.x&&(!acc||c.p!==acc.p))throw 'taken';
if(!legacy&&Object.keys(A).some(function(i){var a=A[i];return i!==ID&&!a.k&&nz(a.n)===nz(n)&&now()-a.t<2592000}))throw 'taken';
if(legacy&&Object.keys(A).some(function(i){var a=A[i];return i!==ID&&!a.k&&nz(a.n)===nz(n)&&a.s>(card?card.s:0)&&now()-a.t<2592000}))throw 'taken';
if(acc)return {i:acc.i,s:acc.s,p:acc.p,w:acc.w};return crypto.subtle.generateKey(SG,true,['sign','verify']).then(function(k){return Promise.all([crypto.subtle.exportKey('raw',k.publicKey),crypto.subtle.exportKey('jwk',k.privateKey)])}).then(function(z){var s='',b=crypto.getRandomValues(new Uint8Array(12));b.forEach(function(x){s+=AB[x%AB.length]});return {i:ID,s:s,p:b64(z[0]),w:z[1]}})}).then(function(a){a.n=n;a.key=key;a.t=Math.max(now(),C[key]?C[key].t+1:0);rec=a;return aes(a.s,a.i).then(function(k){return enc(k,E.encode(JSON.stringify(a.w)))})}).then(function(e){var o={n:n,i:rec.i,p:rec.p,t:rec.t,e:e};var keepAcc=acc;acc=rec;signer=null;claiming=1;return sign(aText(o)).then(function(g){o.g=g;C[key]=o;fresh[key]=1;pub('a/'+key,o,true);return wait(1800)}).then(function(){claiming=0;var c=C[key];if(c.p!==rec.p){acc=keepAcc;signer=null;throw 'taken'}keep();
if(was&&was.key!==key){var d={n:was.n,i:was.i,p:was.p,t:now()+1,e:'',x:1};sign(aText(d)).then(function(g){d.g=g;C[was.key]=d;keep();pub('a/'+was.key,d,true)})}
setAcc(rec);if(!was){synced=true;resub()}sentT=0;sent='';push();pushState(true);return rec})})}
// войти по коду аккаунта
function login(n,code,auto){code=String(code||'').toUpperCase().replace(/[^A-Z0-9]/g,'');var c,key;return ready().then(function(){return nk(n)}).then(function(k){key=k;c=C[key];if(!c||c.x)throw 'none';return aes(code,c.i)}).then(function(k){return dec(k,c.e)}).then(function(d){var mine=local,had=(card&&(card.s>0||card.b>0)),hadS=card?card.s:0,oldID=ID;if(mine&&had)LS.set('backup',mine);if(oldID!==c.i&&A[oldID]&&name){delete A[oldID];pub('g/'+oldID,'',true)}
synced=false;cloud=null;rated=true;setAcc({n:c.n,i:c.i,s:code,p:c.p,w:JSON.parse(D.decode(d)),key:key,t:c.t});resub();return until(function(){return cloud},5000).then(function(){if(cloud&&(!auto||!had||cloud.s>=hadS))take();synced=true;myT=now();LS.set('t',myT);push();pushState(true);return acc})},function(e){throw typeof e==='string'?e:'bad'})}
function sText(o){return ['s',ID,o.t,o.s,o.d].join('|')}
function gz(b,un){var S=un?window.DecompressionStream:window.CompressionStream;return S?new Response(new Blob([b]).stream().pipeThrough(new S('gzip'))).arrayBuffer():Promise.resolve(b)}
function cloudGot(o){if(!acc||!o||typeof o.d!=='string'||typeof o.g!=='string'||!(o.t>0)||cloud&&cloud.t>=o.t)return;check(acc.p,sText(o),o.g).then(function(ok){if(!ok)return;return aes(acc.s,ID).then(function(k){return dec(k,o.d)}).then(function(b){return o.z?gz(b,true):b}).then(function(b){cloud={t:o.t,s:num(o.s,1e9),js:D.decode(b)}})}).catch(function(){})}
function take(){if(!cloud||!U)return;local=cloud.js;U.SendMessage('Game','Restore',cloud.js)}
function pushState(force){if(!acc||!synced||!local||!card||!live()||local===lastState||!force&&Date.now()-lastPush<30000)return;lastState=local;lastPush=Date.now();var o={t:now(),s:card.s},z=!!window.CompressionStream&&!!window.DecompressionStream;if(z)o.z=1;aes(acc.s,ID).then(function(k){return gz(E.encode(local)).then(function(b){return enc(k,b)})}).then(function(d){o.d=d;return sign(sText(o))}).then(function(g){o.g=g;pub('s/'+ID,o,true)}).catch(function(){})}
// при входе: если на другом устройстве играли позже, берём огород оттуда
function sync(){if(!acc||synced)return Promise.resolve();myT=+LS.get('t')||0;link();return until(live,7000).then(function(ok){return ok&&until(function(){return cloud},3500)}).then(function(){if(synced)return;if(cloud&&cloud.t>myT+5&&cloud.js!==local){if(local)LS.set('backup',local);take();say('Огород загружен из твоего аккаунта')}synced=true;push()})}
document.addEventListener('visibilitychange',function(){if(document.hidden)pushState(true)});
// при открытии страницы: свой аккаунт, аккаунт из Телеграма или старое имя
var boot=dedReady.then(function(){return until(function(){return U&&local},60000)}).then(function(){if(acc){tgSave();return sync()}return tgLoad().then(function(a){if(a&&a.n&&a.s)return login(a.n,a.s,true).then(function(){say('С возвращением, '+acc.n+'!');return true},function(e){if(e==='none'||e==='bad')return false;throw e})}).then(function(ok){if(!ok&&nick)return claim(nick,true).then(function(){say('Имя '+acc.n+' теперь твоё, его никто не займёт')},function(e){if(e==='taken'){nick='';lost=true;if(playing){ren=true;dedTop();err('Имя уже занял другой игрок. Придумай новое, огород останется.')}}})})}).catch(function(){synced=true});
var lost=false;
window.dedAcc=function(){return acc||!!nick};
window.dedEnter=function(n,rate){rated=!!rate;return claim(n)};window.dedLogin=function(n,c){return login(n,c)};
window.dedWhy=function(e){return {taken:'Это имя уже занято. Придумай другое или войди по коду.',offline:'Нет связи, имя не проверить. Попробуй ещё раз.',empty:'Напиши имя.',none:'Такого аккаунта нет.',bad:'Код не подходит.'}[e]||'Не получилось, попробуй ещё раз.'};
window.dedLost=function(){return lost};window.dedSync=function(){return Promise.race([boot,wait(6000)])};

// ---------- стук: код калитки едет зашифрованным, его прочитает только тот, кто стучал ----------
var EC={name:'ECDH',namedCurve:'P-256'};
function b64(b){return btoa(String.fromCharCode.apply(null,new Uint8Array(b)))}function un(s){return Uint8Array.from(atob(String(s).slice(0,400)),function(c){return c.charCodeAt(0)})}
function pair(){return crypto.subtle.generateKey(EC,false,['deriveKey'])}
function key(k,pubk){return crypto.subtle.importKey('raw',un(pubk),EC,false,[]).then(function(p){return crypto.subtle.deriveKey({name:'ECDH',public:p},k.privateKey,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])})}
function doKnock(){if(!peek)return;if(!nick){dedTop();say('Сначала запишись: хозяину надо знать, кто стучит');return}if(knock){say('Уже стучишь, подожди');return}var to=peek.i,nm=peek.n;knock={q:rid(8),to:to};say('Стучишь к садовнику '+nm+'...',30);
pair().then(function(k){if(!knock)return;knock.k=k;return crypto.subtle.exportKey('raw',k.publicKey)}).then(function(r){if(!knock||!r)return;pub('k/'+to,{i:ID,n:nick,q:knock.q,p:b64(r)});var q=knock.q;setTimeout(function(){if(knock&&knock.q===q){knock=null;say(nm+' не отвечает')}},35000)}).catch(function(){knock=null;say('Не получилось постучать')})}
function answer(o){if(!knock||o.q!==knock.q||o.i!==knock.to)return;var k=knock;knock=null;if(o.no){say(o.no===2?'Хозяин сам ушёл в гости':'Хозяин сейчас не пускает');return}key(k.k,o.p).then(function(a){return crypto.subtle.decrypt({name:'AES-GCM',iv:un(o.v)},a,un(o.d))}).then(function(d){var c=D.decode(d);if(!/^[A-Z0-9]{8}$/.test(c))throw 0;say('Калитка открыта, заходи!');peek=null;U.SendMessage('Game','Enter',c)}).catch(function(){say('Не получилось войти')})}
function reply(o,x){x.i=ID;x.q=o.q;x.r=1;pub('k/'+o.i,x)}
function knocked(o){var n=clean(o.n);if(!playing||!name||!n||typeof o.p!=='string'||ask||mute[o.i]>Date.now())return;if(gate==='guest'){reply(o,{no:2});return}mute[o.i]=Date.now()+8000;ask=o;$('kp').textContent=n+' стучится в калитку. Впустить помогать?';$('kn').hidden=false;try{navigator.vibrate&&navigator.vibrate(200)}catch(x){}ask.t=setTimeout(function(){shut()},30000)}
function shut(){if(ask)clearTimeout(ask.t);ask=null;$('kn').hidden=true;c.focus()}
$('kx').onclick=function(){if(ask){mute[ask.i]=Date.now()+60000;reply(ask,{no:1})}shut()};
$('ky').onclick=function(){var o=ask;shut();if(!o||!U)return;var cd=gate&&gate!=='guest'?gate:'';if(!cd){cd=newCode();U.SendMessage('Game','GateQuiet',cd)}pair().then(function(k){return Promise.all([key(k,o.p),crypto.subtle.exportKey('raw',k.publicKey)])}).then(function(r){var iv=crypto.getRandomValues(new Uint8Array(12));return crypto.subtle.encrypt({name:'AES-GCM',iv:iv},r[0],E.encode(cd)).then(function(d){reply(o,{p:b64(r[1]),v:b64(iv),d:b64(d)});say(clean(o.n)+' уже идёт')})}).catch(function(){say('Не получилось впустить')})};

// ---------- просмотр ----------
function show(i){var a=A[i];if(!a)return;peek={i:i,n:a.n,c:a.c};U.SendMessage('Game','Peek',a.n+'\n'+a.c);mark()}
function mark(){if(peek&&U)U.SendMessage('Game','PeekOnline',on(peek.i)?'1':'0')}
function look(i){close_();if(playing)show(i);else{pend=i;start()}}
window.dedTgName=function(){var u=window.dedTg&&dedTg.initDataUnsafe&&dedTg.initDataUnsafe.user;return clean(u&&u.first_name)};
window.dedGo=function(){playing=true;if(lost){ren=true;dedTop();err('Имя уже занял другой игрок. Придумай новое, огород останется.')}if(nick&&U)U.SendMessage('Game','SetName',nick);if(name){link();beat()}if(pend){var i=pend;pend=null;setTimeout(function(){show(i)},300)}};
window.dedOut=function(k,d){if(k==='save'){var a=d.split('\n');card={s:num(a[0],1e9),b:num(a[1],1e9),c:a[2]};local=a[3]||'';if(playing&&synced){myT=now();LS.set('t',myT)}push();if(playing)pushState()}else if(k==='gate')gate=d;else if(k==='top')dedTop();else if(k==='home')peek=null;else if(k==='knock')doKnock()};
setInterval(function(){beat();mark();if(open_)draw()},25000);

// ---------- список ----------
var tm;function say(s,t){$('ts').textContent=s;$('ts').hidden=false;clearTimeout(tm);tm=setTimeout(function(){$('ts').hidden=true},(t||4)*1000)}
function el(t,k,s){var e=document.createElement(t);if(k)e.className=k;if(s!=null)e.textContent=s;return e}
function status(){if(!open_)return;var n=Object.keys(A).filter(function(i){return i===ID?playing&&name:on(i)}).length;$('st').textContent=live()?(n?'в игре: '+n:''):'соединяюсь...'}
var dq=0;function draw(){if(!open_||dq)return;dq=setTimeout(function(){dq=0;paint()},150)}
function paint(){status();var L=Object.keys(A).map(function(i){return A[i]}).sort(function(a,b){return b.s-a.s||b.b-a.b||(a.i<b.i?-1:1)}),box=$('ls'),y=box.scrollTop,shown=0;box.textContent='';
L.forEach(function(a,k){var me=a.i===ID,o=me?playing:on(a.i);if(onlyOn&&!o||k>=100&&!me)return;shown++;var r=el('div','rw'+(me?' me':'')),n=el('div','n');if(o)n.appendChild(el('span','dt'));n.appendChild(document.createTextNode(a.n+(me?' (ты)':'')));var f=a.c.split('|');n.appendChild(el('small','',(f[4]==='1'?'Дед на Луне, ':'')+'кустов '+a.b+', '+(['6 грядок','20 грядок','40 грядок','60 грядок'][f[2]]||'')));r.appendChild(el('b','',k+1));r.appendChild(n);r.appendChild(el('i','',a.s.toLocaleString('ru-RU')));if(me)r.appendChild(el('span'));else{var b=el('button','','Смотреть');b.onclick=function(){look(a.i)};r.appendChild(b)}box.appendChild(r)});
if(!shown)box.appendChild(el('div','em',!live()?'Ищу садовников...':onlyOn?'Сейчас никто не играет. Позови друзей!':'Пока никого. Запишись первым!'));box.scrollTop=y;$('jn').hidden=!!acc&&!ren;$('jm').hidden=!acc||ren;$('mn').textContent=nick;$('rm').textContent=name?'Убрать из рейтинга':'Показать в рейтинге';$('rc').textContent=codeOn&&acc?acc.s.replace(/(.{4})(?=.)/g,'$1-'):'Код аккаунта'}
var codeOn=false;function err(t){$('je').textContent=t;$('je').hidden=!t}
var ren=false;window.dedTop=function(){open_=true;if(!lost)ren=false;codeOn=false;err('');$('o').hidden=false;link();pub('w',{i:ID});if(!$('nm').value){$('nm').value=nick||dedTgName()}paint()};
function close_(){open_=false;$('o').hidden=true;if(playing)c.focus()}
$('ox').onclick=close_;$('o').onclick=function(e){if(e.target===$('o'))close_()};$('t1').onclick=function(){onlyOn=false;this.className='on';$('t2').className='';paint()};$('t2').onclick=function(){onlyOn=true;this.className='on';$('t1').className='';pub('w',{i:ID});paint()};
$('ok').onclick=function(){var n=clean($('nm').value),b=this;if(!n){$('nm').focus();return}if(acc&&n===acc.n){ren=false;paint();return}$('nm').blur();b.disabled=true;err('Проверяю имя...');if(!acc||name)rated=true;claim(n).then(function(){lost=false;ren=false;err('');if(rated){name=acc.n;left=false;LS.set('name',name);sentT=0;push();beat()}say('Имя '+acc.n+' теперь твоё');paint()},function(e){err(dedWhy(e))}).then(function(){b.disabled=false})};
$('rc').onclick=function(){if(!acc)return;if(!codeOn){codeOn=true;paint();say('Код для входа с другого устройства. Никому его не показывай',6)}else{try{navigator.clipboard.writeText(acc.s)}catch(x){}say('Код скопирован')}};
$('rn').onclick=function(){ren=true;$('nm').value=name;paint();$('nm').focus()};$('rm').onclick=function(){if(name){left=true;name='';rated=false;LS.set('name','');delete A[ID];pub('g/'+ID,'',true);say('Убрал тебя из рейтинга. Аккаунт остался')}else{left=false;name=nick;LS.set('name',name);sentT=0;sent='';push();beat();say('Ты снова в рейтинге')}paint()};
})();
