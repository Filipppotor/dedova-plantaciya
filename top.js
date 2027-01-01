// Рейтинг, кто в игре и стук в калитку. Своего сервера нет: карточки огородов лежат на открытом канале MQTT.
// Данные чужие, поэтому всё проверяется и выводится только текстом.
(function(){
var ROOT='dedova-plantaciya/r1/',URLS=window.dedBrokers||['wss://broker.hivemq.com:8884/mqtt','wss://broker.emqx.io:8084/mqtt'],$=function(i){return document.getElementById(i)},E=new TextEncoder(),D=new TextDecoder();
var LS={get:function(k){try{return localStorage.getItem('ded-top-'+k)||''}catch(x){return ''}},set:function(k,v){try{localStorage.setItem('ded-top-'+k,v)}catch(x){}}};
function rid(n){return Array.from(crypto.getRandomValues(new Uint8Array(n))).map(function(b){return ('0'+b.toString(16)).slice(-2)}).join('')}
var ID=LS.get('id');if(!/^[a-f0-9]{12}$/.test(ID)){ID=rid(6);LS.set('id',ID)}
var name=LS.get('name'),nick=LS.get('nick')||name,A={},P={},card=null,sent='',sentT=0,playing=false,gate='',open_=false,onlyOn=false,peek=null,pend=null,peers=[],seen={},knock=null,mute={},ask=null,left=false;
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
w.onmessage=function(e){var a=new Uint8Array(e.data),b=new Uint8Array(buf.length+a.length);b.set(buf);b.set(a,buf.length);buf=b;for(;;){var n=0,m=1,i=1,ok=false;while(i<buf.length&&i<5){n+=(buf[i]&127)*m;m*=128;if(!(buf[i++]&128)){ok=true;break}}if(!ok||buf.length<i+n)return;if(n>8192){w.close();return}var t=buf[0],q=buf.slice(i,i+n);buf=buf.slice(i+n);
if(t===32){if(q[1]===0){p.up=true;p.sub();hello();setTimeout(draw,1500)}}else if((t&240)===48){var tl=q[0]*256+q[1];try{got(D.decode(q.slice(2,2+tl)),D.decode(q.slice(2+tl)))}catch(x){}}}};
w.onclose=function(){p.up=false;clearInterval(p.t);status();setTimeout(function(){p.open()},8000+Math.random()*4000)};clearInterval(p.t);p.t=setInterval(function(){if(p.up&&w.readyState===1)w.send(new Uint8Array([192,0]))},50000)};
Peer.prototype.sub=function(){var b=[0,1];['g/+','p','k/'+ID].forEach(function(t){b=b.concat(str(ROOT+t),[0])});b=b.concat(str(ROOT+'w'),[0]);this.w.send(pack(130,b));status()};
Peer.prototype.pub=function(t,s,keep){if(this.up&&this.w.readyState===1)this.w.send(pack(keep?49:48,str(ROOT+t).concat(Array.from(E.encode(s)))))};
function link(){if(!peers.length)peers=URLS.map(function(u){return new Peer(u)})}
function pub(t,o,keep){var s=o===''?'':JSON.stringify(o);peers.forEach(function(p){p.pub(t,s,keep)})}
function live(){return peers.some(function(p){return p.up})}
function hello(){if(open_)pub('w',{i:ID});beat();sentT=0;push()}
function beat(){if(name&&playing)pub('p',{i:ID})}
function push(){if(!name||!card||left||!live())return;var o={i:ID,n:name,s:card.s,b:card.b,c:card.c,t:now()};A[ID]=o;var k=name+card.c+card.s;if(k===sent&&Date.now()-sentT<600000||Date.now()-sentT<20000&&sentT)return;sent=k;sentT=Date.now();pub('g/'+ID,o,true)}

function got(t,s){if(t.indexOf(ROOT)!==0)return;t=t.slice(ROOT.length);var o=null;if(s){try{o=JSON.parse(s)}catch(x){return}if(!o||typeof o!=='object')return}
if(t.slice(0,2)==='g/'){var i=t.slice(2);if(!/^[a-f0-9]{12}$/.test(i)||i===ID)return;if(!o){delete A[i];draw();return}var n=clean(o.n);if(!n||typeof o.c!=='string'||o.c.length>400||!/^[0-9|,_.\-]+$/.test(o.c))return;if(!A[i]&&Object.keys(A).length>400)return;var ts=num(o.t,now()+600);if(A[i]&&A[i].t>ts)return;A[i]={i:i,n:n,s:num(o.s,1e9),b:num(o.b,1e9),c:o.c,t:ts};draw();if(peek&&peek.i===i&&A[i].c!==peek.c)show(i);return}
if(!o)return;if(t==='w'){beat();return}
if(!/^[a-f0-9]{12}$/.test(o.i)||o.i===ID)return;if(t==='p'){var was=on(o.i);P[o.i]=Date.now();if(!was){draw();mark()}return}
if(t==='k/'+ID){if(typeof o.q!=='string'||o.q.length>32)return;var u=o.q+(o.r?'r':'a');if(seen[u])return;seen[u]=1;o.r?answer(o):knocked(o)}}

// ---------- стук: код калитки едет зашифрованным, его прочитает только тот, кто стучал ----------
var EC={name:'ECDH',namedCurve:'P-256'};
function b64(b){return btoa(String.fromCharCode.apply(null,new Uint8Array(b)))}function un(s){return Uint8Array.from(atob(String(s).slice(0,400)),function(c){return c.charCodeAt(0)})}
function pair(){return crypto.subtle.generateKey(EC,false,['deriveKey'])}
function key(k,pubk){return crypto.subtle.importKey('raw',un(pubk),EC,false,[]).then(function(p){return crypto.subtle.deriveKey({name:'ECDH',public:p},k.privateKey,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])})}
function doKnock(){if(!peek)return;if(!name){dedTop();say('Сначала запишись: хозяину надо знать, кто стучит');return}if(knock){say('Уже стучишь, подожди');return}var to=peek.i,nm=peek.n;knock={q:rid(8),to:to};say('Стучишь к садовнику '+nm+'...',30);
pair().then(function(k){if(!knock)return;knock.k=k;return crypto.subtle.exportKey('raw',k.publicKey)}).then(function(r){if(!knock||!r)return;pub('k/'+to,{i:ID,n:name,q:knock.q,p:b64(r)});var q=knock.q;setTimeout(function(){if(knock&&knock.q===q){knock=null;say(nm+' не отвечает')}},35000)}).catch(function(){knock=null;say('Не получилось постучать')})}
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
window.dedName=function(){return nick};window.dedTgName=function(){var u=window.dedTg&&dedTg.initDataUnsafe&&dedTg.initDataUnsafe.user;return clean(u&&u.first_name)};window.dedSetName=function(n,rated){n=clean(n);if(!n)return false;nick=n;LS.set('nick',n);if(rated){name=n;left=false;LS.set('name',n)}return true};
window.dedGo=function(){playing=true;if(nick&&U)U.SendMessage('Game','SetName',nick);if(name){link();beat()}if(pend){var i=pend;pend=null;setTimeout(function(){show(i)},300)}};
window.dedOut=function(k,d){if(k==='save'){var a=d.split('\n');card={s:num(a[0],1e9),b:num(a[1],1e9),c:a[2]};push()}else if(k==='gate')gate=d;else if(k==='top')dedTop();else if(k==='home')peek=null;else if(k==='knock')doKnock()};
setInterval(function(){beat();mark();if(open_)draw()},25000);

// ---------- список ----------
var tm;function say(s,t){$('ts').textContent=s;$('ts').hidden=false;clearTimeout(tm);tm=setTimeout(function(){$('ts').hidden=true},(t||4)*1000)}
function el(t,k,s){var e=document.createElement(t);if(k)e.className=k;if(s!=null)e.textContent=s;return e}
function status(){if(!open_)return;var n=Object.keys(A).filter(function(i){return i===ID?playing&&name:on(i)}).length;$('st').textContent=live()?(n?'в игре: '+n:''):'соединяюсь...'}
var dq=0;function draw(){if(!open_||dq)return;dq=setTimeout(function(){dq=0;paint()},150)}
function paint(){status();var L=Object.keys(A).map(function(i){return A[i]}).sort(function(a,b){return b.s-a.s||b.b-a.b||(a.i<b.i?-1:1)}),box=$('ls'),y=box.scrollTop,shown=0;box.textContent='';
L.forEach(function(a,k){var me=a.i===ID,o=me?playing:on(a.i);if(onlyOn&&!o||k>=100&&!me)return;shown++;var r=el('div','rw'+(me?' me':'')),n=el('div','n');if(o)n.appendChild(el('span','dt'));n.appendChild(document.createTextNode(a.n+(me?' (ты)':'')));var f=a.c.split('|');n.appendChild(el('small','',(f[4]==='1'?'Дед на Луне, ':'')+'кустов '+a.b+', '+(['6 грядок','20 грядок','40 грядок','60 грядок'][f[2]]||'')));r.appendChild(el('b','',k+1));r.appendChild(n);r.appendChild(el('i','',a.s.toLocaleString('ru-RU')));if(me)r.appendChild(el('span'));else{var b=el('button','','Смотреть');b.onclick=function(){look(a.i)};r.appendChild(b)}box.appendChild(r)});
if(!shown)box.appendChild(el('div','em',!live()?'Ищу садовников...':onlyOn?'Сейчас никто не играет. Позови друзей!':'Пока никого. Запишись первым!'));box.scrollTop=y;$('jn').hidden=!!name&&!ren;$('jm').hidden=!name||ren;$('mn').textContent=name}
var ren=false;window.dedTop=function(){open_=true;ren=false;$('o').hidden=false;link();pub('w',{i:ID});if(!$('nm').value){$('nm').value=nick||dedTgName()}paint()};
function close_(){open_=false;$('o').hidden=true;if(playing)c.focus()}
$('ox').onclick=close_;$('o').onclick=function(e){if(e.target===$('o'))close_()};$('t1').onclick=function(){onlyOn=false;this.className='on';$('t2').className='';paint()};$('t2').onclick=function(){onlyOn=true;this.className='on';$('t1').className='';pub('w',{i:ID});paint()};
$('ok').onclick=function(){var n=clean($('nm').value);if(!n){$('nm').focus();return}name=nick=n;left=false;ren=false;LS.set('name',n);LS.set('nick',n);$('nm').blur();if(U)U.SendMessage('Game','SetName',n);sentT=0;sent='';push();beat();if(!card)say('Записал! Огород появится в списке, когда начнёшь играть');paint()};
$('rn').onclick=function(){ren=true;$('nm').value=name;paint();$('nm').focus()};$('rm').onclick=function(){left=true;name='';LS.set('name','');delete A[ID];pub('g/'+ID,'',true);say('Убрал тебя из списка');paint()};
})();
