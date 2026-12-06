/* Eyeblink — content renderer.
   Content comes from (in order): the seed baked into the page → a draft saved from /admin in this browser
   (preview only) → the live content from /api/content when the site runs on Cloudflare. */
(function(){
  var root=document.documentElement, lang=root.lang==='en'?'en':'ar', AR=lang==='ar';
  var BASE=document.body.getAttribute('data-base')||'';
  var SVC_ID=document.body.getAttribute('data-service')||'';
  var UI={
    ar:{cMail:'للمشاريع والاستفسارات',cIg:'للرسائل السريعة',cWhere:'نعمل عن بُعد',cWhereS:'مع عملاء الخليج والمنطقة العربية',cReply:'خلال 24 ساعة',cReplyS:'في أيام العمل',feeClient:'رسوم التحويل لدى جهة الدفع على العميل، ونوضّح قيمتها قبل الدفع',feeStudio:'نتحمّل رسوم التحويل عنك، فتدفع مبلغ الفاتورة فقط',refund:'سياسة الاسترجاع',details:'التفاصيل',choose:'اطلب',choosePkg:'اطلب الباقة',chosen:'✓ تم الاختيار',save:'وفّر',month:'PACKAGE',signedAs:'سيصل الطلب إلى حسابك: ',needAcct:'عند الإرسال تسجّل دخولك لتتابع طلبك من حسابك',goAcct:'افتح حسابي',ask:'السعر حسب الطلب',chooseQuote:'اطلب عرض سعر',chooseMeet:'اطلب اجتماعاً',from:'يبدأ من',featured:'الأكثر طلباً',watch:'شاهد: ',all:'الكل',
        svc:{editing:'مونتاج',motion:'موشن غرافيك',films:'أفلام',digital:'المواقع والتطبيقات'},total:'المجموع التقديري',quote:'حسب المتطلبات',refs:'الملفات والمراجع',rmRef:'إزالة',uploading:'يرفع الملفات',upNote:'تعذّر رفع بعض الملفات، ويمكنك إضافتها من «تابع طلبك»',tooBig:'أكبر من 20 ميغابايت، شاركه برابط',badType:'يُرفع هنا: صور، PDF، فيديو قصير، صوت، أو ملف مضغوط',maxFiles:'حتى 8 ملفات',refsMsg:'مراجع وملفات أرفقتها مع الطلب',filesL:'ملفات مرفقة',
        sending:'جارٍ الإرسال…',sent:'وصلنا طلبك',gotStep:'استلمنا طلبك',now:'الآن',stepOf:'الخطوة {n} من 3',notSet:'لم تُحدَّد',later:'يُحدَّد لاحقاً',copiedNo:'نُسخ رقم الطلب',
        offline:'جهّزنا طلبك',offlineP:'نسخنا تفاصيل الطلب. أرسلها لنا على إنستغرام وسنرد عليك بخطة واضحة.',copy:'نسخ التفاصيل',copied:'تم النسخ',openIG:'افتح إنستغرام',
        pickFirst:'اختر خدمة أولاً',reel:'الشوريل',watchReel:'شاهد الشوريل',brief:'البريف',challenge:'التحدي',idea:'الفكرة',execution:'التنفيذ',result:'النتيجة',wa:'راسلنا على واتساب',draft:'أنت تشاهد مسودة من لوحة التحكم.',exit:'إلغاء المعاينة',pkg:'الباقة',addons:'الإضافات',none:'بدون',qty:'عدد الفيديوهات',platform:'المنصة',payPref:'طريقة الدفع المفضّلة',any:'نحدّدها لاحقاً',next:'ماذا يحدث بعد الإرسال؟',email:'البريد',ig:'إنستغرام',orderT:'طلبك'},
    en:{cMail:'For projects and questions',cIg:'For quick messages',cWhere:'Working remotely',cWhereS:'With clients across the Gulf and the Arab region',cReply:'Within 24 hours',cReplyS:'On working days',feeClient:'Transfer fees charged by the payment provider are paid by the client, and we state them before you pay',feeStudio:'We cover the transfer fees, so you pay only the invoice amount',refund:'Refund policy',details:'Details',choose:'Order',choosePkg:'Order the package',chosen:'✓ Selected',save:'Save',month:'PACKAGE',signedAs:'This request goes to your account: ',needAcct:'When you send, you sign in to track the request from your account',goAcct:'Open my account',ask:'Priced on request',chooseQuote:'Request a quote',chooseMeet:'Request a meeting',from:'From',featured:'Most requested',watch:'Watch: ',all:'All',
        svc:{editing:'Editing',motion:'Motion',films:'Films',digital:'Web & apps'},total:'Estimated total',quote:'Based on brief',refs:'Files and references',rmRef:'Remove',uploading:'Uploading files',upNote:'Some files could not be uploaded; you can add them from «Track your request»',tooBig:'Over 20 MB: share it as a link',badType:'Accepted here: images, PDF, short video, audio, or a ZIP',maxFiles:'Up to 8 files',refsMsg:'References and files sent with the request',filesL:'Attached files',
        sending:'Sending…',sent:'We have your request',gotStep:'Request received',now:'Now',stepOf:'Step {n} of 3',notSet:'Not set',later:'To be agreed',copiedNo:'Request number copied',
        offline:'Your request is ready',offlineP:'We copied your request details. Send them to us on Instagram and we will reply with a clear plan.',copy:'Copy details',copied:'Copied',openIG:'Open Instagram',
        pickFirst:'Choose a service first',reel:'Showreel',watchReel:'Watch the showreel',brief:'Brief',challenge:'Challenge',idea:'Idea',execution:'Execution',result:'Result',wa:'Message us on WhatsApp',draft:'You are viewing a draft from the admin panel.',exit:'Exit preview',pkg:'Package',addons:'Add-ons',none:'None',qty:'Number of videos',platform:'Platform',payPref:'Preferred payment',any:'Decide later',next:'What happens after you send?',email:'Email',ig:'Instagram',orderT:'Your request'}
  }[lang];
  var ICON={
    editing:'<svg viewBox="0 0 24 24"><rect x="3" y="6" width="7.5" height="4.5" rx="1.2"/><rect x="12.5" y="6" width="8.5" height="4.5" rx="1.2"/><rect x="3" y="13.5" width="11" height="4.5" rx="1.2"/><rect x="16" y="13.5" width="5" height="4.5" rx="1.2"/><path d="M11.5 4.2v16.3"/><path class="fill" d="M9.9 2.8h3.2l-1.6 1.9z"/></svg>',
    motion:'<svg viewBox="0 0 24 24"><path d="M4.5 18.5C7 9 12 7.5 13 12s5.5 3.5 6.5-6.5"/><path d="M4.5 18.5 6.6 11.9M19.5 5.5 16.9 10.6" stroke-dasharray="1.6 1.8"/><rect x="3" y="17" width="3" height="3" rx=".6"/><rect x="18" y="4" width="3" height="3" rx=".6"/><circle class="fill" cx="13" cy="12" r="1.5"/></svg>',
    social:'<svg viewBox="0 0 24 24"><rect x="6.5" y="2.5" width="11" height="19" rx="2.8"/><path d="M9.2 5.2h5.6" stroke-width="1.2"/><path class="fill" d="M10.6 9.6v5l4.1-2.5z"/><path d="M9.5 18.4h5" stroke-width="1.2"/></svg>',
    films:'<svg viewBox="0 0 24 24"><rect x="3.5" y="10.5" width="17" height="10" rx="1.6"/><path d="M3.7 10.2 4.9 5.4 20.3 8.9 19.9 10.5"/><path d="M8.6 6.3 7.8 10.2M13.2 7.3l-.8 3.2M17.6 8.3l-.5 2.2"/><path d="M7 14.5h6M7 17.2h4" stroke-width="1.2"/></svg>'};
  var ARW=AR?'←':'→';

  function esc(t){ return String(t==null?'':t).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]}); }
  function DC(){ return (C.digital&&C.digital.case)||{}; }
  function DW(){ return (C.digital&&C.digital.wing)||{}; }
  function DGO(){ return (C.digital&&C.digital.order)||{}; }
  function L(v){ return v==null? '' : (typeof v==='object'&&!Array.isArray(v)&&('ar' in v||'en' in v))? (v[lang]!=null&&v[lang]!==''? v[lang] : (v.ar||v.en||'')) : v; }
  function get(o,path){ return path.split('.').reduce(function(a,k){return a==null?a:a[k]},o); }
  function url(p){ return !p? '' : /^(https?:|data:|blob:|\/)/.test(p)? p : BASE+p; }
  // the visitor's currency, picked next to the language: prices are stored in dollars; Gulf currencies are pegged, the Syrian pound follows the daily rate (/api/fx)
  var FX={'$':1,AED:3.6725,SAR:3.75,QAR:3.64,KWD:0.307,BHD:0.376,OMR:0.3845,SYP:0}, VC='$';
  try{ localStorage.removeItem('eb-cur'); VC=sessionStorage.getItem('eb-cur')||'$'; var sy=JSON.parse(localStorage.getItem('eb-syp')||'null'); if(sy&&Date.now()-sy.t<12*36e5) FX.SYP=+sy.r; }catch(_){}
  if(!(VC in FX)) VC='$';
  function getSyp(){ return fetch('/api/fx').then(function(r){ return r.json(); }).then(function(j){ if(+j.SYP){ FX.SYP=+j.SYP; try{ localStorage.setItem('eb-syp',JSON.stringify({r:FX.SYP,t:Date.now()})); }catch(_){} } }).catch(function(){}); }
  if(VC==='SYP'&&!FX.SYP) getSyp().then(function(){ if(FX.SYP) repaintPrices(); else VC='$'; });
  /* ---- support window: lives in assets/js/support.js (shared with the team space), loaded the first time it opens.
     shortcut: the ?v below is set by hand; change it whenever support.js changes ---- */
  var supWho=null; window.addEventListener('eb:who',function(e){ supWho=e.detail||null; });
  window.EBSupOpen=function(){ supOpen(); };
  function supOpen(){ var go=function(){ window.EBSupport.open(supWho); }; if(window.EBSupport) return go(); var s=document.createElement('script'); s.src=BASE+'assets/js/support.js?v=b5111ded'; s.onload=go; document.head.appendChild(s); }
  function money(c,n){ if(c==='$'&&VC!=='$'&&FX[VC]&&n!==''&&isFinite(+n)){ var v=+n*FX[VC]; n=VC==='SYP'?Math.round(v/100)*100:FX[VC]<1?Math.round(v*10)/10:Math.round(v); c=VC; }
    var s=isFinite(+n)?(+n).toLocaleString('en-US'):n; return AR? s+' '+c : (c.length>1?c+' ':c)+s; }
  var CURN=AR?{'$':'دولار أمريكي',AED:'درهم إماراتي',SAR:'ريال سعودي',QAR:'ريال قطري',KWD:'دينار كويتي',BHD:'دينار بحريني',OMR:'ريال عُماني',SYP:'ليرة سورية'}:{'$':'US dollar',AED:'UAE dirham',SAR:'Saudi riyal',QAR:'Qatari riyal',KWD:'Kuwaiti dinar',BHD:'Bahraini dinar',OMR:'Omani rial',SYP:'Syrian pound'};
  // a currency picker with flags, mounted wherever a price is being agreed or paid (order form, invoices)
  function curPicker(host){ if(!host||host.querySelector('.curpick')) return; var s=document.createElement('select'); s.className='curpick'; s.setAttribute('aria-label',AR?'العملة':'Currency');
    s.innerHTML=Object.keys(FX).map(function(k){ return '<option value="'+k+'"'+(k===VC?' selected':'')+'>'+CURN[k]+' · '+(k==='$'?'USD':k)+'</option>'; }).join(''); host.appendChild(s);
    s.onchange=function(){ var v=s.value; try{ sessionStorage.setItem('eb-cur',v); }catch(_){} (v==='SYP'&&!FX.SYP?getSyp():Promise.resolve()).then(function(){ if(v==='SYP'&&!FX.SYP) return; swapCur(v); }); };
    dsel(s,function(v){ return window.EB_FLAG?EB_FLAG((window.EB_CUR_FLAG||{})[v]):''; },host.classList.contains('mini')?function(v){ return v==='$'?'USD':v; }:null); }
  // fade the numbers out, swap them, fade back in (the page and its scroll stay where they are)
  function swapCur(v){ var r=document.documentElement; r.classList.add('cur-swap'); setTimeout(function(){ VC=v; repaintPrices(); [].forEach.call(document.querySelectorAll('.curpick'),function(o){ if(o.value!==v){ o.value=v; o._d&&o._d._draw(); } }); window.dispatchEvent(new CustomEvent('eb:cur',{detail:v})); requestAnimationFrame(function(){ r.classList.remove('cur-swap'); }); },140); }
  function repaintPrices(){ var P=C.packages||{}, cur=P.currency||'$';
    [].forEach.call(document.querySelectorAll('.pkg[data-id]'),function(b){ var p=(P.items||[]).filter(function(x){ return x.id===b.dataset.id; })[0], pr=b.querySelector('.price'); if(p&&pr) pr.innerHTML=priceHtml(p); });
    [].forEach.call(document.querySelectorAll('#addons input'),function(i){ var a=(P.addons||[]).filter(function(x){ return x.id===i.value; })[0], b=i.parentNode.querySelector('b'); if(a&&b&&a.type!=='percent') b.textContent='+'+money(cur,a.price); });
    if(selected) pick(selected); }
  window.EBCur={pick:curPicker,code:function(){ return VC; },conv:function(n){ return VC!=='$'&&FX[VC]?money('$',n):''; }};
  function ratio(r){ var m=/^(\d+(?:\.\d+)?)[:\/](\d+(?:\.\d+)?)$/.exec(r||''); return m?m[1]+'/'+m[2]:'16/10'; }

  var C=null, REV=null;
  try{ C=JSON.parse(document.getElementById('eb-seed').textContent); }catch(e){ C={}; }
  var isDraft=false;
  try{ if(localStorage.getItem('eb-preview')==='1'){ var d=JSON.parse(localStorage.getItem('eb-draft')||'null'); if(d){ C=d; isDraft=true; } } }catch(e){}

  /* ---------------- renderers ---------------- */
  var R={
    stats:function(el){ var s=C.stats||[]; el.style.setProperty('--n',Math.min(s.length,4)||1);
      // the figures (1 Dec, Laith: metal, through the blink's opening, counting; no drawn lids): statchrome.js draws each one in chrome
      // into its canvas; the text under it is what readers and a browser without WebGL get; the + and any unit sit small after the digits
      el.innerHTML=s.map(function(x){ var v=String(x.value==null?'':x.value), m=/^(\D*)(\d+(?:[.,]\d+)?)(.*)$/.exec(v),
          n=m? '<span class="v">'+esc(m[2])+'</span>'+(m[1]+m[3]?'<i>'+esc(m[1]+m[3])+'</i>':'') : esc(v);
        return '<div class="stat"><div class="sm"><canvas aria-hidden="true"></canvas><b data-count="'+esc(v)+'">'+n+'</b><i class="hz" aria-hidden="true"></i></div><span>'+esc(String(L(x.label)||'').trim())+'</span></div>'}).join(''); el.hidden=!s.length;   // trimmed: a stray space would pull the centred label off the number
      countUp(el,(C.layout||{}).countUp!==false); },
    'services-cards':function(el){ var mode=el.dataset.mode||'teaser';
      el.innerHTML=(C.services||[]).map(function(s){
        return '<a class="card glass rv" href="service-'+esc(s.id)+'"><div class="icon glass">'+(ICON[s.id]||ICON.editing)+'</div><span class="k">'+esc(s.label)+'</span><h3>'+esc(L(s.name))+'</h3><p>'+esc(L(mode==='full'?s.body:s.short))+'</p>'+
          (mode==='full'?'<ul class="tags">'+(L(s.tags)||[]).map(function(t){return '<li>'+esc(t)+'</li>'}).join('')+'</ul>':'')+
          '<span class="more">'+UI.details+' <span class="arr">'+ARW+'</span></span></a>'; }).join('')+(mode==='full'?R.dwCard():'');
      el.style.gridTemplateColumns=(C.services||[]).length===4&&innerWidth>980?'repeat(4,1fr)':''; },
    process:function(el){ var st=(C.process&&C.process.steps)||[], n=st.length;
      el.innerHTML=st.map(function(s,i){return '<li class="step glass rv"><span class="n">'+String(i+1).padStart(2,'0')+' / '+String(n).padStart(2,'0')+'</span><h3>'+esc(L(s.h))+'</h3><div class="cut"></div><p>'+esc(L(s.p))+'</p></li>'}).join(''); },
    values:function(el){ el.innerHTML=(L(C.about&&C.about.values)||[]).map(function(v){return '<li class="glass">'+esc(v)+'</li>'}).join(''); },
    bio:function(el){ el.innerHTML=(L(C.about&&C.about.bio)||[]).map(function(p){return '<p>'+esc(p)+'</p>'}).join(''); },
    payments:function(el){ var m=((C.payments&&C.payments.methods)||[]).filter(function(x){return x.enabled!==false});
      el.innerHTML=m.map(function(x){ return '<li class="paym" title="'+esc(x.name)+'"><span class="pic">'+payIcon(x)+'</span><span class="pname">'+esc(x.name)+'</span></li>'; }).join(''); },
    'pay-strip':function(el){ var m=((C.payments&&C.payments.methods)||[]).filter(function(x){return x.enabled!==false});
      el.innerHTML=m.map(function(x){ return '<li title="'+esc(x.name)+'" aria-label="'+esc(x.name)+'">'+payIcon(x)+'</li>'; }).join(''); },
    brief:function(el){ el.innerHTML=((C.contact&&C.contact.brief)||[]).map(function(b){return '<li class="glass rv"><span class="k">'+esc(b.k)+'</span><h3>'+esc(L(b.h))+'</h3><p>'+esc(L(b.p))+'</p></li>'}).join(''); },
    'svc-tags':function(el,s){ el.innerHTML=(L(s.tags)||[]).map(function(t){return '<li>'+esc(t)+'</li>'}).join(''); },
    'svc-deliver':function(el,s){ el.innerHTML=(L(s.deliverables)||[]).map(function(t){return '<li class="glass rv">'+esc(t)+'</li>'}).join(''); },
    'svc-tools':function(el,s){ el.innerHTML=(s.tools||[]).map(function(t){ var ab=t.replace(/[^A-Za-z ]/g,'').split(' ').map(function(w){return w[0]||''}).join('').slice(0,2)||t.slice(0,2);
      var ic=appIcon(t); return '<li class="glass">'+(ic||'<i>'+esc(ab)+'</i>')+esc(t)+'</li>'}).join(''); },
    'svc-packages':function(el,s){ var items=((C.packages&&C.packages.items)||[]).filter(function(p){return p.service===s.id});
      el.innerHTML=items.map(function(p){return pkgCard(p,true)}).join(''); el.closest('section').hidden=!items.length; },
    'svc-nav':function(el,s){ el.innerHTML=(C.services||[]).map(function(x){return '<a class="glass" href="service-'+esc(x.id)+'"'+(x.id===s.id?' aria-current="page"':'')+'>'+esc(L(x.name))+'</a>'}).join(''); },
    faq:function(el){ var it=(C.faq&&C.faq.items)||[]; el.innerHTML=it.map(function(f,i){ return '<details class="qa glass rv"'+(i===0?' open':'')+'><summary><span>'+esc(L(f.q))+'</span><i aria-hidden="true"></i></summary><div class="a">'+esc(L(f.a)).replace(/\n/g,'<br>')+'</div></details>'; }).join('');
      var s=el.closest('section'); if(s) s.hidden=!it.length; },
    // the case study (Eyeblink Digital): «what we built», an index to each part, then the parts (promise, list, picture); page.cjs writes the same
    dcBuilt:function(el){ var B=(C.digital&&C.digital.case&&C.digital.case.built)||{}, it=B.items||[], nn=function(i){ return (i<9?'0':'')+(i+1); };
      el.innerHTML='<nav class="dc-index" aria-label="'+esc(L(B.h))+'">'+it.map(function(m,i){ return '<button type="button" data-go="dc-'+esc(m.key||i)+'"><i>'+nn(i)+'</i>'+esc(L(m.name))+'</button>'; }).join('')+'</nav>'+
        it.map(function(m,i){ var img=L(m.img), li=(L(m.list)||[]).map(function(x){ return '<li>'+esc(x)+'</li>'; }).join('');
          return '<article class="dc-mod '+esc(m.shape||'wide')+(img?'':' noimg')+'" id="dc-'+esc(m.key||i)+'"><div class="dc-mod-tx"><span class="dc-mod-n">'+nn(i)+'</span><span class="eyebrow">'+esc(m.eyebrow||'')+'</span><h3>'+esc(L(m.name))+'</h3><p>'+esc(L(m.p))+'</p><ul>'+li+'</ul></div>'+
            (img?'<figure class="dc-mod-img"><img src="'+esc(url(img))+'" alt="" loading="lazy" decoding="async"></figure>':'')+'</article>'; }).join('');
      el.onclick=function(e){ var b=e.target.closest('[data-go]'), t=b&&document.getElementById(b.dataset.go); if(t) t.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'}); }; },
    dcApproach:function(el){ el.innerHTML=((DC().approach||{}).items||[]).map(function(x,i){ return '<li><span class="n">'+(i<9?'0':'')+(i+1)+'</span><span class="eyebrow">'+esc(x.eyebrow||'')+'</span><b>'+esc(L(x.name))+'</b><span>'+esc(L(x.p))+'</span></li>'; }).join(''); },
    dcDesign:function(el){ el.innerHTML=(L((DC().design||{}).points)||[]).map(function(x){ return '<li>'+esc(x)+'</li>'; }).join(''); },
    dcDevices:function(el){ var g=((DC().design||{}).img)||{}, f=function(c,p){ return '<figure class="'+c+'"><img src="'+esc(url(L(p)))+'" alt="" loading="lazy" decoding="async"></figure>'; };
      el.innerHTML=f('dc-dev-pc',g.pc)+f('dc-dev-ph',g.ph); },
    dcTech:function(el){ el.innerHTML=((DC().tech||{}).items||[]).map(function(x){ return '<li><i>'+esc(x.eyebrow||'')+'</i><b>'+esc(L(x.name))+'</b><span>'+esc(L(x.p))+'</span></li>'; }).join(''); },
    // the gallery: real screens; phones side by side in a row of their own
    dcGallery:function(el){ var out='', ph='', shot=function(x){ return '<figure class="dc-shot '+esc(x.size||'half')+'"><img src="'+esc(url(L(x.img)))+'" alt="'+esc(L(x.cap))+'" loading="lazy" decoding="async"><figcaption>'+esc(L(x.cap))+'</figcaption></figure>'; };
      ((DC().gallery||{}).items||[]).forEach(function(x){ if(x.size==='phone'){ ph+=shot(x); return; } if(ph){ out+='<div class="dc-gal-phones">'+ph+'</div>'; ph=''; } out+=shot(x); });
      el.innerHTML=out+(ph?'<div class="dc-gal-phones">'+ph+'</div>':''); },
    dwStack:function(el){ el.innerHTML=((DW().layers||{}).items||[]).map(function(m){ return '<i class="dw-sl"><b><span>'+esc(L(m.short)||L(m.name))+'</span></b></i>'; }).join(''); },
    dwLayers:function(el){ el.innerHTML=((DW().layers||{}).items||[]).map(function(m,i){ return '<li class="dw-ly"><span class="dw-n">0'+(i+1)+'</span><span class="eyebrow">'+esc(m.eyebrow||'')+'</span><h3>'+esc(L(m.name))+'</h3><p>'+esc(L(m.p))+'</p><ul>'+(L(m.list)||[]).map(function(x){ return '<li>'+esc(x)+'</li>'; }).join('')+'</ul></li>'; }).join(''); },
    dwTypes:function(el){ var T=DW().types||{}; el.innerHTML=(T.items||[]).map(function(m){ return '<article class="dw-type"><span class="eyebrow">'+esc(m.eyebrow||'')+'</span><h3>'+esc(L(m.name))+'</h3><p>'+esc(L(m.p))+'</p><div class="dw-tech"><b>'+esc(m.tech||'')+'</b><span>'+esc(L(m.why))+'</span></div><div class="dw-price">'+esc(L(m.price)||L(T.price))+'</div></article>'; }).join(''); },
    dwStages:function(el){ var J=DW().journey||{}; el.innerHTML=(J.items||[]).map(function(x,i){ return '<li><span class="dw-n">'+(i<9?'0':'')+(i+1)+'</span><div class="dw-sh">'+(x.term?'<span class="eyebrow">'+esc(x.term)+'</span>':'')+'<h3>'+esc(L(x.name))+'</h3></div><p>'+esc(L(x.do))+'</p><dl><div><dt>'+esc(L(J.get))+'</dt><dd>'+esc(L(x.get))+'</dd></div><div><dt>'+esc(L(J.ok))+'</dt><dd>'+esc(L(x.ok))+'</dd></div></dl></li>'; }).join(''); },
    dwPromises:function(el){ el.innerHTML=((DW().journey||{}).promises||[]).map(function(x){ return '<div><h3>'+esc(L(x.h))+'</h3><p>'+esc(L(x.p))+'</p></div>'; }).join(''); },
    // the services page's card for the wing: the nav's own mark (exact), the line, and five small layers
    dwCard:function(){ var W=DW(), c=W.card, mk=document.querySelector('.brand .eb-mark'); if(!c) return '';
      return '<a class="card glass dwcard" href="digital"><div class="dwc-tx"><div class="dw-lock">'+(mk?mk.outerHTML:'')+'<span class="wm">EYEBLINK<span>DIGITAL</span></span></div><span class="dw-sub">'+esc(L(W.sub))+'</span><h3>'+L(W.h1)+'</h3><p>'+esc(L(c.p))+'</p>'+
        '<ul class="tags">'+(L(c.tags)||[]).map(function(t){ return '<li>'+esc(t)+'</li>'; }).join('')+'</ul><span class="more">'+esc(L(c.more))+' <span class="arr">'+ARW+'</span></span></div><div class="dw-stk" aria-hidden="true">'+'<i class="dw-sl"></i>'.repeat(5)+'</div></a>'; },
    reviews:function(el){ var s=el.closest('section'); if(s&&!REV) s.hidden=true;
      var draw=function(){ var list=(REV||[]).slice(0,9); if(s) s.hidden=!list.length||s.dataset.off==='1';
        el.innerHTML=list.map(function(r){ return '<figure class="rev glass rv"><div class="stars" aria-label="'+r.stars+'/5">'+'★★★★★'.slice(0,r.stars)+'<span>'+'★★★★★'.slice(r.stars)+'</span></div>'+
          (r.text?'<blockquote>'+esc(r.text)+'</blockquote>':'')+'<figcaption><b>'+esc(r.name)+'</b>'+(r.service?'<span>'+esc(r.service)+'</span>':'')+'</figcaption></figure>'; }).join('');
        if(window.EB&&EB.refresh) EB.refresh(); };
      if(REV) return draw();
      if(!/^https?:/.test(location.protocol)) return;
      fetch(BASE+'api/reviews').then(function(r){ return r.ok?r.json():[]; }).then(function(j){ REV=Array.isArray(j)?j:[]; draw(); }).catch(function(){}); },
    packages:function(el){ var k=el.dataset.kind, it=((C.packages&&C.packages.items)||[]).filter(function(p){return !k||kind(p)===k});
      el.innerHTML=it.map(function(p){return pkgCard(p,false,k==='package')}).join(''); el.hidden=!it.length; },
    // the price list's switch: visual production or Eyeblink Digital (only when there are digital packages); #digital, or a digital
    // package's own link, opens on Digital
    pkgTabs:function(el){ var it=(C.packages&&C.packages.items)||[], w=el.parentNode, has=it.some(function(p){ return p.service==='digital'; });
      el.hidden=!has; if(!has){ w.removeAttribute('data-tab'); return; }
      el.innerHTML='<button type="button" role="tab" data-tab="video">'+esc(L(DGO().tabVideo)||'')+'</button><button type="button" role="tab" data-tab="digital"><span class="lat">EYEBLINK DIGITAL</span></button>';
      var h=(location.hash||'').slice(1), dig=h==='digital'||it.some(function(p){ return p.service==='digital'&&p.id===h; });
      var set=function(t){ w.setAttribute('data-tab',t); [].forEach.call(el.children,function(b){ b.setAttribute('aria-selected',String(b.dataset.tab===t)); }); };
      set(w.getAttribute('data-tab')||(dig?'digital':'video'));
      el.onclick=function(e){ var b=e.target.closest('[data-tab]'); if(b) set(b.dataset.tab); }; },
    'packages-teaser':function(el){ var it=((C.packages&&C.packages.items)||[]).slice(0,3); el.innerHTML=it.map(function(p){return pkgCard(p,true)}).join(''); }
  };
  // generic method icons; an uploaded logo (admin → payment methods) replaces them
  var PAYI={
    paypal:'<svg viewBox="0 0 24 24"><path d="M4 7.5h16v11H4z"/><path d="M4 11h16"/><path d="M7.5 15h3"/></svg>',
    binance:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5 16.5 12 12 16.5 7.5 12z"/></svg>',
    westernunion:'<svg viewBox="0 0 24 24"><path d="M4 9.5 12 5l8 4.5"/><path d="M5.5 10v7M9.5 10v7M14.5 10v7M18.5 10v7"/><path d="M4 19h16"/></svg>',
    visa:'<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12.5" rx="2.5"/><path d="M3 10h18"/><path d="M6.5 15h4"/></svg>',
    mastercard:'<svg viewBox="0 0 24 24"><circle cx="9.5" cy="12" r="5"/><circle cx="14.5" cy="12" r="5"/></svg>',
    _:'<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12.5" rx="2.5"/><path d="M3 10h18"/></svg>'};
  // real brand marks (assets/js/brands.js, Simple Icons CC0); dark marks sit on a light tile so they stay readable
  var BR=window.EB_BRANDS||{};
  function bkey(n){ var k=String(n||'').toLowerCase().replace(/adobe|resolve|\bpro\b|\bcc\b/g,'').replace(/[^a-z]/g,''); return BR[k]?k:''; }
  function lum(h){ h=h.replace('#',''); var r=parseInt(h.substr(0,2),16)/255,g=parseInt(h.substr(2,2),16)/255,b=parseInt(h.substr(4,2),16)/255; return .2126*r+.7152*g+.0722*b; }
  // social apps drawn as their current app icons (colour tile / badge), not flat single-colour marks
  function sg(b,s,fill,extra){ return '<g transform="translate(12 12) scale('+s+') translate(-12 -12)"><path d="'+b.p+'" style="fill:'+fill+'"'+(extra||'')+'/></g>'; }
  var GID=0;
  var SOC={
    instagram:function(b){ var g=++GID; return '<defs><radialGradient id="igg'+g+'" cx="30%" cy="107%" r="150%"><stop offset="0" stop-color="#FFDD55"/><stop offset=".1" stop-color="#FFDD55"/><stop offset=".5" stop-color="#FF543E"/><stop offset="1" stop-color="#C837AB"/></radialGradient><radialGradient id="igb'+g+'" cx="-10%" cy="0%" r="70%"><stop offset="0" stop-color="#3771C8"/><stop offset="1" stop-color="#3771C8" stop-opacity="0"/></radialGradient></defs><rect width="24" height="24" rx="6.5" fill="url(#igg'+g+')"/><rect width="24" height="24" rx="6.5" fill="url(#igb'+g+')"/>'+sg(b,.66,'#fff'); },
    facebook:function(b){ return '<circle cx="12" cy="12" r="10.5" fill="#fff"/><path d="'+b.p+'" style="fill:#0866FF"/>'; },
    youtube:function(b){ return '<rect x="8" y="7.5" width="9" height="9" fill="#fff"/><path d="'+b.p+'" style="fill:#FF0000"/>'; },
    tiktok:function(b){ return '<rect width="24" height="24" rx="6" fill="#000"/><g transform="translate(-.55 -.45)">'+sg(b,.62,'#25F4EE')+'</g><g transform="translate(.55 .45)">'+sg(b,.62,'#FE2C55')+'</g>'+sg(b,.62,'#fff'); },
    snapchat:function(b){ return '<rect width="24" height="24" rx="6" fill="#FFFC00"/>'+sg(b,.68,'#fff',' stroke="#000" stroke-width="1.3" stroke-linejoin="round"'); },
    x:function(b){ return '<rect width="24" height="24" rx="6" fill="#000"/>'+sg(b,.55,'#fff'); },
    threads:function(b){ return '<rect width="24" height="24" rx="6" fill="#000"/>'+sg(b,.6,'#fff'); },
    whatsapp:function(b){ return '<circle cx="12" cy="12" r="9.6" fill="#fff"/><path d="'+b.p+'" style="fill:#25D366"/>'; },
    telegram:function(b){ return '<circle cx="12" cy="12" r="10" fill="#fff"/><path d="'+b.p+'" style="fill:#26A5E4"/>'; },
    linkedin:function(b){ return '<rect x="2" y="2" width="20" height="20" fill="#fff"/><path d="'+b.p+'" style="fill:#0A66C2"/>'; },
    pinterest:function(b){ return '<circle cx="12" cy="12" r="10.5" fill="#fff"/><path d="'+b.p+'" style="fill:#E60023"/>'; },
    behance:function(b){ return '<rect width="24" height="24" rx="6" fill="#1769FF"/>'+sg(b,.62,'#fff'); },
    vimeo:function(b){ return '<rect width="24" height="24" rx="6" fill="#17D5FF"/>'+sg(b,.6,'#fff'); }};
  function brand(k){ var b=BR[k]; if(!b) return '';
    if(SOC[k]) return '<i class="bt soc" data-k="'+k+'"><svg viewBox="0 0 24 24" aria-hidden="true">'+SOC[k](b)+'</svg></i>'; return '<i class="bt'+(lum(b.h)<.28?' lt':'')+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path style="fill:'+b.h+'" d="'+b.p+'"/></svg></i>'; }
  window.EBBrand=brand; window.EBBkey=bkey;
  // the tools as their real app icons: Adobe's dark tile with coloured letters (2024+ icons), Resolve's colour petals
  var APP={premiere:['#00005B','#9999FF'],aftereffects:['#00005B','#9999FF'],photoshop:['#001E36','#31A8FF'],illustrator:['#330000','#FF9A00'],audition:['#00005B','#9999FF'],indesign:['#49021F','#FF3366'],lightroom:['#001E36','#31A8FF']};
  function appIcon(name){
    var up=((C.toolLogos||[]).filter(function(x){ return x.logo&&String(x.name||'').trim().toLowerCase()===String(name).trim().toLowerCase(); })[0]);
    if(up) return '<i class="bt app img"><img alt="" src="'+esc(url(up.logo))+'"></i>';
    var k=bkey(name), b=BR[k]; if(!b) return '';
    if(APP[k]) return '<i class="bt app"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2.5" width="20" height="19" rx="3" fill="'+APP[k][1]+'"/><path fill="'+APP[k][0]+'" d="'+b.p+'"/></svg></i>';
    if(k==='davinci'){ var gd='dvr'+(++GID); return '<i class="bt app" style="background:#1b1d22"><svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="'+gd+'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF6B3D"/><stop offset=".5" stop-color="#3FA9F5"/><stop offset="1" stop-color="#7ED957"/></linearGradient></defs><path fill="url(#'+gd+')" d="'+b.p+'"/></svg></i>'; }
    return brand(k); }
  function payIcon(x){ return x.logo? '<img alt="'+esc(x.name)+'" src="'+esc(url(x.logo))+'">' : (bkey(x.id)? brand(bkey(x.id)) : (PAYI[x.id]||PAYI._)); }
  // contact chips: Instagram, e-mail, WhatsApp (when a number is set) — used by the CTA band and the contact page
  var MAILI='<i class="bt mail"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2.6"/><path d="m4 7 8 6 8-6"/></svg></i>';
  // the contact page: one card with the e-mail (the panel's, else info@), Instagram, how we work and when we reply
  function contactCard(S){ var ig=(C.site&&C.site.instagram)||'eyeblnk', em=S.email||'info@eyeblinkstudio.com';
    return '<div class="cinfo glass"><div><small>EMAIL</small><a class="latin" href="mailto:'+esc(em)+'">'+esc(em)+'</a><em>'+UI.cMail+'</em></div>'+
      '<div><small>INSTAGRAM</small><a class="latin" href="https://instagram.com/'+esc(ig)+'" target="_blank" rel="noopener">@'+esc(ig)+'</a><em>'+UI.cIg+'</em></div>'+
      '<div><small>STUDIO</small><b>'+UI.cWhere+'</b><em>'+UI.cWhereS+'</em></div><div><small>REPLY</small><b>'+UI.cReply+'</b><em>'+UI.cReplyS+'</em></div></div>'; }
  // under the payment methods: who pays the transfer fees (set in the panel), and the refund policy
  function renderFee(){ var el=document.querySelector('[data-fee]'); if(!el) return; var f=(C.payments||{}).fees, t=f==='client'?UI.feeClient:f==='studio'?UI.feeStudio:'';
    el.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg><span>'+(t?esc(t)+' · ':'')+'<a href="refund">'+UI.refund+'</a></span>'; el.hidden=false; }
  // the hero's words that take turns on the blink (panel: «كلمات الرمشة»); never set → the studio's four, one word → no change
  var CUTW={ar:'مشاهد، إعلانات، قصص، تجارب',en:'scenes, ads, stories, experiences'}, cutI=0;
  function cutWords(){ var h=C.hero||{}, v=h.words==null? CUTW[lang] : L(h.words); return String(v||'').split(/[،,]/).map(function(x){ return x.trim(); }).filter(Boolean); }
  document.addEventListener('eb:shut',function(){ var g=document.querySelector('.hero h1 .grad'), W=cutWords(); if(!g||W.length<2) return;
    if(g.dataset.rest==null){ var t=g.textContent.trim(), i=t.search(/\s/); g.dataset.rest=i<0?'':t.slice(i); cutI=0; }
    cutI=(cutI+1)%W.length; g.textContent=W[cutI]+g.dataset.rest; });
  // the lead: what follows a blank line is the studio's signature (quieter, a thin line beside it); on phones it folds under «read our view»
  function heroLead(){ var p=document.querySelector('.hero .lead[data-t="hero.lead"]'); if(!p) return;
    var parts=String(L(get(C,'hero.lead'))||'').split(/\n\s*\n/), sig=parts.slice(1).join(' ').trim(), s=p.nextElementSibling;
    if(!s||!s.classList.contains('lead-sig')){ s=document.createElement('div'); s.className='lead-sig'; s.innerHTML='<p></p><button type="button" class="lead-more" aria-expanded="false"><span class="t1">'+(AR?'اقرأ رؤيتنا':'Read our view')+'</span><span class="t2">'+(AR?'إخفاء':'Hide')+'</span><svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5l3 3 3-3"/></svg></button>'; p.after(s);
      s.querySelector('.lead-more').onclick=function(){ var o=s.classList.toggle('open'); p.classList.toggle('open',o); this.setAttribute('aria-expanded',o); }; }
    s.hidden=!sig; s.querySelector('p').innerHTML=sig;
    p.innerHTML=parts[0].trim(); }
  // the ways to reach us are icons only (6 Dec, Laith): the name is the button's label, the handle and number stay off the page
  function chips(S){ var h='', ig=(C.site&&C.site.instagram)||'eyeblnk', a=function(href,ic,name,ext){ return '<a class="chip ico glass" href="'+href+'"'+(ext?' target="_blank" rel="noopener"':'')+' aria-label="'+esc(name)+'" title="'+esc(name)+'">'+ic+'</a>'; };
    h+=a('https://instagram.com/'+esc(ig),brand('instagram'),UI.ig,1);
    if(S.email) h+=a('mailto:'+esc(S.email),MAILI,UI.email);
    if(S.whatsapp) h+=a('https://wa.me/'+String(S.whatsapp).replace(/[^0-9]/g,''),brand('whatsapp'),'WhatsApp',1);
    return h; }
  // a "package" is a recurring plan; everything else on the price list is a single service
  // how it is priced: «quote» (no number), «from» (a starting price) or «fixed»; unset keeps the old behaviour
  function pmode(p){ var has=p.price!=null&&p.price!==''; if(p.pricing==='quote'||!has) return 'quote'; if(p.pricing==='fixed'||p.pricing==='from') return p.pricing; return kind(p)==='package'?'fixed':'from'; }
  function kind(p){ return p.kind || (p.id==='monthly'||/month/i.test((p.unit&&p.unit.en)||'')? 'package':'service'); }
  function pkgCard(p,link,wide){
    var cur=(C.packages&&C.packages.currency)||'$', has=p.price!=null&&p.price!=='', isPkg=kind(p)==='package';
    var pr='<div class="price">'+priceHtml(p)+'</div>';
    var tag=link?'a':'button', attr=link?' href="pricing#'+esc(p.id)+'"':' type="button" aria-pressed="false"';
    var label=isPkg? UI.month : p.service==='digital'? 'EYEBLINK DIGITAL' : (((C.services||[]).filter(function(s){return s.id===p.service})[0]||{}).label||'SERVICE');
    var top='<span class="pkg-top"><span class="k">'+esc(label)+'</span>'+(p.featured?'<span class="badge">'+UI.featured+'</span>':'')+'</span>';
    return pkgTail(p,link,wide,tag,attr,top,pr,isPkg);
  }
  function priceHtml(p){ var cur=(C.packages&&C.packages.currency)||'$', m=pmode(p), has=m!=='quote', note=L(p.priceText);
    var was=has&&+p.oldPrice>+p.price? '<s class="was">'+esc(money(cur,p.oldPrice))+'</s><span class="off">'+UI.save+' <bdi>'+Math.round((1-p.price/p.oldPrice)*100)+'%</bdi></span>' : '';
    var price=!has? '<b class="ask'+(note?' own':'')+'">'+esc(note||UI.ask)+'</b>' : '<b>'+esc(money(cur,p.price))+'</b><small>'+esc(L(p.unit))+'</small>';
    return (was?'<span class="wasrow">'+was+'</span>':'')+(m==='from'?'<small>'+UI.from+'</small>':'')+price+(m==='from'&&note?'<span class="pnote">'+esc(note)+'</span>':''); }
  function pkgTail(p,link,wide,tag,attr,top,pr,isPkg){
    var btn='<span class="btn '+(p.featured||isPkg?'btn-primary':'btn-glass glass')+' pick">'+(link?UI.details+' <span class="arr">'+ARW+'</span>':(isPkg?UI.choosePkg:pmode(p)==='quote'?(p.service==='digital'?UI.chooseMeet:UI.chooseQuote):UI.choose))+'</span>';
    var feats='<ul>'+(L(p.features)||[]).map(function(f){return '<li>'+esc(f)+'</li>'}).join('')+'</ul>';
    if(wide) return '<'+tag+' class="pkg wide glass rv" data-id="'+esc(p.id)+'" data-svc="'+esc(p.service||'')+'"'+attr+'><div class="w-main">'+top+'<h3>'+esc(L(p.name))+'</h3><p>'+esc(L(p.desc))+'</p>'+feats+'</div><div class="w-side">'+pr+btn+'</div></'+tag+'>';
    return '<'+tag+' class="pkg glass rv'+(p.featured?' featured':'')+'" data-id="'+esc(p.id)+'" data-svc="'+esc(p.service||'')+'"'+attr+'>'+top+'<h3>'+esc(L(p.name))+'</h3>'+pr+'<p>'+esc(L(p.desc))+'</p>'+feats+btn+'</'+tag+'>';
  }

  function renderAll(){
    [].forEach.call(document.querySelectorAll('[data-t]'),function(el){ var v=L(get(C,el.dataset.t)); if(v!==undefined&&v!==null) el.innerHTML=v; });
    heroLead();   // after the texts are in: the lead splits into its two parts
    var svc=SVC_ID? (C.services||[]).filter(function(s){return s.id===SVC_ID})[0] : null;
    if(svc){ [].forEach.call(document.querySelectorAll('[data-s]'),function(el){ el.innerHTML=esc(L(svc[el.dataset.s])); }); }
    [].forEach.call(document.querySelectorAll('[data-list]'),function(el){ var f=R[el.dataset.list]; if(f) f(el,svc||{}); });
    [].forEach.call(document.querySelectorAll('[data-ig]'),function(el){ var h=(C.site&&C.site.instagram)||'eyeblnk'; if(el.tagName==='A') el.href='https://instagram.com/'+h; else el.textContent='@'+h; });
    var S=C.settings||{};
    // the cinema background theme was tried and removed (14 Nov); clear what it may have left in this browser
    try{ localStorage.removeItem('eb-bg'); }catch(_){}
    // the studio sets how strongly the live background shows (0–100, from the panel)
    if(S.bgOpacity!=null&&S.bgOpacity!=='') document.documentElement.style.setProperty('--field-op',Math.max(0,Math.min(100,+S.bgOpacity))/100);
    [].forEach.call(document.querySelectorAll('[data-show]'),function(el){ el.hidden = S[el.dataset.show]===false; });
    [].forEach.call(document.querySelectorAll('[data-cta-links]'),function(el){ el.classList.add('icons'); el.innerHTML=chips(S); });
    [].forEach.call(document.querySelectorAll('[data-contact-extra]'),function(el){ el.innerHTML=contactCard(S); });
    renderFee();
    var of=document.getElementById('order'), oc=document.getElementById('orderClosed');
    if(of&&oc){ var open=S.ordersOpen!==false; of.hidden=!open; oc.hidden=open; }
    var pg=document.body.getAttribute('data-page'), tt=pg&&C.titles&&L(C.titles[pg]); if(tt && tt!=='Eyeblink Studio') document.title=tt;
    applyLayout(pg);
    window.EBC=C;
    // no floating WhatsApp button (27 Nov): WhatsApp lives in the contact card
    // the account page: one tap to tell support what went wrong (the workspace has its own help button in its top bar)
    var hf=document.querySelector('.help-float');
    if(document.querySelector('.acct-page') ){ if(!hf){ hf=document.createElement('a'); hf.className='help-float'; document.body.appendChild(hf); }
      var subj=(AR?'مشكلة تقنية':'Technical issue')+(location.hash.length>1?' · '+decodeURIComponent(location.hash.slice(1)).slice(0,60):'');
      var body=(AR?'ما الذي حدث؟\n\n\n— تفاصيل تساعدنا —\n':'What happened?\n\n\n— details that help us —\n')+'Page: '+location.href+'\nBrowser: '+navigator.userAgent+'\nTime: '+new Date().toISOString();
      hf.href='#support'; hf.onclick=function(e){ e.preventDefault(); supOpen(); };
      hf.innerHTML='<i>?</i><span>'+(AR?'هل يوجد مشكلة؟':'Need help?')+'</span>'; hf.setAttribute('aria-label',AR?'راسل الدعم الفني':'Email support'); }
    else if(hf) hf.remove();
    if(/[?&]support=S-[A-Z0-9]+\.[a-f0-9]{32}/.test(location.search)){ var sp=location.search.match(/support=(S-[A-Z0-9]+)\.([a-f0-9]{32})/); try{ localStorage.setItem('eb-sup',JSON.stringify({id:sp[1],token:sp[2]})); }catch(_){} history.replaceState(null,'',location.pathname+location.hash); supOpen(); }
    // showreel: a button in the hero, plus a small autoplaying preview when one is uploaded
    var H=C.hero||{}, reel=H.reel||{}, rb=document.getElementById('reelBtn'), rc=document.getElementById('reelCard');
    var hasReel=!!(vid(reel)||(reel.type==='mp4'&&reel.src));
    if(rb){ rb.hidden=!hasReel; rb.onclick=function(){ bindLB(); openLB({title:{ar:UI.reel,en:UI.reel},full:reel,ratio:'16:9',poster:H.reelPoster||''}); }; }
    if(rc){ rc.hidden=!(hasReel&&H.reelPreview); if(!rc.hidden){ var rv=rc.querySelector('video'); if(rv.getAttribute('src')!==url(H.reelPreview)) rv.src=url(H.reelPreview); rc.onclick=function(){ rb&&rb.onclick(); }; } }
    renderWork(); renderCase(); setupOrder();
    // links typed in the admin as «pricing.html» point at the clean address the site serves
    [].forEach.call(document.querySelectorAll('a[href]'),function(a){ var h=a.getAttribute('href'); if(/^[\w\/.-]*\.html(?=[#?]|$)/.test(h)) a.setAttribute('href',h.replace(/(^|\/)index\.html/,'$1').replace(/\.html(?=[#?]|$)/,'')||'./'); });
    if(window.EB&&EB.refresh) EB.refresh();
  }

  // the numbers (1 Dec): all together, each seen through an eye that opens on it (its horizon flashing) while it counts from zero, in
  // chrome (statchrome.js) where WebGL is there; then a soft glint crosses the row now and then, while it is on the screen. When the
  // visitor goes back up and they drop below the screen they close at once (nothing is seen closing) and go back to zero, so they open
  // and count again the next time they come up. Without the count (the panel's switch, or «reduce motion») they simply stand there.
  function countUp(box,animate){
    var N=[].map.call(box.querySelectorAll('.stat'),function(st){
      var b=st.querySelector('b[data-count]'), m=b&&/^(\D*)(\d+(?:[.,]\d+)?)(.*)$/.exec(b.dataset.count); if(!m) return null;
      var vv=b.querySelector('.v');
      return { st:st, sm:st.querySelector('.sm'), cv:st.querySelector('canvas'), all:m[2], plus:m[1]+m[3], num:parseFloat(m[2].replace(',','.')), dec:(m[2].split(/[.,]/)[1]||'').length, v:m[2],
        put:function(x){ this.v=x; if(vv) vv.textContent=x; } };
    }).filter(Boolean);
    if(!N.length) return;
    if(box._cuStop) box._cuStop();
    var chrome=!!window.EBChrome&&N.every(function(n){ return (n.ch=window.EBChrome(n.cv)); }), ready=false, sw=2, si=0, raf=0, tm=[], on=false, vis=false, resting=false;
    var EN=document.documentElement.lang==='en', still=!animate||matchMedia('(prefers-reduced-motion: reduce)').matches||!('IntersectionObserver' in window);
    box.classList.toggle('chrome',chrome); box.classList.toggle('cu',!still);
    function size(){ if(chrome) N.forEach(function(n){ n.ch.size(n.sm.clientHeight/1.16); }); }
    function draw(){ if(!chrome||!ready) return; var rr=box.getBoundingClientRect();
      N.forEach(function(n){ var b=n.sm.getBoundingClientRect(); n.ch.draw(n.v,n.plus,sw,si,[b.left-rr.left,b.width,rr.width]); }); }
    function land(){ N.forEach(function(n){ n.put(n.all); n.st.classList.add('open'); }); box.classList.add('counted'); draw(); }
    function zero(){ on=false; resting=false; cancelAnimationFrame(raf); tm.forEach(clearTimeout); tm=[]; si=0;
      box.classList.add('snap'); box.classList.remove('counted'); N.forEach(function(n){ n.st.classList.remove('open'); n.put((0).toFixed(n.dec)); }); void box.offsetWidth; box.classList.remove('snap'); draw(); }
    // the glint: across the row in the reading order
    function glint(){ resting=false; if(!chrome||!vis||!on) return; var s0=performance.now(); cancelAnimationFrame(raf);
      (function f(now){ var q=(now-s0)/1900; if(q>=1){ si=0; draw(); resting=true; tm.push(setTimeout(glint,6500)); return; }
        var e=q*q*(3-2*q); sw=EN? -.12+1.24*e : 1.12-1.24*e; si=Math.sin(Math.PI*q); draw(); raf=requestAnimationFrame(f); })(s0); }
    function play(){ on=true; var t0=performance.now()+60, D=2600;
      N.forEach(function(n,i){ tm.push(setTimeout(function(){ n.st.classList.add('open'); },120+i*170)); });
      cancelAnimationFrame(raf);
      (function f(now){ var k=Math.max(0,Math.min(1,(now-t0)/D)), e=1-Math.pow(1-k,3);
        N.forEach(function(n){ n.put(k<1?(n.num*e).toFixed(n.dec):n.all); }); draw();
        if(k<1) raf=requestAnimationFrame(f); else { box.classList.add('counted'); tm.push(setTimeout(glint,350)); } })(performance.now()); }
    (document.fonts&&document.fonts.load? document.fonts.load('200 80px Oswald') : Promise.resolve()).catch(function(){}).then(function(){ ready=true; size(); if(still) land(); else draw(); });
    var ro=window.ResizeObserver? new ResizeObserver(function(){ size(); draw(); }) : null, io=null; if(ro) ro.observe(box);
    box._cuStop=function(){ if(ro) ro.disconnect(); if(io) io.disconnect(); cancelAnimationFrame(raf); tm.forEach(clearTimeout); tm=[]; };
    if(still) return land();
    zero();
    // on a phone the bar at the bottom covers the screen's last stretch: a number under it is not in view yet
    var dk=document.querySelector('.dock'), cut=dk&&getComputedStyle(dk).display!=='none'? Math.max(0,Math.round(innerHeight-dk.getBoundingClientRect().top)) : 0;
    io=new IntersectionObserver(function(es){ var e=es[0]; vis=e.isIntersecting;
      if(!on&&e.intersectionRatio>=.6) play();
      else if(on&&!e.isIntersecting&&e.boundingClientRect.top>0) zero();
      else if(on&&vis&&resting){ tm.forEach(clearTimeout); tm=[]; glint(); } },{threshold:[0,.6],rootMargin:'0px 0px -'+cut+'px 0px'}).observe(box);
  }
  /* ---------------- layout + look (admin → التصميم والترتيب) ---------------- */
  var ACCENTS={cyan:['#3FE0E8','#8B5CFF','#E07BE0'],violet:['#A78BFA','#5B7CFF','#E07BE0'],gold:['#F5C66B','#E0833F','#E07BE0'],rose:['#FF7AB6','#8B5CFF','#3FE0E8'],mint:['#5EF0B0','#2E9BFF','#8B5CFF']};
  // wording that changed after it was saved from the admin: swap exact old defaults for the current ones
  function applyLayout(pg){
    var Ly=C.layout||{};
    [].forEach.call(document.querySelectorAll('.cta'),function(c){ c.classList.toggle('aurora',(Ly.cta||'aurora')==='aurora'); });
    var a=ACCENTS[Ly.accent]||ACCENTS.cyan; root.style.setProperty('--horizon',a[0]); root.style.setProperty('--dusk',a[1]); root.style.setProperty('--venus',a[2]);
    var f=document.getElementById('field'); if(f) f.style.display= Ly.particles===false? 'none' : '';
    try{ if(Ly.intro===false) localStorage.setItem('eb-nointro','1'); else localStorage.removeItem('eb-nointro'); }catch(_){}
    // menu: order, names, hidden items (header + footer)
    if(Array.isArray(Ly.nav)){
      var ul=document.getElementById('links'), fn=document.querySelector('footer nav');
      Ly.nav.forEach(function(n){
        [ul, fn].forEach(function(box){ if(!box) return;
          var a2=box.querySelector('a[href="'+n.id+'.html"]'); if(!a2) return; var item=box===ul? a2.parentNode : a2;
          if(!a2.dataset.def) a2.dataset.def=a2.textContent;
          var lab=L(n.label); a2.textContent= lab || a2.dataset.def;
          item.hidden = n.show===false; box.appendChild(item); });
        [].forEach.call(document.querySelectorAll('.dock a[href="'+n.id+'"]'),function(d){ d.hidden=n.show===false; var sp=d.querySelector('span'); if(sp){ if(!sp.dataset.def) sp.dataset.def=sp.textContent; sp.textContent=L(n.label)||sp.dataset.def; } });
      });
    }
    // home: section order + visibility
    if(pg==='index' && Array.isArray(Ly.home)){
      var main=document.querySelector('main'), anchor=main&&main.querySelector('.hero');
      Ly.home.forEach(function(s){ var el=main.querySelector('[data-sec="'+s.id+'"]'); if(!el) return;
        el.dataset.off= s.show===false? '1':'';
        if(s.show===false) el.hidden=true;
        anchor.parentNode.insertBefore(el, anchor.nextSibling); anchor=el; });
      // a section the saved order does not know yet (the app, 1 Dec) keeps its place after the one it names
      [].forEach.call(main.querySelectorAll('[data-sec][data-after]'),function(el){ var a=main.querySelector('[data-sec="'+el.dataset.after+'"]');
        if(a&&!Ly.home.some(function(s){ return s.id===el.dataset.sec; })) a.parentNode.insertBefore(el,a.nextSibling); });
    }
  }

  /* ---------------- work ---------------- */
  var lbBound=false;
  // a Vimeo / YouTube link or a bare id → {type,id,hash}
  function vid(f){
    f=f||{}; var raw=String(f.id||f.src||'').trim(), m, t=f.type;
    if(!raw) return null;
    if((m=/vimeo\.com\/(?:.*?\/)?(?:video\/)?(\d{5,})(?:\/([0-9a-f]{6,}))?/i.exec(raw))){ var h=(/[?&]h=([0-9a-f]+)/i.exec(raw)||[])[1]||m[2]||''; return {type:'vimeo',id:m[1],hash:h}; }
    if((m=/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/i.exec(raw))) return {type:'youtube',id:m[1]};
    if(t==='vimeo' && /^\d{5,}$/.test(raw)) return {type:'vimeo',id:raw,hash:''};
    if(t==='youtube' && /^[\w-]{11}$/.test(raw)) return {type:'youtube',id:raw};
    return null;
  }
  function thumbFor(p,img){
    var v=vid(p.full); if(!v) return;
    if(v.type==='youtube'){ img.src='https://i.ytimg.com/vi/'+v.id+'/hqdefault.jpg'; return; }
    var u='https://vimeo.com/'+v.id+(v.hash?'/'+v.hash:'');
    fetch('https://vimeo.com/api/oembed.json?width=1280&url='+encodeURIComponent(u)).then(function(r){return r.ok?r.json():null})
      .then(function(j){ if(j&&j.thumbnail_url) img.src=j.thumbnail_url.replace(/_\d+x\d+/,'_1280'); }).catch(function(){});
  }
  function shape(r){ var a=ratio(r).split('/'), k=(+a[0])/(+a[1]); return k<.95?'tall':k>1.05?'wide':'sq'; }
  /* desk props beside the printed photo, one per service */
  var PROPS={
    films:'<svg class="prop clap" viewBox="0 0 120 100" aria-hidden="true"><g class="arm"><rect x="8" y="20" width="104" height="15" rx="2" fill="#141831"/><path d="M22 20h14l-9 15H13zM50 20h14l-9 15H41zM78 20h14l-9 15H69zM106 20h6v5l-6 10H97z" fill="#EEF2F6"/></g>'+
      '<rect x="8" y="38" width="104" height="58" rx="3" fill="#141831"/><path d="M8 38h104v13H8z" fill="#1d2244"/><path d="M22 38h14l-9 13H13zM50 38h14l-9 13H41zM78 38h14l-9 13H69zM106 38h6v4l-6 9H97z" fill="#EEF2F6"/>'+
      '<path d="M14 66h92M60 58v32" stroke="#EEF2F6" stroke-opacity=".35"/><text x="18" y="64" font-size="6" fill="#AEBBD2" font-family="Oswald,sans-serif" letter-spacing="1">SCENE</text><text x="66" y="64" font-size="6" fill="#AEBBD2" font-family="Oswald,sans-serif" letter-spacing="1">TAKE</text>'+
      '<text x="18" y="84" font-size="15" fill="#EEF2F6" font-family="Oswald,sans-serif">01</text><text x="66" y="84" font-size="15" fill="#3FE0E8" font-family="Oswald,sans-serif">03</text><circle cx="16" cy="44" r="0"/></svg>',
    editing:'<svg class="prop tline" viewBox="0 0 150 76" aria-hidden="true"><rect x="1" y="1" width="148" height="74" rx="7" fill="#0b0f26" stroke="#2a3366"/>'+
      '<path d="M10 14h130" stroke="#2a3366"/><path d="M10 10v4M30 11v3M50 10v4M70 11v3M90 10v4M110 11v3M130 10v4" stroke="#6F7FA0"/>'+
      '<rect x="10" y="22" width="38" height="16" rx="3" fill="#2E62FF"/><rect x="50" y="22" width="26" height="16" rx="3" fill="#8B5CFF"/><rect x="78" y="22" width="52" height="16" rx="3" fill="#2E62FF" fill-opacity=".8"/>'+
      '<rect x="22" y="42" width="44" height="12" rx="3" fill="#3FE0E8" fill-opacity=".75"/><rect x="96" y="42" width="34" height="12" rx="3" fill="#E07BE0" fill-opacity=".7"/>'+
      '<path d="M12 64q4-6 8 0t8 0 8 0 8 0 8 0 8 0 8 0 8 0 8 0 8 0 8 0 8 0 8 0 8 0 8 0 8 0" fill="none" stroke="#3FE0E8" stroke-opacity=".45" stroke-width="1.4"/>'+
      '<g class="head"><path d="M40 6h8l-4 6z" fill="#E07BE0"/><path d="M44 12v58" stroke="#E07BE0" stroke-width="1.6"/></g>'+
      '<g class="razor"><path d="M118 44l18-12 6 8-18 12z" fill="#EEF2F6"/><path d="M124 48l6-4" stroke="#0b0f26" stroke-width="2"/></g></svg>',
    motion:'<svg class="prop graph" viewBox="0 0 130 92" aria-hidden="true"><rect x="1" y="1" width="128" height="90" rx="7" fill="#0b0f26" stroke="#2a3366"/>'+
      '<path d="M12 24h106M12 46h106M12 68h106M38 10v72M64 10v72M90 10v72" stroke="#1d2550"/>'+
      '<path d="M16 76C56 76 64 16 112 16" fill="none" stroke="#2E62FF" stroke-width="2.2"/>'+
      '<path class="trace" pathLength="1" d="M16 76C56 76 64 16 112 16" fill="none" stroke="#3FE0E8" stroke-width="2.4" stroke-linecap="round"/>'+
      '<path d="M16 76H52M112 16H74" stroke="#AEBBD2" stroke-opacity=".6"/><circle cx="52" cy="76" r="2.6" fill="#AEBBD2"/><circle cx="74" cy="16" r="2.6" fill="#AEBBD2"/>'+
      '<rect class="kf" x="11" y="71" width="10" height="10" fill="#E07BE0" transform="rotate(45 16 76)"/><rect class="kf k2" x="107" y="11" width="10" height="10" fill="#E07BE0" transform="rotate(45 112 16)"/></svg>',
    web:'<svg class="prop web" viewBox="0 0 150 104" aria-hidden="true"><rect x="1" y="1" width="148" height="102" rx="9" fill="#0b0f26" stroke="#2a3366"/>'+
      '<path d="M1 20h148" stroke="#2a3366"/><circle cx="13" cy="10.5" r="3" fill="#2a3366"/><circle cx="23" cy="10.5" r="3" fill="#2a3366"/><circle cx="33" cy="10.5" r="3" fill="#2a3366"/>'+
      '<rect x="46" y="6" width="90" height="9" rx="4.5" fill="#141a3c"/><path d="M14 36h34M54 36h22" stroke="#2E62FF" stroke-width="4" stroke-linecap="round"/>'+
      '<path d="M24 50h44M74 50h30" stroke="#AEBBD2" stroke-opacity=".55" stroke-width="4" stroke-linecap="round"/><path d="M24 64h26M56 64h46" stroke="#3FE0E8" stroke-opacity=".8" stroke-width="4" stroke-linecap="round"/>'+
      '<path d="M14 78h30" stroke="#8B5CFF" stroke-width="4" stroke-linecap="round"/><path class="caret" d="M50 72v12" stroke="#3FE0E8" stroke-width="2.4" stroke-linecap="round"/></svg>',
    social:'<svg class="prop phone" viewBox="0 0 70 124" aria-hidden="true"><defs><linearGradient id="ebph" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2E62FF"/><stop offset="1" stop-color="#8B5CFF"/></linearGradient></defs>'+
      '<rect x="2" y="2" width="66" height="120" rx="12" fill="#0b0f26" stroke="#3a4278" stroke-width="2"/><rect x="7" y="8" width="56" height="108" rx="8" fill="url(#ebph)"/><rect x="26" y="11" width="18" height="4" rx="2" fill="#0b0f26"/>'+
      '<path d="M14 98h26M14 104h18" stroke="#EEF2F6" stroke-opacity=".7" stroke-width="2.4" stroke-linecap="round"/><path d="M28 50l14 9-14 9z" fill="#EEF2F6" fill-opacity=".85"/>'+
      '<g class="heart"><path d="M52 92c-6-4-8-7-8-10a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 3-2 6-8 10z" fill="#E07BE0"/></g>'+
      '<g class="hearts"><path d="M50 70c-3-2-4-3.5-4-5a2 2 0 0 1 4-.5 2 2 0 0 1 4 .5c0 1.5-1 3-4 5z" fill="#EEF2F6"/><path d="M56 58c-2.4-1.6-3.2-2.8-3.2-4a1.6 1.6 0 0 1 3.2-.4 1.6 1.6 0 0 1 3.2.4c0 1.2-.8 2.4-3.2 4z" fill="#E07BE0"/></g></svg>'
  };
  function renderWork(){
    var grid=document.getElementById('workGrid'); if(!grid) return;
    deepWork();
    var list=(C.projects||[]).filter(function(p){return p&&!p.private&&L(p.title)&&(p.preview||p.poster||vid(p.full))});   // a private work opens only from its link
    var sim=grid.dataset.similar; if(sim){ var me=(C.projects||[]).filter(function(x){ return x&&x.slug===sim; })[0]||{};
      list=list.filter(function(x){ return x.slug!==sim; }); list=list.filter(function(x){ return x.service===me.service; }).concat(list.filter(function(x){ return x.service!==me.service; })); }
    var limit=+grid.dataset.limit||0, head=document.getElementById('workHead'), filters=document.getElementById('filters');
    // the case study (Eyeblink Digital, 2 Dec): its card comes first on the works page and opens its own page
    var DC=C.digital&&C.digital.case, dcard=!grid.dataset.limit&&!sim&&DC&&DC.onWork!==false&&L(DC.h1)?
      '<div class="pw glass dcard" data-service="digital"><a class="proj slot" href="work/eyeblink-platform" data-service="digital">'+
        '<div class="rec"><span>EYEBLINK DIGITAL</span><b>● CASE 01</b></div>'+
        '<div class="desk wide"><span class="sheet"></span><div class="pol"><i class="tape"></i><div class="ph"><img alt="" loading="lazy" src="'+esc(url('assets/img/digital/case-card-'+lang+'.jpg'))+'"></div>'+
        '<span class="cap">DIGITAL · 2026</span></div>'+PROPS.web+'</div>'+
        '<div><h3>'+esc(L(DC.h1))+'</h3>'+(L(DC.card)?'<span class="soon">'+esc(L(DC.card))+'</span>':'')+'</div></a></div>' : '';
    if(!list.length&&!dcard) return;
    if(limit) list=list.slice(0,limit);
    if(head){ var e=head.querySelector('.eyebrow'); if(e) e.textContent='SELECTED WORK'; var h=head.querySelector('h1,h2'); if(h) h.textContent=L(C.work.filledH); var p=head.querySelector('p'); if(p) p.textContent=L(C.work.filledP); }
    grid.classList.add('has-projects');
    grid.innerHTML=dcard+list.map(function(p,i){
      var lab=((C.services||[]).filter(function(x){return x.id===p.service})[0]||{}).label||'WORK';
      // the cover is always what shows; the short preview sits on top, invisible, and plays only while the pointer is over the work
      var media='<img alt="" loading="lazy"'+(p.poster?' src="'+esc(url(p.poster))+'"':' data-auto="1"')+'>'+
        (p.preview?'<video class="hov" muted loop playsinline preload="none" data-src="'+esc(url(p.preview))+'" aria-hidden="true"></video>':'');
      var sub=[L(p.summary),p.client?L(p.client):'',p.year||''].filter(Boolean).join(' · ');
      return '<div class="pw glass" data-service="'+esc(p.service||'')+'"><button type="button" class="proj slot" data-i="'+i+'" data-service="'+esc(p.service||'')+'" aria-label="'+esc(UI.watch+L(p.title))+'">'+
        '<div class="rec"><span>'+esc(lab)+'</span><b>● PLAY</b></div>'+
        '<div class="desk '+shape(p.ratio)+'"><span class="sheet"></span>'+
          '<div class="pol"><i class="tape"></i><div class="ph">'+media+'<span class="play glass"><svg viewBox="0 0 16 16"><path d="M3 1.5v13l11-6.5z"/></svg></span></div>'+
          '<span class="cap">'+esc(lab+(p.year?' · '+p.year:''))+'</span></div>'+PROPS[PROPS[p.service]?p.service:'films']+'</div>'+
        '<div><h3>'+esc(L(p.title))+'</h3>'+(sub?'<span class="soon">'+esc(sub)+'</span>':'')+'</div></button>'+
        '<div class="pact"><span class="views" data-views="'+esc(workKey(p))+'" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg><b></b></span>'+
          '<button type="button" class="plike" data-like="'+esc(workKey(p))+'" aria-pressed="false" aria-label="'+esc((AR?'أعجبني: ':'Like: ')+L(p.title))+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.3A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 7.5 2.6c0 5.7-7.5 10.3-7.5 10.3z"/></svg><b></b></button>'+
          (p.slug?'<button type="button" class="pshare" data-share="'+i+'" aria-label="'+esc((AR?'مشاركة: ':'Share: ')+L(p.title))+'">'+SHARE_ICO+'</button>':'')+'</div></div>';
    }).join('');
    loadViews();
    [].forEach.call(grid.querySelectorAll('.pshare'),function(b){ b.addEventListener('click',function(){ shareWork(list[+b.dataset.share],b); }); });
    [].forEach.call(grid.querySelectorAll('.plike'),function(b){ b.addEventListener('click',function(){ likeWork(b); }); });
    [].forEach.call(grid.querySelectorAll('.proj[data-i]'),function(b){ b.addEventListener('click',function(){ openLB(list[+b.dataset.i]); }); b._p=list[+b.dataset.i];
      b.addEventListener('pointerenter',function(e){ if(e.pointerType!=='mouse') return; clearTimeout(b._wt); b._wt=setTimeout(function(){ warmLB(b._p); },180); });
      b.addEventListener('pointerleave',function(){ clearTimeout(b._wt); });
      var im=b.querySelector('img[data-auto]'); if(im) thumbFor(list[+b.dataset.i],im); });
    // preview on hover (mouse) or keyboard focus; it fades in once it is really playing, and back to the cover on leave
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      [].forEach.call(grid.querySelectorAll('.proj'),function(card){
        var v=card.querySelector('video.hov'); if(!v) return;
        var want=false, single=false;
        function start(){ want=true; if(!v.src) v.src=v.dataset.src; var pr=v.play();
          if(pr&&pr.then) pr.then(function(){ if(want) v.classList.add('on'); else v.pause(); },function(){}); }
        function stop(){ single=false; v.loop=true; if(!want) return; want=false; v.classList.remove('on'); v.pause(); setTimeout(function(){ if(!want) try{ v.currentTime=0; }catch(_){} },350); }
        // play the preview through once (scroll reveal on desktop), then back to the cover
        function once(){ if(want) return; single=true; v.loop=false; try{ v.currentTime=0; }catch(_){} start(); }
        card._pv={start:start,stop:stop,once:once};
        v.addEventListener('ended',function(){ if(single) stop(); });
        v.addEventListener('playing',function(){ if(want) v.classList.add('on'); else v.pause(); });
        card.addEventListener('pointerenter',function(e){ if(e.pointerType==='mouse'||e.pointerType==='pen'){ single=false; v.loop=true; start(); } });
        card.addEventListener('pointerleave',function(e){ if(e.pointerType==='mouse'||e.pointerType==='pen') stop(); });
        card.addEventListener('focus',function(){ if(card.matches(':focus-visible')) start(); });
        card.addEventListener('blur',stop);
      });
      centerPreview(); rowPreview();
    }
    var used=(C.services||[]).map(function(s){return s.id}).filter(function(k){return list.some(function(p){return p.service===k})});
    if(dcard) used.push('digital');
    if(filters && !limit && list.length>=4 && used.length>1){
      filters.hidden=false;
      filters.innerHTML=[['all',UI.all]].concat(used.map(function(k){return [k,UI.svc[k]||k]})).map(function(o,i){return '<button type="button" data-f="'+o[0]+'" aria-pressed="'+(i===0)+'">'+o[1]+'</button>'}).join('');
      filters.onclick=function(e){var bt=e.target.closest('button'); if(!bt)return;
        [].forEach.call(filters.children,function(x){x.setAttribute('aria-pressed',x===bt)});
        [].forEach.call(grid.children,function(c){c.hidden=!(bt.dataset.f==='all'||c.dataset.service===bt.dataset.f)});};
    }
    if('IntersectionObserver' in window){   /* touch screens: the photo straightens when the card is in view */
      var cio=new IntersectionObserver(function(es){es.forEach(function(en){en.target.classList.toggle('in',en.isIntersecting)})},{threshold:.6});
      [].forEach.call(grid.querySelectorAll('.proj'),function(c){cio.observe(c)});
    }
    bindLB();
  }
  /* ---------------- phones: the work in the middle of the screen plays its preview ----------------
     No pointer to hover with, so while scrolling, the card whose photo sits nearest the middle of the screen
     plays once it has rested there for a moment; one at a time, back to the cover as it leaves the middle.
     Skipped when the visitor asked to save data or to reduce motion. */
  var CP={on:false,cur:null,timer:0,tick:false,settle:0};
  function centerPreview(){
    if(CP.on) return check();
    var touch=matchMedia('(hover: none)').matches && matchMedia('(pointer: coarse)').matches;
    var save=root.classList.contains('lite');   // data saver or a slow connection (set in the page head)
    if(!touch||save||matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    CP.on=true;
    // cards glide in as they scroll into view, so look again once scrolling has stopped and that motion has settled
    addEventListener('scroll',function(){
      if(!CP.tick){ CP.tick=true; requestAnimationFrame(function(){ CP.tick=false; check(); }); }
      clearTimeout(CP.settle); CP.settle=setTimeout(function(){ check(); CP.settle=setTimeout(check,600); },250);
    },{passive:true});
    addEventListener('resize',check);
    document.addEventListener('visibilitychange',function(){ if(document.hidden) play(null); else check(); });
    check();
  }
  function play(card){
    if(CP.cur&&CP.cur!==card&&CP.cur._pv) CP.cur._pv.stop();
    CP.cur=card; if(card&&card._pv) card._pv.start(); if(card) warmLB(card._p);
  }
  function check(){
    clearTimeout(CP.timer);
    if(document.hidden||(lb&&!lb.hidden)){ play(null); return; }
    var H=innerHeight, mid=H/2, best=null, bd=1e9;
    [].forEach.call(document.querySelectorAll('#workGrid .proj'),function(c){
      if(!c._pv||c.hidden) return; var r=(c.querySelector('.ph')||c).getBoundingClientRect();
      if(!r.height) return; var cy=r.top+r.height/2, d=Math.abs(cy-mid);
      if(cy>H*0.22 && cy<H*0.78 && d<bd){ bd=d; best=c; }   // its photo has to be in the middle band of the screen
    });
    if(best===CP.cur) return;
    if(CP.cur&&CP.cur._pv) { CP.cur._pv.stop(); CP.cur=null; }
    if(best) CP.timer=setTimeout(function(){ play(best); },450);   // rested there a moment, not just scrolled past
  }

  /* ---------------- desktop: each row plays its previews once while scrolling down ----------------
     When a row of works reaches the middle of the screen on the way down, all its previews play through once
     together and return to their covers. A row does this only once per visit; after that, hover only. */
  var RP={on:false,lastY:0,tick:false,settle:0};
  function rowPreview(){
    if(RP.on) return;
    var mouse=matchMedia('(hover: hover)').matches && matchMedia('(pointer: fine)').matches;
    var save=root.classList.contains('lite');   // data saver or a slow connection (set in the page head)
    if(!mouse||save||matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    RP.on=true; RP.lastY=scrollY;
    addEventListener('scroll',function(){
      var down=scrollY>RP.lastY; RP.lastY=scrollY; if(!down) return;
      if(!RP.tick){ RP.tick=true; requestAnimationFrame(function(){ RP.tick=false; rows(); }); }
      clearTimeout(RP.settle); RP.settle=setTimeout(rows,500);   // cards glide in: look again once that has settled
    },{passive:true});
  }
  function rows(){
    if(document.hidden||(lb&&!lb.hidden)) return;
    var groups={}, H=innerHeight;
    [].forEach.call(document.querySelectorAll('#workGrid .proj'),function(c){
      if(!c._pv||c.hidden||c._rowDone) return;
      var k=Math.round(c.offsetTop/20); (groups[k]=groups[k]||[]).push(c);   // same row = same top within the grid
    });
    Object.keys(groups).forEach(function(k){
      var row=groups[k], r=(row[0].querySelector('.ph')||row[0]).getBoundingClientRect(), cy=r.top+r.height/2;
      if(r.height && cy>0 && cy<H*0.62){ row.forEach(function(c){ c._rowDone=true; c._pv.once(); }); }
    });
  }

  /* ---------------- view counts ---------------- */
  // the key the server uses for a work (functions/api/views.js): its id, or a fingerprint of its media before it has one
  function fp(s){ var h=5381; s=String(s); for(var i=0;i<s.length;i++) h=((h<<5)+h+s.charCodeAt(i))|0; return (h>>>0).toString(36); }
  function workKey(p){ return p.id || ('w'+fp(p.poster||p.preview||(p.full&&(p.full.id||p.full.src))||(p.title&&p.title.ar)||'')); }
  var VIEWS=null, LIKES={}, viewsReq=null, MINE={}; try{ MINE=JSON.parse(localStorage.getItem('eb-likes')||'{}')||{}; }catch(_){}
  function paintLikes(){ [].forEach.call(document.querySelectorAll('[data-like]'),function(b){ var k=b.dataset.like, n=LIKES[k]||0, on=!!MINE[k];
    b.setAttribute('aria-pressed',on); b.classList.toggle('on',on); b.querySelector('b').textContent=n?n:''; }); }
  // «أعجبني»: shows at once, then the server's number; tapping again takes it back
  function likeWork(b){ var k=b.dataset.like, on=!MINE[k]; if(on) MINE[k]=1; else delete MINE[k]; try{ localStorage.setItem('eb-likes',JSON.stringify(MINE)); }catch(_){}
    LIKES[k]=Math.max(0,(LIKES[k]||0)+(on?1:-1)); paintLikes(); if(on){ b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
    if(!/^https?:/.test(location.protocol)) return;
    fetch(BASE+'api/views',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:k,like:on}),keepalive:true})
      .then(function(r){ return r.ok?r.json():null; }).then(function(j){ if(j&&typeof j.n==='number'){ LIKES[k]=j.n; paintLikes(); } }).catch(function(){}); }
  function viewsLabel(n){
    if(!AR) return n+(n===1?' view':' views');
    return n+' '+(n===1?'مشاهدة':n===2?'مشاهدتان':n<=10?'مشاهدات':'مشاهدة');
  }
  function paintViews(){
    if(!VIEWS) return;
    [].forEach.call(document.querySelectorAll('[data-views]'),function(el){ var n=VIEWS[el.dataset.views];
      if(typeof n!=='number'){ el.hidden=true; return; }
      el.querySelector('b').textContent=viewsLabel(n); el.setAttribute('aria-label',viewsLabel(n)); el.hidden=false; });
  }
  function loadViews(){
    if(VIEWS){ paintViews(); paintLikes(); return; }
    if(viewsReq||!/^https?:/.test(location.protocol)) return;
    viewsReq=fetch(BASE+'api/views').then(function(r){ return r.ok?r.json():null; }).then(function(j){ if(j&&j.views){ VIEWS=j.views; LIKES=j.likes||{}; paintViews(); paintLikes(); } }).catch(function(){});
    paintLikes();
  }
  // a real view: the visitor opened the work to watch it (the server counts one per visitor per work per day)
  function countView(p){
    var k=workKey(p); if(!/^https?:/.test(location.protocol)) return;
    fetch(BASE+'api/views',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:k}),keepalive:true})
      .then(function(r){ return r.ok?r.json():null; }).then(function(j){ if(j&&typeof j.n==='number'){ VIEWS=VIEWS||{}; VIEWS[k]=j.n; paintViews(); } }).catch(function(){});
  }
  var lb,lbFrame,lbTitle,lastFocus,DEEP=false;
  // a shared link (/w/<slug> → work.html?w=<slug>) opens that work by itself, once
  // the page draws first from its saved copy, then from the live content: wait until the work is there
  function deepWork(){ if(DEEP) return; var w=new URLSearchParams(location.search).get('w'); if(!w) return;
    var p=(C.projects||[]).filter(function(x){ return x&&x.slug===w; })[0]; if(!p) return; DEEP=true; try{ history.replaceState(null,'',location.pathname+location.hash); }catch(_){}
    bindLB(); if(lb) openLB(p); }
  // share the open work: the phone's share sheet, or the link copied on a computer
  var SHARE_ICO='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.3 13.3l7.4 4.4M15.7 6.3l-7.4 4.4"/></svg>';
  function shareWork(p,b){ if(!p||!p.slug) return; var u=location.origin+'/w/'+encodeURIComponent(p.slug)+(AR?'':'?l=en'), t=L(p.title)+' · Eyeblink Studio';
    if(navigator.share){ navigator.share({title:t,url:u}).catch(function(){}); return; }
    var done=function(){ var t=b.querySelector('.ptip')||b.appendChild(document.createElement('span')); t.className='ptip'; t.setAttribute('role','status'); t.textContent=AR?'نُسخ الرابط':'Link copied'; b.classList.add('done'); clearTimeout(b._t); b._t=setTimeout(function(){ b.classList.remove('done'); },1800); };
    if(navigator.clipboard) navigator.clipboard.writeText(u).then(done,function(){ prompt('',u); }); else prompt('',u); }
  function bindLB(){
    if(lbBound) return; lb=document.getElementById('lb'); if(!lb) return; lbBound=true;
    lbFrame=document.getElementById('lbFrame'); lbTitle=document.getElementById('lbTitle');
    document.getElementById('lbClose').addEventListener('click',closeLB);
    lb.addEventListener('click',function(e){ if(e.target===lb) closeLB(); });
    addEventListener('keydown',function(e){ if(e.key==='Escape'&&!lb.hidden) closeLB(); });
  }
  // the preview over a booting player, and its exit once the film plays
  function preOver(host,p){ if(!p.preview||!host.querySelector('iframe')) return; var v=document.createElement('video'); v.className='lb-pre'; v.muted=true; v.loop=true; v.autoplay=true; v.playsInline=true;
    v.setAttribute('muted',''); v.setAttribute('playsinline',''); if(p.poster) v.poster=url(p.poster); v.src=url(p.preview); host.appendChild(v); v.play().catch(function(){}); }
  function preOff(host){ var v=host&&host.querySelector('.lb-pre'); if(!v||v.classList.contains('off')) return; v.classList.add('off'); setTimeout(function(){ v.remove(); },600); }
  function vplay(f){ try{ f.contentWindow.postMessage(JSON.stringify({method:'play'}),'*'); }catch(_){} }
  // the player of the work you are about to open loads, paused, inside the closed window (one at a time, Vimeo only)
  function warmLB(p){ if(!p||root.classList.contains('lite')) return; bindLB(); if(!lb||!lb.hidden||lb._closing) return; var s=playerSrc(p); if(!/vimeo/.test(s)||lbFrame._warm===s) return;
    lbFrame._warm=s; lbFrame._ready=0; lbFrame._go=0; lbFrame.innerHTML='<iframe src="'+s.replace('autoplay=1','autoplay=0')+'" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="'+esc(L(p.title))+'"></iframe>'; }
  function playerSrc(p){ var v=vid(p.full||{});
    return v&&v.type==='vimeo'?'https://player.vimeo.com/video/'+v.id+'?'+(v.hash?'h='+v.hash+'&':'')+'autoplay=1&title=0&byline=0&portrait=0&dnt=1&transparent=0&api=1':
      v&&v.type==='youtube'?'https://www.youtube-nocookie.com/embed/'+v.id+'?autoplay=1&rel=0&enablejsapi=1&playsinline=1':''; }
  function openLB(p){
    countView(p); if(CP.on) play(null);
    var f=p.full||{}, html='', title=L(p.title), v=vid(f), src=playerSrc(p), warm=src&&lbFrame._warm===src&&lbFrame.querySelector('iframe');
    html= src? '<iframe src="'+src+'" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="'+esc(title)+'"></iframe>'
             : '<video controls autoplay playsinline '+(p.poster?'poster="'+esc(url(p.poster))+'"':'')+' src="'+esc(url(f.src||p.preview))+'"></video>';
    fitAR(p,lb);
    // the work's story under the film: up to five short cards, then Behind the Frame images (hidden per work, or all from the panel)
    var cs=document.getElementById('lbCase'); if(cs) lb.classList.toggle('has-case',fillStory(cs,p));
    lbTitle.textContent=title; if(!warm){ lbFrame.innerHTML=html; lbFrame._ready=0; } lbFrame._warm=''; lastFocus=document.activeElement; lb.hidden=false; lb._closing=0; void lb.offsetWidth; requestAnimationFrame(function(){ lb.classList.add('show'); });
    lbFrame._p=p; preOver(lbFrame,p); clearTimeout(lbFrame._fb);
    if(warm){ if(lbFrame._ready) vplay(warm); else lbFrame._go=1; lbFrame._fb=setTimeout(function(){ preOff(lbFrame); },2500); }
    var ve=lbFrame.querySelector('video'); if(ve){ ve.addEventListener('loadedmetadata',function(){ if(ve.videoWidth) setAR(ve.videoWidth,ve.videoHeight); }); ve.addEventListener('ended',endScreen); }
    var yf=lbFrame.querySelector('iframe'); if(yf&&/youtube/.test(yf.src)) yf.addEventListener('load',function(){ try{ yf.contentWindow.postMessage(JSON.stringify({event:'listening',id:1}),'*'); }catch(_){} });
    vimeoAsk(lbFrame.querySelector('iframe')); waves(true); fadeAudio(0,1,1400,0);
    document.getElementById('lbClose').focus(); document.body.style.overflow='hidden'; root.classList.add('modal-open');
  }
  // a work's story: up to five short cards, then Behind the Frame images (hidden per work, or all from the panel)
  function fillStory(cs,p){ var caseOn=!(C.settings&&C.settings.casesOff)&&!p.caseHidden;
    var parts=caseOn?[['brief',UI.brief],['challenge',UI.challenge],['idea',UI.idea],['execution',UI.execution],['result',UI.result]].filter(function(k){ return L(p[k[0]]); }):[];
    var frames=caseOn?(Array.isArray(p.frames)?p.frames:[]).filter(function(f){ return f&&f.src; }).slice(0,8):[];
    var has=!!(parts.length||frames.length); cs.hidden=!has;
    cs.innerHTML=(parts.length?'<div class="lb-cards" style="--n:'+parts.length+'">'+parts.map(function(k){ return '<div><span class="k">'+k[1]+'</span><p>'+esc(L(p[k[0]]))+'</p></div>'; }).join('')+'</div>':'')+
      (frames.length?'<div class="lb-frames"><span class="k">BEHIND THE FRAME</span><div class="lb-strip">'+frames.map(function(f,i){ var c=L(f.cap);
        return '<button type="button" class="lb-shot" data-i="'+i+'" aria-label="'+esc(c||('Frame '+(i+1)))+'"><img alt="" loading="lazy" src="'+esc(url(f.src))+'">'+(c?'<span>'+esc(c)+'</span>':'')+'</button>'; }).join('')+'</div></div>':'');
    [].forEach.call(cs.querySelectorAll('.lb-shot'),function(b){ b.addEventListener('click',function(){ shotView(frames,+b.dataset.i); }); });
    var more=function(){ cs.classList.toggle('more',cs.scrollTop+cs.clientHeight<cs.scrollHeight-4); }; cs.onscroll=more; setTimeout(more,60); setTimeout(more,900);
    var st=cs.querySelector('.lb-strip'); if(st) st.addEventListener('wheel',function(e){ if(st.scrollWidth>st.clientWidth && Math.abs(e.deltaY)>Math.abs(e.deltaX)){ st.scrollLeft+=(AR?-1:1)*e.deltaY; e.preventDefault(); } },{passive:false});
    return has; }
  /* the work page: the cover with a play button; a tap puts the film in its place (the same player and end screen as
     the lightbox), views · like · share under it, then the story */
  var PF=null;
  function renderCase(){ var pg=document.getElementById('casePage'); if(!pg) return; var slug=pg.dataset.slug, p=(C.projects||[]).filter(function(x){ return x&&x.slug===slug; })[0]; if(!p) return;
    var pl=document.getElementById('casePlayer'); pl._arReal=pl.hasAttribute('data-real'); fitAR(p,pl);
    if(!pl._bound){ pl._bound=1; pl.addEventListener('click',function(){ if(!pl.classList.contains('playing')) playHere(p,pl); }); if(pl._want&&!pl.classList.contains('playing')) playHere(p,pl,1); }
    armCase(p,pl);
    var k=workKey(p), act=document.getElementById('caseAct');
    act.innerHTML='<span class="views" data-views="'+esc(k)+'" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg><b></b></span>'+
      '<button type="button" class="plike" data-like="'+esc(k)+'" aria-pressed="false" aria-label="'+esc((AR?'أعجبني: ':'Like: ')+L(p.title))+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.3A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 7.5 2.6c0 5.7-7.5 10.3-7.5 10.3z"/></svg><b></b></button>'+
      '<button type="button" class="pshare" aria-label="'+esc((AR?'مشاركة: ':'Share: ')+L(p.title))+'">'+SHARE_ICO+'</button>';
    act.querySelector('.plike').addEventListener('click',function(){ likeWork(this); }); act.querySelector('.pshare').addEventListener('click',function(){ shareWork(p,this); });
    fillStory(document.getElementById('caseStory'),p); loadViews(); }
  function cineSet(){ document.body.classList.toggle('cine',!!(PF&&PF._on&&PF._vis!==false)); }
  // the Vimeo player loads, paused, under the cover; when it is ready the cover lets taps through to it
  function armCase(p,pl){ var s=playerSrc(p); if(!/vimeo/.test(s)||pl._armed||pl.classList.contains('playing')) return; pl._armed=1; PF=pl; pl._p=p; pl._ready=0;
    var f=document.createElement('iframe'); f.className='case-pre'; f.src=s.replace('autoplay=1','autoplay=0'); f.setAttribute('allow','autoplay; fullscreen; picture-in-picture'); f.setAttribute('allowfullscreen',''); f.title=L(p.title); pl.insertBefore(f,pl.firstChild);
    // a tap on the player takes the focus into it: the cover steps aside at once, so whatever the player shows is seen
    addEventListener('blur',function(){ setTimeout(function(){ if(document.activeElement===f&&!pl.classList.contains('playing')) caseGo(pl); },0); }); }
  // the armed player started (the visitor tapped it): the cover fades, the view counts, the page goes dark around it
  function caseGo(pl){ pl.classList.add('playing'); pl.classList.remove('armed'); countView(pl._p);
    [].forEach.call(pl.querySelectorAll('.case-play,img'),function(x){ x.classList.add('gone'); setTimeout(function(){ x.remove(); },400); }); caseOn(pl); }
  function caseOn(pl){ pl._on=1; if('IntersectionObserver' in window&&!pl._io){ pl._io=new IntersectionObserver(function(e){ pl._vis=e[0].intersectionRatio>=.6; cineSet(); },{threshold:[0,.6,1]}); pl._io.observe(pl); }
    pl.scrollIntoView({block:'center',behavior:'smooth'}); cineSet(); }
  function playHere(p,pl,late){ bindLB(); var src=playerSrc(p), f=p.full||{}; countView(p); PF=pl; pl._p=p; pl.classList.add('playing'); pl.classList.remove('armed'); pl._ready=0; caseOn(pl);
    pl.innerHTML=src?'<iframe src="'+src+'" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="'+esc(L(p.title))+'"></iframe>'
      :'<video controls autoplay playsinline '+(p.poster?'poster="'+esc(url(p.poster))+'"':'')+' src="'+esc(url(f.src||p.preview))+'"></video>';
    if(!late) preOver(pl,p); var ve=pl.querySelector('video'); if(ve){ ve.addEventListener('ended',endScreen); ve.addEventListener('loadedmetadata',function(){ if(ve.videoWidth) setAR(ve.videoWidth,ve.videoHeight,pl); }); }
    var yf=pl.querySelector('iframe'); if(yf&&/youtube/.test(yf.src)) yf.addEventListener('load',function(){ try{ yf.contentWindow.postMessage(JSON.stringify({event:'listening',id:1}),'*'); }catch(_){} }); }
  // a Behind the Frame image opened large over the player: arrows / swipe to move, click or Esc to close
  function shotView(list,i){
    var ov=document.createElement('div'); ov.className='lb-view'; ov.setAttribute('role','dialog'); ov.setAttribute('aria-modal','true');
    function show(){ var f=list[i], c=L(f.cap); ov.innerHTML='<figure><img alt="'+esc(c)+'" src="'+esc(url(f.src))+'">'+(c?'<figcaption>'+esc(c)+'</figcaption>':'')+'</figure>'+
      (list.length>1?'<span class="lb-count">'+(i+1)+' / '+list.length+'</span>':'')+'<button type="button" class="close glass" aria-label="'+(AR?'إغلاق':'Close')+'">×</button>'; }
    function go(d){ if(list.length<2) return; i=(i+d+list.length)%list.length; show(); }
    function close(){ removeEventListener('keydown',key,true); ov.classList.remove('on'); setTimeout(function(){ ov.remove(); },300); }
    function key(e){ if(e.key==='Escape'){ e.stopPropagation(); e.preventDefault(); close(); } else if(e.key==='ArrowLeft') go(AR?1:-1); else if(e.key==='ArrowRight') go(AR?-1:1); }
    var x0=null; ov.addEventListener('pointerdown',function(e){ x0=e.clientX; });
    ov.addEventListener('pointerup',function(e){ if(x0==null) return; var dx=e.clientX-x0; x0=null; if(Math.abs(dx)>40) go((dx<0)!==AR?1:-1); else close(); });
    show(); if(lb&&!lb.hidden) lb.appendChild(ov); else { ov.classList.add('page'); document.body.appendChild(ov); } addEventListener('keydown',key,true); requestAnimationFrame(function(){ ov.classList.add('on'); });
  }
  // ask the Vimeo player itself for the video size (works for private/unlisted videos too)
  var vw=0, vh=0;
  addEventListener('message',function(e){
    if(!/vimeo\.com$/.test((e.origin||'').replace(/^https?:\/\//,'').split(':')[0])) return;
    var d; try{ d=typeof e.data==='string'?JSON.parse(e.data):e.data; }catch(_){ return; }
    if(!d) return;
    var host=null, f=null; [lbFrame,PF].forEach(function(h){ var x=h&&h.querySelector('iframe'); if(x&&x.contentWindow===e.source){ host=h; f=x; } }); if(!f) return;
    if(d.event==='ready'){ ['getVideoWidth','getVideoHeight'].forEach(function(m){ f.contentWindow.postMessage(JSON.stringify({method:m}),'*'); }); setVol(fa.cur);
      f.contentWindow.postMessage(JSON.stringify({method:'addEventListener',value:'ended'}),'*'); f.contentWindow.postMessage(JSON.stringify({method:'addEventListener',value:'play'}),'*');
      host._ready=1; if(host._go){ host._go=0; vplay(f); } if(host===PF&&PF._armed&&!PF.classList.contains('playing')) PF.classList.add('armed'); }
    if(d.event==='play'){ clearTimeout(host._fb); preOff(host); if(host===PF&&!PF.classList.contains('playing')) caseGo(PF); }
    if(d.event==='ended') endScreen();
    if(d.method==='getVideoWidth'){ vw=+d.value; } if(d.method==='getVideoHeight'){ vh=+d.value; }
    if(vw&&vh&&!(host===lbFrame&&lb.hidden)){ setAR(vw,vh,host===PF?PF:lb); vw=vh=0; }
  });
  // YouTube tells us when it ends too (state 0)
  addEventListener('message',function(e){ if(!/youtube(-nocookie)?\.com$/.test((e.origin||'').replace(/^https?:\/\//,''))) return; var d; try{ d=typeof e.data==='string'?JSON.parse(e.data):e.data; }catch(_){ return; }
    var st=d&&(d.event==='onStateChange'?d.info:d.event==='infoDelivery'&&d.info?d.info.playerState:null);
    if(st===1) preOff(lb&&!lb.hidden?lbFrame:PF); if(st===0) endScreen(); });
  /* when the film ends: the poster, softly darkened, and one «إعادة المشاهدة» button over the player, so the platform's
     own end screen (suggestions, links) never shows. Replay starts from the top in place. */
  function endScreen(){ var host=lb&&!lb.hidden?lbFrame:PF; if(!host||host.querySelector('.lb-end')) return; var p=host._p||{};
    var el=document.createElement('div'); el.className='lb-end'; if(p.poster) el.style.backgroundImage='url("'+url(p.poster).replace(/"/g,'%22')+'")';
    el.innerHTML='<button type="button" class="lb-replay glass"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5"/></svg><span>'+(AR?'إعادة المشاهدة':'Watch again')+'</span></button>';
    host.appendChild(el); requestAnimationFrame(function(){ el.classList.add('on'); }); if(host===PF){ PF._on=0; cineSet(); } el.querySelector('button').focus({preventScroll:true});
    el.querySelector('button').addEventListener('click',function(){ var f=host.querySelector('iframe'), v=host.querySelector('video');
      try{ if(f&&/vimeo/.test(f.src)){ f.contentWindow.postMessage(JSON.stringify({method:'setCurrentTime',value:0}),'*'); f.contentWindow.postMessage(JSON.stringify({method:'play'}),'*'); }
        else if(f&&/youtube/.test(f.src)){ f.contentWindow.postMessage(JSON.stringify({event:'command',func:'seekTo',args:[0,true]}),'*'); f.contentWindow.postMessage(JSON.stringify({event:'command',func:'playVideo',args:[]}),'*'); }
        else if(v){ v.currentTime=0; v.play().catch(function(){}); } }catch(_){}
      if(host._p) countView(host._p); if(host===PF){ PF._on=1; cineSet(); } el.classList.remove('on'); setTimeout(function(){ el.remove(); },300); }); }
  function vimeoAsk(f){ if(!f||!/vimeo/.test(f.src)) return; vw=vh=0; f.addEventListener('load',function(){ ['getVideoWidth','getVideoHeight'].forEach(function(m){ try{ f.contentWindow.postMessage(JSON.stringify({method:m}),'*'); }catch(_){} }); }); }
  // faint radio waves rising from the centre of the player, behind it
  function waves(on,host,tgt){
    host=host||lb; tgt=tgt||lbFrame; var wv=host._wv||(host._wv={raf:0});
    var c=host&&host.querySelector('.lb-waves'); if(!c) return;
    cancelAnimationFrame(wv.raf); if(!on||matchMedia('(prefers-reduced-motion: reduce)').matches||matchMedia('(max-width: 860px), (pointer: coarse)').matches){ var x0=c.getContext('2d'); x0&&x0.clearRect(0,0,c.width,c.height); return; }
    var x=c.getContext('2d'), coarse=matchMedia('(pointer: coarse)').matches, dpr=coarse?1:Math.min(devicePixelRatio||1,2), t0=performance.now(), lastW=0;
    function frame(now){
      if(coarse&&now-lastW<40){ wv.raf=requestAnimationFrame(frame); return; } lastW=now;
      var W=c.clientWidth, H=c.clientHeight; if(c.width!==Math.round(W*dpr)){ c.width=Math.round(W*dpr); c.height=Math.round(H*dpr); }
      x.setTransform(dpr,0,0,dpr,0,0); x.clearRect(0,0,W,H);
      var fr=tgt.getBoundingClientRect(), lr=c.getBoundingClientRect();
      var cx=fr.left+fr.width/2-lr.left, cy=fr.top+fr.height/2-lr.top, r0=Math.min(fr.width,fr.height)*.45, R=Math.hypot(W,H)*.62;
      var t=(now-t0)/1000, beat=3.2, life=7.5;            // a heartbeat every 3.2s, each wave lives 7.5s
      for(var n=Math.floor((t-life)/beat);n<=Math.floor(t/beat);n++){
        [0,.34].forEach(function(off,j){                   // lub … dub
          var age=t-(n*beat+off); if(age<0||age>life) return;
          var k=age/life, e=1-Math.pow(1-k,2.2), r=r0+(R-r0)*e, band=18+60*k;
          var a=(j?0.10:0.15)*Math.pow(1-k,1.5);
          var g=x.createRadialGradient(cx,cy,Math.max(0,r-band),cx,cy,r+band*.35);
          g.addColorStop(0,'rgba(46,98,255,0)');
          g.addColorStop(.62,'rgba(63,224,232,'+(a*.55).toFixed(3)+')');
          g.addColorStop(.86,'rgba(110,140,255,'+a.toFixed(3)+')');
          g.addColorStop(1,'rgba(139,92,255,0)');
          x.fillStyle=g; x.beginPath(); x.arc(cx,cy,r+band*.35,0,Math.PI*2); x.fill();
        });
      }
      wv.raf=requestAnimationFrame(frame);
    }
    wv.raf=requestAnimationFrame(frame);
  }
  // sound fades in when a film opens and out when it closes
  var fa={raf:0,cur:1};
  function setVol(v){
    var f=lbFrame&&lbFrame.querySelector('iframe'), el=lbFrame&&lbFrame.querySelector('video');
    if(el){ el.volume=Math.max(0,Math.min(1,v)); }
    if(f){ try{
      if(/vimeo/.test(f.src)) f.contentWindow.postMessage(JSON.stringify({method:'setVolume',value:v}),'*');
      else if(/youtube/.test(f.src)) f.contentWindow.postMessage(JSON.stringify({event:'command',func:'setVolume',args:[Math.round(v*100)]}),'*');
    }catch(_){} }
    fa.cur=v;
  }
  function fadeAudio(from,to,ms){
    cancelAnimationFrame(fa.raf); var a=from==null?fa.cur:from, t0=performance.now();
    setVol(a);
    (function step(now){ var k=Math.min(1,(now-t0)/ms), e=k*k*(3-2*k); setVol(a+(to-a)*e); if(k<1) fa.raf=requestAnimationFrame(step); })(t0);
    if(to>0){ // players load a moment later: keep the ramp honest for the first second
      var tries=0, iv=setInterval(function(){ if(++tries>8||lb.hidden){ clearInterval(iv); return; } if(fa.cur<to) setVol(fa.cur); },150);
    }
  }
  function setAR(w,h,el){ el=el||lb; if(!w||!h||!el) return; el.style.setProperty('--ar',w+'/'+h); el.style.setProperty('--arn',(w/h).toFixed(4)); el.classList.toggle('tall',h>w); }
  // the frame follows the film: the panel's ratio first, then the real size from Vimeo (YouTube Shorts are 9:16)
  function fitAR(p,el){ var f=p.full||{}, v=vid(f), a=ratio(p.ratio).split('/'); if(!el._arReal) setAR(+a[0],+a[1],el);
    if(v&&v.type==='youtube' && /\/shorts\//i.test(String(f.id||f.src||''))) setAR(9,16,el);
    if(v&&v.type==='vimeo'){ fetch('https://vimeo.com/api/oembed.json?url='+encodeURIComponent('https://vimeo.com/'+v.id+(v.hash?'/'+v.hash:''))).then(function(r){return r.ok?r.json():null}).then(function(j){ if(j&&j.width&&j.height) setAR(j.width,j.height,el); }).catch(function(){}); } }
  function closeLB(){ if(lb.hidden||lb._closing) return; lb._closing=1; [].forEach.call(lb.querySelectorAll('.lb-view'),function(v){ v.remove(); }); fadeAudio(null,0,300,0); lb.classList.remove('show'); if(CP.on) setTimeout(check,800);
    setTimeout(function(){ waves(false); lb.hidden=true; lb._closing=0; lbFrame.innerHTML=''; lbFrame._warm=''; lbFrame._go=0; clearTimeout(lbFrame._fb); document.body.style.overflow=''; root.classList.remove('modal-open'); if(lastFocus) lastFocus.focus(); },340); }

  /* ---------------- order: three shots in a window (what, the idea, review), each cut on a blink; then the road ahead ---------------- */
  var selected=null, qty=1, olb=null, ostep=0;
  function item(){ var P=C.packages||{}; return (P.items||[]).filter(function(x){return x.id===selected})[0]; }
  function isPack(p){ return p&&(p.kind==='package'||(!p.kind&&/month|package|شهر/i.test(JSON.stringify(p.unit||'')))); }
  function oid(id){ return document.getElementById(id); }
  function oall(sel,fn){ [].forEach.call(document.querySelectorAll('#order '+sel),fn); }
  // the same blink the date wheel gives a changed value
  function oblink(el){ el.classList.remove('ow-bl'); void el.offsetWidth; el.classList.add('ow-bl'); }
  var OCK='<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 6.4l2.7 2.7L10 3.6"/></svg>';
  function setupOrder(){
    var box=oid('order'); if(!box) return;
    olb=oid('olb');
    var P=C.packages||{}, cur=P.currency||'$', O=C.order||{};
    var addonsEl=oid('addons');
    addonsEl.innerHTML=(P.addons||[]).map(function(a){ var pr=a.type==='percent'? '+'+a.price+'%' : '+'+money(cur,a.price);
      return '<li><label><input type="checkbox" value="'+esc(a.id)+'"><i class="ow-ck">'+OCK+'</i><span>'+esc(L(a.name))+'</span><b>'+esc(pr)+'</b></label></li>'}).join('');
    oid('owAdw').hidden=!(P.addons||[]).length;
    oid('payNote').textContent=L(P.payment)||'';
    oid('priceNote').textContent=L(P.note)||'';
    var pl=oid('platforms'), plist=O.platforms||['Instagram','TikTok','YouTube','Snapchat','Facebook'];
    pl.hidden=O.askPlatform===false||!plist.length;
    pl.querySelector('.opts').innerHTML=plist.map(function(x){ return '<label class="ow-chip"><input type="checkbox" name="platform" value="'+esc(x)+'"><span>'+esc(x)+'</span></label>'; }).join('');
    var pp=oid('f-pay'), ms=((C.payments&&C.payments.methods)||[]).filter(function(x){return x.enabled!==false});
    pp.closest('.ow-row').hidden=O.askPay===false||!ms.length; pp.innerHTML='<option value="">'+esc(UI.any)+'</option>'+ms.map(function(m){return '<option value="'+esc(m.id)+'">'+esc(m.name)+'</option>'}).join(''); dsel(pp,function(v){ var m=ms.filter(function(x){return x.id===v})[0]; return m? payIcon(m) : ''; });
    var pb=pp._d.querySelector('.dsel-btn'); pb.id='owPayB'; pb.setAttribute('aria-labelledby','owPayL owPayB');
    var OT=O.text||{};
    [].forEach.call(document.querySelectorAll('#olb [data-ot]'),function(el){ if(el.dataset.def==null) el.dataset.def=el.textContent; var v=L(OT[el.dataset.ot]); el.textContent=v||el.dataset.def; });
    [].forEach.call(document.querySelectorAll('#olb [data-otp]'),function(el){ if(el.dataset.def==null) el.dataset.def=el.placeholder; var v=L(OT[el.dataset.otp]); el.placeholder=v||el.dataset.def; });
    ['link','deadline'].forEach(function(k){ oid('f-'+k).closest('.ow-row').hidden=O['ask_'+k]===false; }); oid('owContact').hidden=O.ask_contact===false; setupContact();
    var noD=O.ask_deadline===false, wl=oid('owRWhenL'); oid('owRWhenRow').hidden=pl.hidden&&noD; wl.textContent=wl.dataset[pl.hidden?'date':noD?'plat':'both'];
    [].forEach.call(document.querySelectorAll('[data-list="packages"] .pkg'),function(b){ b.addEventListener('click',function(){ pick(b.dataset.id,true); }); });
    addonsEl.onchange=calc;
    if(!box._q){ box._q=1;
      box.addEventListener('click',function(e){ var t=e.target, q=t.closest('[data-q]');
        if(q){ qty=Math.max(1,Math.min(50,qty+(+q.dataset.q))); calc(); }
        else if((q=t.closest('.ow-seg button'))){ var c=oid('owContact'), ch=q.dataset.ch; c.dataset.ch=ch;   // WhatsApp or Instagram
          [].forEach.call(c.querySelectorAll('.ow-seg button'),function(x){ x.setAttribute('aria-checked',x===q); }); c.querySelector('.ow-tel').hidden=ch!=='wa'; c.querySelector('.ow-at').hidden=ch!=='ig'; oid(ch==='wa'?'f-wa':'f-ig').focus({preventScroll:true}); }
        else if(t.closest('#owBack')) goStep(ostep-1);
        else if(t.closest('#owHome')) closeOrder();
        else if(t.closest('#owCode')){ try{ navigator.clipboard.writeText(oid('owCode').querySelector('b').textContent).then(function(){ toast(UI.copiedNo); },function(){}); }catch(_){} }
        else { var row=t.closest('.ow-pay,.ow-date');   // a whole line opens its own list or wheel, and never the browser's own
          if(row&&!t.closest('.dsel,.dw,input,button,a')){ e.preventDefault(); var op=row.querySelector('.dsel-btn,.dw'); if(op) setTimeout(function(){ op.click(); },0); } } });   // after this tap has finished travelling, or the list would take it for a tap outside and close
      box.addEventListener('input',function(e){ var t=e.target; if(t.id==='f-ig'&&t.value.charAt(0)==='@') t.value=t.value.replace(/^@+/,'');   // its @ is already drawn
        if(t.id!=='f-details') return; oid('owIdea').classList.remove('bad'); t.style.height=''; if(t.scrollHeight>t.clientHeight+2) t.style.height=Math.min(t.scrollHeight,170)+'px'; });   // grows only when the words need it
      oid('olbClose').addEventListener('click',closeOrder); refsBind();
      olb.addEventListener('click',function(e){ if(e.target===olb) closeOrder(); });
      addEventListener('keydown',function(e){ if(e.key==='Escape'&&olb&&!olb.hidden&&!(e.target.closest&&e.target.closest('.dw-ov'))) closeOrder(); }); }
    var want=(location.hash||'').slice(1);
    if(want && (P.items||[]).some(function(p){return p.id===want}) && !selected) pick(want,true); else { var cp=item(); digMode(!!cp&&cp.service==='digital'); calc(); }
    who();
  }
  // a digital project: what it needs in place of the add-ons, its languages and a budget range as chips, the idea in its own words,
  // no payment and no estimate («السعر: عند التواصل»), three more lines in the review; off, every word and field back as the panel set them
  function digMode(on){ var box=oid('order'); if(!box||!oid('owLang')) return; box.classList.toggle('dg',on);
    var P=C.packages||{}, cur=P.currency||'$', O=C.order||{}, OT=O.text||{}, G=DGO(), A=oid('addons');
    var vid=function(el){ if(el.dataset.ot) return L(OT[el.dataset.ot])||el.dataset.def||el.textContent; if(el.dataset.vid==null) el.dataset.vid=el.textContent; return el.dataset.vid; };
    var put=function(el,v){ if(!el) return; var o=vid(el); el.textContent=on&&v?v:o; };   // vid() first: a window drawn digital before anything else still keeps its own words
    var cp0=item(), NE=(cp0&&L(cp0.needs))||[]; if(!NE.length) NE=L(G.features)||[];   // a package may ask its own (the app: no web app that installs)
    A.innerHTML=on? NE.map(function(f){ return '<li><label><input type="checkbox" value="'+esc(f)+'"><i class="ow-ck">'+OCK+'</i><span>'+esc(f)+'</span><b></b></label></li>'; }).join('')
      : (P.addons||[]).map(function(a){ var pr=a.type==='percent'? '+'+a.price+'%' : '+'+money(cur,a.price); return '<li><label><input type="checkbox" value="'+esc(a.id)+'"><i class="ow-ck">'+OCK+'</i><span>'+esc(L(a.name))+'</span><b>'+esc(pr)+'</b></label></li>'; }).join('');
    oid('owAdw').hidden=!A.children.length; put(oid('owAdw').querySelector('.ow-lab'),L(G.needs)); put(oid('owEb0'),L(G.step0));
    var chips=function(id,label,opts,name,multi){ var f=oid(id); f.hidden=!on||!opts.length; if(!on) return; f.querySelector('legend').textContent=label;
      f.querySelector('.opts').innerHTML=opts.map(function(x){ return '<label class="ow-chip"><input type="'+(multi?'checkbox':'radio')+'" name="'+name+'" value="'+esc(x)+'"><span>'+esc(x)+'</span></label>'; }).join(''); };
    chips('owLang',L(G.langs)||'',L(G.langOpts)||[],'olang',1); chips('owBudget',L(G.budget)||'',L(G.budgets)||[],'obudget');   // the languages chosen together (Arabic and English are both)
    var pl=oid('platforms'), plist=O.platforms||['Instagram','TikTok','YouTube','Snapchat','Facebook']; pl.hidden=on||O.askPlatform===false||!plist.length;
    var s1=box.querySelector('[data-step="1"]'); put(s1.querySelector('h3'),L(G.ideaH)); put(s1.querySelector('[data-ot="details"]'),L(G.ideaL)); put(s1.querySelector('[data-ot="link"]'),L(G.link));
    var d=oid('f-details'), lk=oid('f-link'); if(lk.dataset.vid==null) lk.dataset.vid=lk.placeholder;
    d.placeholder=on&&L(G.ideaPh)? L(G.ideaPh) : (L(OT.detailsPh)||d.dataset.def||d.placeholder); lk.placeholder=on? (L(G.linkPh)||'example.com') : lk.dataset.vid; oid('owAtt').hidden=!on; lk.closest('.ow-row').hidden=!on&&O.ask_link===false; refsShow(on);
    var ms=((C.payments&&C.payments.methods)||[]).filter(function(x){return x.enabled!==false}); oid('f-pay').closest('.ow-row').hidden=on||O.askPay===false||!ms.length;
    oid('priceNote').textContent=on? L(G.fine)||'' : L(P.note)||'';
    [].forEach.call(document.querySelectorAll('#olb .ow-totk'),function(k){ put(k,L(G.priceL)); }); [].forEach.call(document.querySelectorAll('#olb .curhost'),function(h){ h.hidden=on; });
    var noD=O.ask_deadline===false, wl=oid('owRWhenL'); oid('owRWhenRow').hidden=pl.hidden&&noD; wl.textContent=wl.dataset[pl.hidden?'date':noD?'plat':'both'];
    [['Feat','rFeat'],['Lang','rLang'],['Bud','rBudget']].forEach(function(k){ oid('owR'+k[0]+'Row').hidden=!on; oid('owR'+k[0]+'L').textContent=L(G[k[1]])||''; }); oid('owRRefL').textContent=UI.refs; oid('owRRefRow').hidden=true; }
  // a digital project's references: links (Enter, or leaving the field, makes each a chip; several pasted at once are split) and files,
  // kept here until the request exists, then sent into its conversation (/api/files: images, PDF, short video, audio or a ZIP, 20 MB)
  var REFS={links:[],files:[]}, FTYPES=/^(image\/(jpeg|png|webp|gif|avif|heic|heif)|video\/(mp4|quicktime|webm)|audio\/(mpeg|mp4|wav|x-wav|aac|ogg)|application\/(pdf|zip|x-zip-compressed)|text\/plain)$/;
  var LNK='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.6 9.4l2.8-2.8M7.3 4.5l1.1-1.1a2.6 2.6 0 0 1 3.7 3.7L11 8.2M8.7 11.5l-1.1 1.1a2.6 2.6 0 0 1-3.7-3.7L5 7.8"/></svg>',
      CLIP='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10.6 4.6l-5.1 5.1a1.45 1.45 0 0 0 2.05 2.05l5.3-5.3a2.9 2.9 0 0 0-4.1-4.1L3.4 7.6a4.35 4.35 0 0 0 6.15 6.15l3.9-3.9"/></svg>',
      RMX='<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6"/></svg>';
  function normLink(v){ v=String(v||'').trim(); return /^https?:\/\//i.test(v)? v : /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(v)? 'https://'+v : v; }
  function bare(l){ return String(l).replace(/^https?:\/\/(www\.)?/i,'').replace(/\/$/,''); }
  function sizeOf(n){ return n<1048576? Math.max(1,Math.round(n/1024))+' KB' : (Math.round(n/104857.6)/10)+' MB'; }
  function refNames(){ return REFS.links.map(bare).concat(REFS.files.map(function(f){ return f.name; })).join(AR?'، ':', '); }
  function refsShow(on){ var r=oid('owRefs'); if(r) r.hidden=!on||!(REFS.links.length+REFS.files.length); }
  function refsDraw(){ var r=oid('owRefs'); if(!r) return;
    r.innerHTML=REFS.links.map(function(l,i){ return '<span class="ow-ref"><i class="ow-rk">'+LNK+'</i><bdi>'+esc(bare(l))+'</bdi><button type="button" data-rl="'+i+'" aria-label="'+esc(UI.rmRef+' '+bare(l))+'">'+RMX+'</button></span>'; }).join('')+
      REFS.files.map(function(f,i){ return '<span class="ow-ref"><i class="ow-rk">'+CLIP+'</i><bdi>'+esc(f.name)+'</bdi><small>'+sizeOf(f.size)+'</small><button type="button" data-rf="'+i+'" aria-label="'+esc(UI.rmRef+' '+f.name)+'">'+RMX+'</button></span>'; }).join('');
    refsShow(oid('order').classList.contains('dg')); }
  function refsMsg(t){ var e=oid('owRefErr'); if(!e) return; clearTimeout(refsMsg.t); e.textContent=t||''; e.hidden=!t; if(t) refsMsg.t=setTimeout(function(){ e.hidden=true; },6000); }
  function addLink(v){ String(v||'').split(/[\s,،]+/).forEach(function(t){ t=t.trim(); if(t.length<4||!/[.@]/.test(t)||REFS.links.length>=5) return; t=normLink(t); if(REFS.links.indexOf(t)<0) REFS.links.push(t); }); refsDraw(); }
  function addFiles(list){ var bad='';
    [].forEach.call(list||[],function(f){ if(REFS.files.length>=8){ bad=UI.maxFiles; return; } if(!FTYPES.test(String(f.type||'').toLowerCase())){ bad=UI.badType; return; } if(f.size>20*1048576){ bad=UI.tooBig; return; }
      if(!REFS.files.some(function(g){ return g.name===f.name&&g.size===f.size; })) REFS.files.push(f); });
    refsMsg(bad); refsDraw(); }
  function refsBind(){ var lk=oid('f-link'), fi=oid('owFile'), att=oid('owAtt'), r=oid('owRefs'); if(!fi||!att||!r) return;
    var dg=function(){ return oid('order').classList.contains('dg'); };
    lk.addEventListener('keydown',function(e){ if(e.key==='Enter'&&dg()){ e.preventDefault(); addLink(lk.value); lk.value=''; } });
    lk.addEventListener('change',function(){ if(dg()&&lk.value.trim()){ addLink(lk.value); lk.value=''; } });
    att.addEventListener('click',function(){ fi.click(); });
    fi.addEventListener('change',function(){ addFiles(fi.files); fi.value=''; });
    r.addEventListener('click',function(e){ var b=e.target.closest('button'); if(!b) return; if(b.dataset.rl!=null) REFS.links.splice(+b.dataset.rl,1); else REFS.files.splice(+b.dataset.rf,1); refsDraw(); lk.focus({preventScroll:true}); }); }
  // one file after another into the request's conversation, then one message that carries them; resolves to how many did not arrive
  function sendFiles(code,files,onp){ var done=[], failed=0, i=0;
    var next=function(){ if(i>=files.length) return Promise.resolve(); var f=files[i++]; onp(i,files.length);
      return fetch(BASE+'api/files',{method:'POST',credentials:'same-origin',headers:{'content-type':f.type||'application/octet-stream','x-code':code,'x-filename':encodeURIComponent(f.name)},body:f})
        .then(function(r){ return r.ok? r.json() : null; }).then(function(j){ if(j&&j.ok&&j.file) done.push(j.file); else failed++; },function(){ failed++; }).then(next); };
    return next().then(function(){ if(!done.length) return failed;
      return fetch(BASE+'api/thread',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({code:code,text:UI.refsMsg,files:done})})
        .then(function(r){ return r.ok? failed : failed+done.length; },function(){ return failed+done.length; }); }); }
  function pick(id,open){
    if(selected!==id){ qty=1; }
    selected=id;
    [].forEach.call(document.querySelectorAll('[data-list="packages"] .pkg'),function(b){ var on=b.dataset.id===id; b.setAttribute('aria-pressed',on); var pk=b.querySelector('.pick'), bp=((C.packages||{}).items||[]).filter(function(x){ return x.id===b.dataset.id; })[0]; if(pk) pk.textContent=on?UI.chosen:(b.classList.contains('wide')?UI.choosePkg:bp&&pmode(bp)==='quote'?(bp.service==='digital'?UI.chooseMeet:UI.chooseQuote):UI.choose); });
    var p=item(), P=C.packages||{}, cur=P.currency||'$'; [].forEach.call(document.querySelectorAll('.olb .curhost'),function(h){ curPicker(h); });
    if(p){
      var sel={name:L(p.name), desc:L(p.desc)||'', kind:isPack(p)?'PACKAGE':p.service==='digital'?'EYEBLINK DIGITAL':((C.services||[]).filter(function(s){return s.id===p.service})[0]||{}).label||'SERVICE'};
      oall('[data-sel]',function(e){ e.textContent=sel[e.dataset.sel]; }); oid('selName').textContent=sel.name;
      var pm=pmode(p); oid('selPrice').innerHTML=pm==='quote'? esc(L(p.priceText)||UI.quote) : (pm==='from'?'<small class="pfrom">'+esc(UI.from)+'</small> ':'')+'<bdi>'+esc(money(cur,p.price))+'</bdi>'+(+p.oldPrice>+p.price?' <s><bdi>'+esc(money(cur,p.oldPrice))+'</bdi></s>':'');
      oid('selUnit').textContent=L(p.unit)||'';
      oid('qtyRow').hidden=isPack(p)||pm==='quote'||(C.order||{}).askQty===false;
    }
    digMode(!!p&&p.service==='digital');
    calc();
    if(!oid('orderDone').hidden) showForm();
    if(open) openOrder();
  }
  // a dark liquid-glass dropdown in place of the browser's grey one (the real <select> stays for the form); «find» adds a search line for a long list
  function dsel(sel,icon,short,find){
    var w=sel._d; if(!w){ w=document.createElement('div'); w.className='dsel'; sel.parentNode.insertBefore(w,sel); w.appendChild(sel); sel.tabIndex=-1; sel.setAttribute('aria-hidden','true'); sel._d=w;
      var b=document.createElement('button'); b.type='button'; b.className='dsel-btn'; b.setAttribute('aria-haspopup','listbox'); b.setAttribute('aria-expanded','false'); w.appendChild(b);
      var l=document.createElement('ul'); l.className='dsel-list'; l.setAttribute('role','listbox'); l.hidden=true; w.appendChild(l);
      // the next choice that shows (a search hides the rest, and its own line is not a choice)
      var q=null, step=function(li,d){ do{ li=li[d]; }while(li&&(li.hidden||li.dataset.v==null)); return li; }, first=function(){ var f=l.firstChild; return f&&(f.hidden||f.dataset.v==null)?step(f,'nextSibling'):f; };
      if(find){ l.classList.add('has-find'); q=document.createElement('input'); q.type='search'; q.className='dsel-q'; q.placeholder=find; q.setAttribute('aria-label',find); q.autocomplete='off'; q.dir='auto';
        q.oninput=function(){ var s=q.value.trim().toLowerCase().replace(/^\+/,''); [].forEach.call(l.children,function(li){ if(li.dataset.v!=null) li.hidden=!!s&&(/^[0-9]+$/.test(s)? (li.dataset.d||'').indexOf(s)!==0 : (li.dataset.k||'').indexOf(s)<0); }); };
        q.onkeydown=function(e){ var f=first(); if(e.key==='ArrowDown'){ e.preventDefault(); if(f) f.focus(); } else if(e.key==='Enter'){ e.preventDefault(); if(f) f.click(); } else if(e.key==='Escape'){ e.stopPropagation(); open(false); b.focus(); } }; }
      var open=function(on){ l.hidden=!on; w.classList.toggle('open',on); b.setAttribute('aria-expanded',on); if(!on) return;
        var ow=w.closest('.ow'); if(ow){ var hr=(w.closest('.ow-step')||ow).getBoundingClientRect(), ar=(l.offsetParent||w).getBoundingClientRect(), up=ar.top-hr.top, dn=hr.bottom-ar.bottom-14, d=dn>=Math.min(l.scrollHeight,240)||dn>up;   // inside the order window: toward the side with room, never taller than it
          w.classList.toggle('down',d); l.style.maxHeight=Math.max(120,Math.min(q?262:226,(d?dn:up)-10))+'px'; }
        if(q){ q.value=''; q.oninput(); } var c=l.querySelector('[aria-selected="true"]')||first(); if(c&&q) c.scrollIntoView({block:'nearest'});
        if(q&&innerWidth>860) q.focus(); else if(c) c.focus(); };
      b.onclick=function(){ open(l.hidden); };
      l.onclick=function(e){ e.preventDefault();   // when the list sits inside a field's <label>: without this the click also opens the hidden native list
        var li=e.target.closest('li'); if(!li||li.dataset.v==null) return; sel.value=li.dataset.v; sel.dispatchEvent(new Event('change',{bubbles:true})); draw(); open(false); b.focus(); };
      l.onkeydown=function(e){ var li=document.activeElement; if(li===q) return; var n=step(li,'nextSibling'), p=step(li,'previousSibling');
        if(e.key==='ArrowDown'&&n){ e.preventDefault(); n.focus(); } else if(e.key==='ArrowUp'){ e.preventDefault(); if(p) p.focus(); else if(q) q.focus(); } else if(e.key==='Enter'||e.key===' '){ e.preventDefault(); li.click(); } else if(e.key==='Escape'){ e.stopPropagation(); open(false); b.focus(); } };
      document.addEventListener('click',function(e){ if(!w.contains(e.target)) open(false); });
      var draw=w._draw=function(){ var o=sel.options[sel.selectedIndex], D=sel._dial||{}; b.innerHTML='<span class="dv">'+(o&&icon(o.value)||'')+'<span>'+esc(o?(short?short(o.value):o.text):'')+'</span></span><i aria-hidden="true"></i>';
        l.innerHTML=[].map.call(sel.options,function(o){ var dc=D[o.value]; return '<li role="option" tabindex="-1" data-v="'+esc(o.value)+'"'+(find?' data-k="'+esc((o.value+' '+o.text).toLowerCase())+'" data-d="'+esc((dc||'').replace(/\D/g,''))+'"':'')+' aria-selected="'+(o.selected)+'"'+(o.dataset.sep?' class="sep"':'')+'>'+(icon(o.value)||'<span class="dot0"></span>')+'<span>'+esc(dc?o.dataset.n:o.text)+'</span>'+(dc?'<bdi dir="ltr">'+esc(dc)+'</bdi>':'')+'</li>'; }).join('');
        if(q){ var h=document.createElement('li'); h.className='dsel-find'; h.setAttribute('role','presentation'); h.appendChild(q); l.insertBefore(h,l.firstChild); } };
    }
    w._draw();
  }
  // the contact line: WhatsApp behind a dial code, or an Instagram handle after its @; sent as the one «contact» the panel already reads
  function setupContact(){ var ds=oid('f-dial'); if(!ds||ds._dial) return;
    var DN=null; try{ DN=new Intl.DisplayNames([lang],{type:'region'}); }catch(_){}
    var cn=function(k){ if(k==='PS') return AR?'فلسطين':'Palestine'; try{ return DN&&DN.of(k)||k; }catch(_){ return k; } }, top=window.EB_DIAL||[], seen={}, DIAL={}; top.forEach(function(x){ seen[x[0]]=1; });
    var all=top.concat((window.EB_WORLD||[]).filter(function(x){ return !seen[x[0]]; }).sort(function(a,b){ return cn(a[0]).localeCompare(cn(b[0]),lang); }));
    all.forEach(function(x){ DIAL[x[0]]=x[1]; }); ds._dial=DIAL;
    ds.innerHTML=all.map(function(x,i){ var n=esc(cn(x[0])); return '<option value="'+x[0]+'" data-n="'+n+'"'+(i===top.length?' data-sep="1"':'')+'>'+n+' '+x[1]+'</option>'; }).join('');
    // a first guess from the visitor's clock, then from the currency they chose
    var tz=''; try{ tz=Intl.DateTimeFormat().resolvedOptions().timeZone||''; }catch(_){}
    var g={'Asia/Dubai':'AE','Asia/Riyadh':'SA','Asia/Qatar':'QA','Asia/Kuwait':'KW','Asia/Bahrain':'BH','Asia/Muscat':'OM','Asia/Damascus':'SY','Asia/Amman':'JO','Asia/Beirut':'LB','Africa/Cairo':'EG','Asia/Baghdad':'IQ','Europe/Istanbul':'TR'}[tz]||(VC!=='$'&&(window.EB_CUR_FLAG||{})[VC]);
    if(g&&DIAL[g]) ds.value=g;
    dsel(ds,function(v){ return window.EB_FLAG2?EB_FLAG2(v):''; },function(v){ return DIAL[v]; },ds.dataset.find); }
  function contactValue(){ var c=oid('owContact');
    if(c.dataset.ch==='ig'){ var h=oid('f-ig').value.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i,'').replace(/^@+/,'').split(/[/?\s]/)[0]; return h?'@'+h:''; }
    var n=oid('f-wa').value.replace(/\D/g,'').replace(/^0+/,''); return n? oid('f-dial')._dial[oid('f-dial').value]+' '+n : ''; }
  // one shot at a time: the steps close like an eye, change, and open
  function goStep(n,now){ n=Math.max(0,Math.min(2,n)); var st=oid('owSteps'), secs=st.children, pr=oid('owProg');
    var swap=function(){ ostep=n; [].forEach.call(secs,function(s,i){ s.hidden=i!==n; });
      [].forEach.call(pr.children,function(b,i){ b.classList.toggle('on',i<=n); }); pr.setAttribute('aria-label',UI.stepOf.replace('{n}',n+1));
      oid('owBack').hidden=!n; oid('owGoNext').hidden=n===2; oid('owGoSend').hidden=n!==2; centreBtns();
      if(n===2) recap(); secs[n].scrollTop=0;
      if(!now){ var f=(n===1&&innerWidth>860)?oid('f-details'):secs[n].querySelector('h3'); if(f) f.focus({preventScroll:true}); } };
    if(now||matchMedia('(prefers-reduced-motion: reduce)').matches) return swap();
    oblink(st); setTimeout(swap,150); }
  function centreBtns(){ if(window.EBCentre&&olb) [].forEach.call(olb.querySelectorAll('.ow-go,.ow-bk,.ow-lnk'),EBCentre); }
  // the phone's «back» takes one shot back before it closes the window
  window.EBOrderBack=function(){ if(!olb||olb.hidden||!ostep||!oid('orderDone').hidden) return false; goStep(ostep-1); return true; };
  // the review shot repeats the brief, so the whole request is read on one screen
  function recap(){ var f=oid('orderForm'), E=f.elements, m=/^(\d{4})-(\d\d)-(\d\d)/.exec(E.deadline.value||'');
    var set=function(id,v,empty){ var e=oid(id); e.textContent=v||empty; e.classList.toggle('ph',!v); };
    set('owRIdea',E.details.value.trim().replace(/\s+/g,' '),'—');
    if(oid('order').classList.contains('dg')){ var one=function(n){ var i=f.querySelector('input[name='+n+']:checked'); return i?i.value:''; };
      set('owRFeat',[].map.call(f.querySelectorAll('#addons input:checked'),function(i){ return i.value; }).join(AR?'، ':', '),UI.notSet); set('owRLang',[].map.call(f.querySelectorAll('input[name=olang]:checked'),function(i){ return i.value; }).join(AR?'، ':', '),UI.notSet); set('owRBud',one('obudget'),UI.notSet); var rn=refNames(); oid('owRRefRow').hidden=!rn; if(rn) set('owRRef',rn,''); }
    var pv=[].map.call(f.querySelectorAll('input[name=platform]:checked'),function(i){return i.value}).join(AR?'، ':', '), dv=m?new Intl.DateTimeFormat(AR?'ar-u-nu-latn':'en-GB',{day:'numeric',month:'long'}).format(new Date(+m[1],m[2]-1,+m[3])):'', parts=[];
    if(!oid('platforms').hidden) parts.push(pv||UI.notSet); if(!E.deadline.closest('.ow-row').hidden) parts.push(dv||UI.later);
    var w=oid('owRWhen'); w.innerHTML=parts.map(function(x){ return '<bdi>'+esc(x)+'</bdi>'; }).join(' · '); w.classList.toggle('ph',!pv&&!dv); }
  function openOrder(){ if(!olb||(C.settings||{}).ordersOpen===false) return; lastFocus=document.activeElement; goStep(0,true); olb.hidden=false; olb._closing=0; void olb.offsetWidth;
    requestAnimationFrame(function(){ olb.classList.add('show'); centreBtns(); }); document.body.style.overflow='hidden'; root.classList.add('modal-open');
    waves(true,olb,olb.querySelector('.owc'));
    setTimeout(function(){ var h=oid(oid('orderDone').hidden?'selName':'owDoneT'); if(h) h.focus({preventScroll:true}); },500);
    try{ history.replaceState(null,'','#'+selected); }catch(_){} }
  function closeOrder(){ if(!olb||olb.hidden||olb._closing) return; olb._closing=1; olb.classList.remove('show');
    setTimeout(function(){ waves(false,olb); olb.hidden=true; olb._closing=0; document.body.style.overflow=''; root.classList.remove('modal-open'); if(lastFocus) lastFocus.focus(); try{ history.replaceState(null,'',location.pathname+location.search); }catch(_){} },340); }
  // the estimate, itemised: the service, each fixed add-on, then each percentage on what came before it
  function calc(){
    var P=C.packages||{}, cur=P.currency||'$', p=item(), qo=oid('qty');
    if(qo&&qo.textContent!==String(qty)){ qo.textContent=qty; oblink(qo); }
    if(!p){ ototal('—'); return; }
    var pm=pmode(p), q=isPack(p)?1:qty, base=pm==='quote'?0:+p.price*q, fixed=0, pct=0, QT=(p.service==='digital'&&L(DGO().priceV))||UI.quote;
    var lines=[[L(p.name)+(q>1&&pm!=='quote'?' × '+q:''), pm==='quote'?QT:money(cur,base)]];
    var on=[].map.call(document.querySelectorAll('#addons input:checked'),function(i){ return (P.addons||[]).filter(function(x){return x.id===i.value})[0]; }).filter(Boolean);
    on.forEach(function(a){ if(a.type!=='percent'){ fixed+=+a.price; lines.push([L(a.name),(pm==='quote'?'+':'')+money(cur,a.price)]); } });
    on.forEach(function(a){ if(a.type==='percent'){ pct+=+a.price; lines.push([L(a.name),pm==='quote'?'+'+a.price+'%':money(cur,Math.round((base+fixed)*a.price/100))]); } });
    var qh=lines.map(function(l){ return '<div><span>'+esc(l[0])+'</span><b>'+esc(l[1])+'</b></div>'; }).join('');
    oall('[data-quote]',function(e){ if(e.innerHTML!==qh) e.innerHTML=qh; });
    // «from»: the word sits beside the number (an attribute, so the total sent with the order stays a plain amount)
    oall('[data-total]',function(e){ if(pm==='from') e.setAttribute('data-pre',UI.from); else e.removeAttribute('data-pre'); e.classList.toggle('w',pm==='quote'); });
    ototal(pm==='quote'?QT:money(cur,Math.round((base+fixed)*(1+pct/100))));
  }
  function ototal(v){ oall('[data-total]',function(e){ if(e.textContent===v) return; e.textContent=v; oblink(e);
    var l=e.parentNode.querySelector('.ow-lid'); if(l){ l.classList.remove('draw'); void l.getBoundingClientRect(); l.classList.add('draw'); } }); }
  // who the request will be sent as (filled once the account script knows)
  function who(){ var w=oid('who'); if(!w) return;
    var A=window.EBAcct; if(!A){ w.textContent=UI.needAcct; return; }
    var show=function(u){ w.innerHTML= u&&u.user? esc(UI.signedAs)+'<b dir="ltr">'+esc(u.user.email)+'</b>' : u===false? '' : esc(UI.needAcct); };
    if(A.user===undefined) A.me().then(show); else show(A.user);
  }
  window.EBWho=who;
  // after sending: the window itself answers (the tick, the request number, the road ahead); offline, the details to copy
  function showDone(ok,code,summary){ var box=oid('orderDone'), ta=oid('orderText'), pn=oid('payNote'), it=item(), dg=!!it&&it.service==='digital', steps=L((dg&&DGO().next)||(C.order||{}).next)||[];
    olb.querySelector('.ow-sum').hidden=true; oid('orderForm').hidden=true; box.hidden=false;
    oid('owDoneT').textContent=ok?UI.sent:UI.offline; oid('owDoneP').textContent=ok?'':UI.offlineP; oid('owDoneP').hidden=ok;
    oid('owCode').querySelector('b').textContent=code;
    oid('oNext').innerHTML='<li class="done"><i>'+OCK+'</i><div><b>'+esc(UI.gotStep)+'</b><span>'+esc(UI.now)+'</span></div></li>'+steps.map(function(s,i){ return '<li'+(i?'':' class="act"')+'><i>'+(i+2)+'</i><div><b>'+esc(s)+'</b></div></li>'; }).join('');
    oid('owWay').hidden=!ok; pn.hidden=!ok||!pn.textContent||dg;
    ta.value=code+'\n'+summary; ta.hidden=ok; box.querySelector('.copy').hidden=ok; oid('owIg').hidden=ok;
    oid('owTrack').hidden=!ok; oid('owTrack').setAttribute('href','account#'+code);
    if(!ok){ try{ navigator.clipboard.writeText(ta.value).catch(function(){}); }catch(_){} }
    setTimeout(function(){ oid('owDoneT').focus({preventScroll:true}); centreBtns(); },60); }
  function showForm(){ oid('orderDone').hidden=true; olb.querySelector('.ow-sum').hidden=false; oid('orderForm').hidden=false; }
  document.addEventListener('submit',function(e){
    var f=e.target; if(f.id!=='orderForm') return; e.preventDefault();
    var E=f.elements, P=C.packages||{}, p=item(), empty=!E.details.value.trim();
    // the one button is «next» on the first two shots; the idea is the only thing we must have
    if(ostep<2||empty){ if(empty&&ostep){ if(ostep!==1) goStep(1); oid('owIdea').classList.add('bad'); E.details.focus({preventScroll:true}); return; } goStep(ostep+1); return; }
    if(!p){ toast(UI.pickFirst); closeOrder(); return; }
    var adds=[].map.call(document.querySelectorAll('#addons input:checked'),function(i){ var a=(P.addons||[]).filter(function(x){return x.id===i.value})[0]; return a? L(a.name):i.value; });
    var plats=[].map.call(f.querySelectorAll('input[name=platform]:checked'),function(i){return i.value});
    var ps=E.pay, pm=ps&&ps.value? ps.options[ps.selectedIndex].text : '';
    var items=[], cur=P.currency||'$';
    if(pmode(p)!=='quote'){ var q=isPack(p)?1:qty, run=+p.price*q, pcts=[]; items.push({name:L(p.name),qty:q,unit:+p.price});
      [].forEach.call(document.querySelectorAll('#addons input:checked'),function(i){ var a=(P.addons||[]).filter(function(x){return x.id===i.value})[0]; if(!a) return; if(a.type==='percent') pcts.push(a); else { items.push({name:L(a.name),qty:1,unit:+a.price}); run+=+a.price; } });
      pcts.forEach(function(a){ items.push({name:L(a.name)+' ('+a.price+'%)',qty:1,unit:Math.round(run*a.price)/100}); }); }
    var visit=null; try{ visit=JSON.parse(localStorage.getItem('eb-src')||'null'); }catch(_){}
    E.contact.value=contactValue();
    var dgx='', dg=p.service==='digital'; if(dg){ var G=DGO(), ck=function(n){ var i=f.querySelector('input[name='+n+']:checked'); return i?i.value:''; }; if(E.link.value.trim()){ addLink(E.link.value); E.link.value=''; }
      dgx=[adds.length?L(G.rFeat)+': '+adds.join(AR?'، ':', '):'', f.querySelector('input[name=olang]:checked')?L(G.rLang)+': '+[].map.call(f.querySelectorAll('input[name=olang]:checked'),function(i){ return i.value; }).join(AR?'، ':', '):'', ck('obudget')?L(G.rBudget)+': '+ck('obudget'):'', REFS.links.length?L(G.link)+': '+REFS.links.join(' '):'', REFS.files.length?UI.filesL+': '+REFS.files.map(function(x){ return x.name; }).join(AR?'، ':', '):''].filter(Boolean).join('\n'); }
    var data={package:p.id, packageName:L(p.name), addons:adds, items:items, cur:cur, visit:visit, total:oid('total').textContent, qty:isPack(p)?1:qty, platforms:plats, payPref:pm, ccy:VC,
      contact:E.contact.value.trim(), details:E.details.value.trim()+(dgx?'\n\n'+dgx:''), link:dg?(REFS.links.filter(function(x){ return /^https?:\/\//i.test(x); })[0]||''):E.link.value.trim(), deadline:E.deadline.value, deadlineAt:E.deadline.dataset.at||'', deadlineTz:E.deadline.dataset.tz||'', lang:lang, website:E.website?E.website.value:'',
      // the answers as fields too, for the panel's card (the brief above keeps them as words)
      digital:dg?{idea:E.details.value.trim(), needs:adds, langs:[].map.call(f.querySelectorAll('input[name=olang]:checked'),function(i){ return i.value; }), budget:(f.querySelector('input[name=obudget]:checked')||{}).value||'', links:REFS.links.slice()}:undefined};
    var btn=oid('owGo'), lab=oid('owGoSend'), old=lab.textContent, idle=function(){ btn.disabled=false; lab.textContent=old; centreBtns(); };
    btn.disabled=true; lab.textContent=UI.sending; centreBtns();
    var summary=[UI.pkg+': '+data.packageName+(data.qty>1?' × '+data.qty:''), UI.addons+': '+(adds.join('، ')||UI.none), plats.length?UI.platform+': '+plats.join('، '):'', UI.total+': '+data.total, '—', data.contact, data.details, data.link, data.deadline].filter(Boolean).join('\n');
    var offline=function(){ idle(); showDone(false,'EB-'+Math.random().toString(36).slice(2,7).toUpperCase(),summary); };
    var send=function(){
      fetch(BASE+'api/orders',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(data)})
        .then(function(r){ if(r.status===401) return 'login'; if(!r.ok) throw 0; return r.json(); })
        .then(function(j){ if(j==='login'){ idle(); window.EBAcct.require(function(u){ if(u){ btn.disabled=true; lab.textContent=UI.sending; send(); } else if(u===false) offline(); }); return; }
          var fin=function(failed){ idle(); showDone(true,j.code,summary); var un=oid('owUpNote'); if(un){ un.textContent=UI.upNote; un.hidden=!failed; }
            // the next request starts clean: this project's own fields, the add-ons and the count, its references
            E.details.value=''; E.details.style.height=''; E.link.value=''; E.deadline.value=''; [].forEach.call(f.querySelectorAll('#addons input,input[name=platform],input[name=olang],input[name=obudget]'),function(i){ i.checked=false; }); REFS={links:[],files:[]}; refsDraw(); qty=1; calc(); };
          // a digital project's files go up into its conversation once it exists (the button counts them), then the road after
          if(dg&&REFS.files.length) sendFiles(j.code,REFS.files.slice(),function(n,of){ lab.textContent=UI.uploading+' '+n+'/'+of; centreBtns(); }).then(fin); else fin(0); })
        .catch(offline);
    };
    if(!/^https?:/.test(location.protocol) || !window.EBAcct) return offline();
    window.EBAcct.require(function(u){ who(); if(u) send(); else if(u===false) offline(); else idle(); });
  });
  document.addEventListener('click',function(e){
    var c=e.target.closest('#orderDone .copy'); if(!c) return;
    var ta=oid('orderText');
    var ok=function(){ toast(UI.copied); };
    try{ navigator.clipboard.writeText(ta.value).then(ok,function(){ ta.select(); }); }catch(_){ ta.select(); }
  });
  // e-mail links: on a computer open a new Gmail message (a bare mailto does nothing when no mail app is set up); phones use their mail app
  document.addEventListener('click',function(e){
    var a=e.target.closest('a[href^="mailto:"]'); if(!a||e.defaultPrevented||!matchMedia('(pointer:fine)').matches) return;
    var m=/^mailto:([^?]*)(?:\?(.*))?$/i.exec(a.getAttribute('href')); if(!m) return;
    var q=new URLSearchParams(m[2]||''), u='https://mail.google.com/mail/?view=cm&fs=1&to='+encodeURIComponent(decodeURIComponent(m[1]))+(q.get('subject')?'&su='+encodeURIComponent(q.get('subject')):'')+(q.get('body')?'&body='+encodeURIComponent(q.get('body')):'');
    e.preventDefault(); window.open(u,'_blank','noopener');
  });
  function toast(t){ var d=document.createElement('div'); d.className='toast'; d.textContent=t; document.body.appendChild(d); setTimeout(function(){d.remove()},2200); }

  /* ---------------- visit stats (anonymous; admin → الإحصائيات) ---------------- */
  function rid(){ return Math.random().toString(36).slice(2,10); }
  function track(){
    if(!/^https?:/.test(location.protocol)||isDraft) return;
    try{
      var q=new URLSearchParams(location.search), ref=document.referrer||'', rh=''; try{ rh=ref?new URL(ref).host:''; }catch(_){}
      if(rh===location.host) ref='';
      var utm=[q.get('utm_source'),q.get('utm_medium'),q.get('utm_campaign')].filter(Boolean).join(' / ');
      var src=null; try{ src=JSON.parse(localStorage.getItem('eb-src')||'null'); }catch(_){}
      if(!src) src={source:q.get('utm_source')||rh.replace(/^www\./,'')||'direct',ref:ref.slice(0,200),landing:location.pathname,utm:utm,first:new Date().toISOString(),visits:0};
      var sid=sessionStorage.getItem('eb-sid'), ns=!sid; if(ns){ sid=rid(); sessionStorage.setItem('eb-sid',sid); src.visits=(src.visits||0)+1; }
      var vid=localStorage.getItem('eb-vid'), nv=!vid; if(nv){ vid=rid()+rid(); localStorage.setItem('eb-vid',vid); }
      localStorage.setItem('eb-src',JSON.stringify(src));
      var key='eb-pv:'+location.pathname; if(sessionStorage.getItem(key)) return; sessionStorage.setItem(key,'1');
      fetch(BASE+'api/track',{method:'POST',keepalive:true,headers:{'content-type':'application/json'},body:JSON.stringify({p:location.pathname,r:ref.slice(0,300),u:utm,l:lang,ns:ns,nv:nv,v:vid,s:sid,w:innerWidth})}).catch(function(){});
    }catch(_){}
  }

  // headings and their sub-lines sit on one line when they fit; when the words are too long for the width they wrap normally
  function fitLines(){
    var els=document.querySelectorAll('.page-hero h1,.page-hero .lead,.svc-hero h1,.head h2,.head>p,#workHead p');
    [].forEach.call(els,function(el){ el.classList.add('one-line'); });
    if(innerWidth<=860) return;
    requestAnimationFrame(function(){ [].forEach.call(els,function(el){ var box=el.parentNode.getBoundingClientRect(); if(el.scrollWidth>Math.ceil(box.width)+1) el.classList.remove('one-line'); }); });
  }
  var _rA=renderAll; renderAll=function(){ _rA(); fitLines(); };
  var fitT; addEventListener('resize',function(){ clearTimeout(fitT); fitT=setTimeout(fitLines,150); });
  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(fitLines);

  /* ---------------- boot ---------------- */
  renderAll(); track();
  if(isDraft){ var bar=document.createElement('div'); bar.className='draft-bar'; bar.innerHTML=UI.draft+' <button type="button" id="exitDraft">'+UI.exit+'</button>'; document.body.appendChild(bar);
    bar.querySelector('#exitDraft').addEventListener('click',function(e){ e.preventDefault(); try{ localStorage.removeItem('eb-preview'); }catch(_){} location.reload(); }); }
  else if(/^https?:/.test(location.protocol)){
    fetch(BASE+'api/content',{cache:'no-store'}).then(function(r){ return r.ok? r.json():null; }).then(function(j){
      if(j && j.services){ var sd={}; try{ sd=JSON.parse(document.getElementById('eb-seed').textContent); }catch(_){}
        for(var k in sd) if(!(k in j)) j[k]=sd[k];                 // sections added after the last publish keep their defaults
        if(j.digital&&sd.digital&&sd.digital.case&&(!j.digital.case||(j.digital.case.v||1)<(sd.digital.case.v||1))) j.digital.case=sd.digital.case;   // a case study published in an older shape
        if(j.digital&&sd.digital) for(var q in sd.digital) if(!(q in j.digital)) j.digital[q]=sd.digital[q];   // and the wing, inside a section published before it
        if(j.digital&&j.digital.wing&&sd.digital&&sd.digital.wing) ['journey','layers'].forEach(function(k){ var a=j.digital.wing[k], b=sd.digital.wing[k]; if(b&&(!a||(a.v||1)<(b.v||1))) j.digital.wing[k]=b; });   // the stages and the layers by their engineering names (7 Dec)
        if(j.digital&&j.digital.case&&sd.digital&&sd.digital.case&&sd.digital.case.approach&&(!j.digital.case.approach||(j.digital.case.approach.v||1)<(sd.digital.case.approach.v||1))) j.digital.case.approach=sd.digital.case.approach;   // and the case study's approach
        if(j.servicesIntro&&sd.servicesIntro&&(j.servicesIntro.v||1)<(sd.servicesIntro.v||1)){ j.services=(j.services||[]).filter(function(s){ return s.id!=='social'; }); ((j.packages||{}).items||[]).forEach(function(x){ if(x.service==='social') x.service='editing'; }); j.servicesIntro.p=sd.servicesIntro.p; j.servicesIntro.v=sd.servicesIntro.v; }   // four services (6 Dec): social ads leave, their reel joins editing
        if(j.contact&&sd.contact&&(j.contact.v||1)<(sd.contact.v||1)){ ['p','brief','v'].forEach(function(k){ j.contact[k]=sd.contact[k]; }); }   // the contact words and brief, for video and Eyeblink Digital
        if(j.faq&&sd.faq&&(j.faq.v||1)<(sd.faq.v||1)){ var fa={}; (sd.faq.items||[]).forEach(function(x){ fa[x.q&&x.q.ar]=x.a; }); (j.faq.items||[]).forEach(function(x){ var a=fa[x.q&&x.q.ar]; if(a) x.a=a; }); j.faq.v=sd.faq.v; }   // and three answers
        if(j.packages&&sd.packages&&sd.packages.dSeeded&&!j.packages.dSeeded){ var hv={}; (j.packages.items||[]).forEach(function(x){ hv[x.id]=1; }); j.packages.items=(j.packages.items||[]).concat((sd.packages.items||[]).filter(function(x){ return x.service==='digital'&&!hv[x.id]; })); j.packages.dSeeded=true; }   // the digital packages join a list published before them, once
        if(j.digital&&j.digital.order&&sd.digital&&sd.digital.order&&(j.digital.order.v||1)<(sd.digital.order.v||1)) j.digital.order=sd.digital.order;   // the window's words, published in their first shape
        if(j.packages&&j.packages.items&&sd.packages) (sd.packages.items||[]).forEach(function(x){ if(x.id!=='d-app') return; var a=j.packages.items.filter(function(y){ return y.id==='d-app'; })[0];
          if(a&&a.name&&a.name.ar==='تطبيق ويب') ['name','desc','features','needs'].forEach(function(k){ a[k]=x[k]; }); });   // the app package as first published (a web app), not edited since: the store app
        if(JSON.stringify(j)!==JSON.stringify(C)){ C=j; renderAll(); } }
      window.EBLive=true; document.dispatchEvent(new Event('eb:content'));
    }).catch(function(){});
  }
})();
