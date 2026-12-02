/* Eyeblink — the header for signed-in people, on every page:
   · the account icon opens a menu (account, workspace, invoices, notification settings, sign out)
   · Active Clients also get the «Workspace» link in the top bar and the dock, and the notifications bell
   The server decides who is a client; this only draws what it is told (cached for two minutes per tab). */
(function(){
  var root=document.documentElement, AR=root.lang!=='en', body=document.body;
  var BASE=body.getAttribute('data-base')||'', API=BASE+'api/', PAGE=body.getAttribute('data-page'), WS=BASE+'workspace';
  var bar=document.querySelector('.nav .bar'), acct=bar&&bar.querySelector('.acct-link');
  if(!bar||!acct||!/^https?:/.test(location.protocol)) return;
  var T=AR?{ws:'مساحة العمل',acct:'حسابي',inv:'الفواتير',newTask:'مهمة جديدة',out:'تسجيل الخروج',del:'حذف الحساب',client:'عميل متعاقد',customer:'حساب عميل',
      site:'الموقع الرئيسي',lang:'English',setWs:'الإعدادات',cat:{tasks:'المهام',requests:'طلبات المعلومات',deliveries:'التسليمات',comments:'التعليقات',projects:'المشاريع',billing:'الفواتير'},nt:'الإشعارات',all:'تعليم الكل كمقروء',none:'لا توجد إشعارات بعد.',seeAll:'كل الإشعارات',err:'تعذّر التحميل.'}
    :{ws:'Workspace',acct:'My account',inv:'Invoices',newTask:'New task',out:'Sign out',del:'Delete account',client:'Active client',customer:'Client account',
      site:'Main site',lang:'العربية',setWs:'Settings',cat:{tasks:'Tasks',requests:'Information requests',deliveries:'Deliveries',comments:'Comments',projects:'Projects',billing:'Invoices'},nt:'Notifications',all:'Mark all as read',none:'No notifications yet.',seeAll:'All notifications',err:'Could not load.'};
  var ICON={globe:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.3 3.6 5.1 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.1-3.6-8.5S9.6 5.8 12 3.5z"/></svg>',home:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11.5 12 5l8 6.5V20H14.5v-5h-5v5H4z"/></svg>',ws:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4" width="7" height="7" rx="2"/><rect x="13.5" y="4" width="7" height="7" rx="2"/><rect x="3.5" y="14" width="7" height="6" rx="2"/><rect x="13.5" y="14" width="7" height="6" rx="2"/></svg>',
    bell:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/></svg>',
    user:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="3.6"/><path d="M4.8 19.5c1.3-3.4 4-5 7.2-5s5.9 1.6 7.2 5"/></svg>',
    inv:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h9l3 3v14l-2-1.2-2 1.2-2-1.2-2 1.2-2-1.2-2 1.2z"/><path d="M9 9h6M9 12.5h6M9 16h3.5"/></svg>',
    set:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',
    plus:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    trash:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/></svg>',
    out:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4.5H7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h7"/><path d="M11 12h9M17 8.5 20.5 12 17 15.5"/></svg>'};
  function esc(t){ return String(t==null?'':t).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]}); }
  function get(p){ return fetch(API+p,{credentials:'same-origin',cache:'no-store'}).then(function(r){ return r.json(); }).catch(function(){ return null; }); }
  function post(p,b){ return fetch(API+p,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(b)}).then(function(r){ return r.json(); }).catch(function(){ return {ok:false}; }); }
  var KEY='eb-who', S=null;
  var links=document.getElementById('links'), dock=document.querySelector('.dock'), bell=null, panel=null, menu=null;
  function save(){ try{ sessionStorage.setItem(KEY,JSON.stringify({u:S.u,unread:S.unread,at:Date.now()})); }catch(_){} }
  function refresh(){
    return get('account?lite=1').then(function(j){
      if(!j||!j.ok){ S={u:null,unread:0}; save(); apply(); return; }
      S={u:j.user,unread:(S&&S.u&&S.u.email===j.user.email)?S.unread:0};
      // e-mails go out in the language of the version the person uses: if this page's language differs from the account's, follow the page
      var pl=document.documentElement.lang==='en'?'en':'ar'; if(j.user.lang&&j.user.lang!==pl){ post('account',{action:'lang',lang:pl}); j.user.lang=pl; }
      if(j.user.role!=='client'){ S.unread=0; save(); apply(); return; }
      return get('work?view=unread').then(function(w){ if(w&&w.ok) S.unread=w.unread; save(); apply(); });
    });
  }
  try{ var c=JSON.parse(sessionStorage.getItem(KEY)||'null'); if(c&&Date.now()-c.at<120000){ S=c; apply(); } }catch(_){}   // cached: draw at once, then confirm
  refresh();
  setInterval(function(){ if(!document.hidden&&S&&S.u&&S.u.role==='client') get('work?view=unread').then(function(w){ if(w&&w.ok){ S.unread=w.unread; save(); badge(); } }); },90000);

  /* ---- draw ---- */
  // the workspace is an app: no site menu in its bar; the way back to the site is in the account menu
  function apply(){
    var u=S&&S.u, cl=u&&u.role==='client';
    acct.classList.toggle('in',!!u); bar.classList.toggle('is-client',!!cl);
    // the account's photo in place of the person icon
    var pi=acct.querySelector('.acct-img'); if(u&&u.pic){ if(!pi){ pi=document.createElement('img'); pi.className='acct-img'; pi.alt=''; acct.appendChild(pi); } if(pi.getAttribute('src')!==u.pic) pi.src=u.pic; acct.classList.add('has-pic'); } else { if(pi) pi.remove(); acct.classList.remove('has-pic'); } try{ window.dispatchEvent(new CustomEvent('eb:who',{detail:u||null})); }catch(_){} if(u){ acct.title=u.name; acct.setAttribute('aria-haspopup','menu'); acct.setAttribute('aria-expanded','false'); } else { acct.removeAttribute('aria-haspopup'); acct.removeAttribute('aria-expanded'); }
    // the workspace link: top bar (first item) + mobile dock
    var li=links&&links.querySelector('.ws-li');
    if(cl&&links&&!li){ li=document.createElement('li'); li.className='ws-li'; li.innerHTML='<a class="ws-link eb-metal" href="'+WS+'"'+(PAGE==='workspace'?' aria-current="page"':'')+'><i aria-hidden="true"></i><span>'+T.ws+'</span></a>'; links.insertBefore(li,links.firstChild); }
    if(!cl&&li) li.remove();
    // phones: the workspace is a floating button above the bottom bar (not a bottom-bar item); hidden on the workspace page itself
    var fab=document.querySelector('.ws-fab');
    if(cl&&PAGE!=='workspace'&&!fab){ fab=document.createElement('a'); fab.className='ws-fab'; fab.href=WS; fab.innerHTML=ICON.ws+'<span>'+T.ws+'</span><b class="wsf-n" hidden></b>'; body.appendChild(fab); body.classList.add('has-wsfab'); }
    if(!cl&&fab){ fab.remove(); body.classList.remove('has-wsfab'); }
    // the bell
    if(cl&&!bell){ bell=document.createElement('button'); bell.type='button'; bell.className='hbell'; bell.setAttribute('aria-label',T.nt); bell.setAttribute('aria-haspopup','dialog'); bell.setAttribute('aria-expanded','false'); bell.innerHTML=ICON.bell+'<span class="hbadge" hidden></span>'; acct.parentNode.insertBefore(bell,acct); bell.addEventListener('click',togglePanel); bell.addEventListener('keydown',bellKey);
      bell.addEventListener('pointerenter',prefetch); bell.addEventListener('touchstart',prefetch,{passive:true}); }
    if(!cl&&bell){ bell.remove(); bell=null; }
    badge();
  }
  function badge(){ if(!bell) return; var n=S.unread||0, b=bell.querySelector('.hbadge'), fb=document.querySelector('.ws-fab .wsf-n'); if(fb){ fb.hidden=!n; fb.textContent=n>9?'9+':n; } b.hidden=!n; b.textContent=n>9?'9+':n; bell.classList.toggle('has',!!n);
    bell.setAttribute('aria-label',T.nt+(n?' ('+n+')':'')); try{ window.dispatchEvent(new CustomEvent('eb:unread',{detail:n})); }catch(_){} }

  /* ---- account menu ---- */
  acct.addEventListener('click',function(e){ if(!S||!S.u) return; e.preventDefault(); clearTimeout(hov); if(menu) return closeAll(); closeAll(); openMenu(e.detail===0?'key':'tap'); });   // detail 0: Enter or Space, the only opening that takes the first row (a tap on a phone lights none)
  // with a mouse the menu also opens on resting over the picture (a short wait, so passing over it does nothing) and closes on leaving it
  var hov=0, mouse=matchMedia('(hover: hover) and (pointer: fine)').matches;
  if(mouse){ var over=function(){ clearTimeout(hov); if(!menu&&S&&S.u) hov=setTimeout(function(){ if(!menu){ closeAll(); openMenu('hover'); } },180); };
    var out=function(e){ if(e.relatedTarget&&e.relatedTarget.closest&&e.relatedTarget.closest('.hmenu,.acct-link')) return; clearTimeout(hov); hov=setTimeout(function(){ if(menu&&!menu.matches(':hover')&&!acct.matches(':hover')) closeAll(); },260); };
    acct.addEventListener('mouseenter',over); acct.addEventListener('mouseleave',out);
    document.addEventListener('mouseover',function(e){ if(menu&&e.target.closest&&e.target.closest('.hmenu')) clearTimeout(hov); });
    document.addEventListener('mouseout',function(e){ if(menu&&e.target.closest&&e.target.closest('.hmenu')) out(e); }); }
  function item(href,icon,label,cls){ return '<a role="menuitem" class="'+(cls||'')+'" href="'+href+'">'+ICON[icon]+'<span>'+esc(label)+'</span></a>'; }
  // 1 Dec · the menu comes out of the picture and goes back into it (Laith chose «A, the drop»: https://claude.ai/artifact/9CQyaea6YV27imMTqa8qZW).
  // Its glass layer grows from the picture's box on a spring (the bar's drop) and the words follow row by row; a glass drop slides under
  // the row the pointer or the keys rest on. On a phone it sits on <body>, over a dimmed page and above the bottom bar, and scrolls
  // inside when it is taller than the room. With «reduce motion» it simply fades.
  var still=matchMedia('(prefers-reduced-motion: reduce)').matches, dim=null;
  var SPR=(function(z){ var w=6.2/z, wd=w*Math.sqrt(1-z*z), p=[]; for(var i=0;i<=48;i++){ var t=i/48; p.push(+(1-Math.exp(-z*w*t)*(Math.cos(wd*t)+(z*w/wd)*Math.sin(wd*t))).toFixed(4)); } p[48]=1;
    var s='linear('+p.join(',')+')'; try{ document.createElement('i').animate([{opacity:0},{opacity:1}],{duration:1,easing:s}).cancel(); return s; }catch(_){ return 'cubic-bezier(.2,1.25,.35,1)'; } })(.66);   // a browser without linear(): a curve with the same little overshoot
  // the source's box (the picture, the bell) in the popup's own units
  function fromBox(m,src){ var M=m.getBoundingClientRect(), A=src.getBoundingClientRect(), k=(m.offsetWidth&&M.width/m.offsetWidth)||1;
    return 'translate('+((A.left-M.left)/k)+'px,'+((A.top-M.top)/k)+'px) scale('+(A.width/M.width)+','+(A.height/M.height)+')'; }
  function grow(m,d,src,rows){
    if(d) d.animate([{opacity:0},{opacity:1}],{duration:still?0:300,fill:'forwards'});
    if(still){ m.animate([{opacity:0},{opacity:1}],{duration:160}); return; }
    m.querySelector('.hm-glass').animate([{transform:fromBox(m,src),borderRadius:'50%',opacity:.55},{transform:'none',borderRadius:'22px',opacity:1}],{duration:620,easing:SPR});
    rows.forEach(function(r,i){ r.animate([{opacity:0,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:340,delay:210+Math.min(i,10)*26,easing:'cubic-bezier(.2,.8,.2,1)',fill:'backwards'}); }); }
  function shrink(m,d,src){ var end=function(){ m.remove(); if(d) d.remove(); }, g=m.querySelector('.hm-glass'); m.style.pointerEvents='none'; m.classList.remove('show');
    if(d) d.animate([{opacity:1},{opacity:0}],{duration:still?0:260,fill:'forwards'});
    if(still){ m.animate([{opacity:1},{opacity:0}],{duration:140,fill:'forwards'}).onfinish=end; return; }
    g.nextElementSibling.animate([{opacity:1},{opacity:0}],{duration:120,fill:'forwards'});
    g.animate([{transform:'none',borderRadius:'22px',opacity:1},{transform:fromBox(m,src),borderRadius:'50%',opacity:0}],{duration:340,delay:50,easing:'cubic-bezier(.55,0,.7,.2)',fill:'forwards'}).onfinish=end; }
  // the glass drop under the row the pointer or the keys rest on (in the menu it turns rose on «delete account»); box holds the rows and
  // the drop, and scrolls them
  function plate(m,box,sel){
    var to=function(r){ var hl=box.querySelector('.hm-hl'); if(!hl) return; m.classList.toggle('del-on',!!(r&&r.classList.contains('hm-del'))); if(!r){ hl.style.opacity='0'; return; }
      var first=hl.style.opacity!=='1'; if(first) hl.style.transition='opacity .18s';
      hl.style.transform='translateY('+r.offsetTop+'px)'; hl.style.height=r.offsetHeight+'px'; if(first){ void hl.offsetWidth; hl.style.transition=''; } hl.style.opacity='1'; };
    box.addEventListener('pointerover',function(e){ var r=e.target.closest(sel); if(r) to(r); });
    box.addEventListener('pointerleave',function(){ var f=document.activeElement; to(f&&box.contains(f)?f.closest(sel):null); });
    box.addEventListener('focusin',function(e){ var r=e.target.closest(sel); if(r) to(r); }); }
  // the keys: the arrows go round the rows, Home and End to the ends. Tab: the menu closes and hands the way on from its source (a menu
  // button's way); in the panel its own controls take it in turn, and past either end it closes the same way. Escape is handled below
  function keys(e,box,sel,src,menuish){ var vis=function(q){ return [].filter.call(box.querySelectorAll(q),function(x){ return x.offsetParent!==null; }); }, L=vis(sel), i=L.indexOf(document.activeElement), dn=e.key==='ArrowDown';
    if((dn||e.key==='ArrowUp')&&L.length){ e.preventDefault(); L[i<0?(dn?0:L.length-1):(i+(dn?1:-1)+L.length)%L.length].focus(); }
    else if((e.key==='Home'||e.key==='End')&&L.length){ e.preventDefault(); L[e.key==='Home'?0:L.length-1].focus(); }
    else if(e.key==='Tab'){ var A=vis('a[href],button'), j=A.indexOf(document.activeElement);
      if(menuish||(e.shiftKey?j<=0:j===A.length-1)){ closeAll(); if(src&&src.isConnected){ src.focus({preventScroll:true}); if(e.shiftKey&&!menuish) e.preventDefault(); } } } }
  // a popup lives on <body>: inside the glass bar its own glass could only blur the bar (a glass element is a backdrop root for what is in
  // it), and on a phone the workspace's bottom bar sat above the header's layer. A computer: under the bar, by its source; a phone: across
  // the screen, over a dimmed page. «show» tells back.js it is open (the phone's back button closes it). The bar moves once the page
  // scrolls: more than a little scroll closes it
  function seat(m,src,ph){
    if(ph){ dim=document.createElement('div'); dim.className='hm-dim'; body.appendChild(dim); dim.addEventListener('click',closeAll); dim.addEventListener('touchmove',function(e){ e.preventDefault(); },{passive:false}); }
    body.appendChild(m); m.classList.add('show'); var top=Math.round(bar.getBoundingClientRect().bottom+10), A=src.getBoundingClientRect();
    m.style.top=top+'px'; m.style.setProperty('--mh',(innerHeight-top-16)+'px');
    if(!ph){ var W=m.offsetWidth; m.style.left=Math.round(AR?Math.max(12,A.left-14):Math.min(innerWidth-12-W,A.right+14-W))+'px'; }
    var y0=scrollY; addEventListener('scroll',function sc(){ if(menu!==m&&panel!==m) return removeEventListener('scroll',sc); if(Math.abs(scrollY-y0)>24){ removeEventListener('scroll',sc); closeAll(); } },{passive:true}); }
  function openMenu(how){
    var u=S.u, cl=u.role==='client', ws=PAGE==='workspace', lang=bar.querySelector('.lang'), ph=matchMedia('(max-width:860px)').matches;
    var init=(String(u.name||u.email||'?').trim().charAt(0)||'?').toUpperCase(), pic=u.pic?'<img src="'+esc(u.pic)+'" alt="">':esc(init);
    menu=document.createElement('div'); menu.className='hmenu'+(ph?' ph':''); menu.setAttribute('role','menu'); menu.setAttribute('aria-label',T.acct);
    menu.innerHTML='<div class="hm-glass"></div><div class="hm-in"><span class="hm-hl" aria-hidden="true"></span>'+
      '<div class="hm-h"><span class="hm-av" aria-hidden="true">'+pic+'</span><div><b>'+esc(u.name)+'</b><small><bdi>'+esc(u.email)+'</bdi></small></div></div>'+
      '<div class="hm-role'+(cl?' on':'')+'"><i></i>'+(cl?T.client:T.customer)+'</div>'+
      // on the site: a client's way into the workspace; inside the workspace: nothing its own bar already has
      (cl&&!ws?item(WS,'ws',T.ws,'hm-key')+item(WS+'#w/invoices','inv',T.inv)+item(WS+'#w/settings','set',T.setWs)+'<i class="hm-sep"></i>':'')+
      (ws?(cl?item(WS+'#w/settings','set',T.setWs):'')+item(BASE||'./','home',T.site)+(lang?item(lang.getAttribute('href').split('#')[0],'globe',T.lang,'c-lang'):'')+'<i class="hm-sep"></i>':'')+
      item(BASE+'account','user',T.acct)+'<button type="button" role="menuitem" class="hm-out">'+ICON.out+'<span>'+T.out+'</span></button>'+
      '<i class="hm-sep"></i><button type="button" role="menuitem" class="hm-del">'+ICON.trash+'<span>'+T.del+'</span></button></div>';
    var im=menu.querySelector('.hm-av img'); if(im) im.onerror=function(){ im.replaceWith(document.createTextNode(init)); };   // a picture that does not load: the first letter
    var mine=menu; seat(menu,acct,ph);
    acct.setAttribute('aria-expanded','true'); grow(menu,dim,acct,[].slice.call(menu.querySelector('.hm-in').children,1)); plate(menu,menu.querySelector('.hm-in'),'[role=menuitem]');
    menu.addEventListener('keydown',function(e){ keys(e,mine,'[role=menuitem]',acct,true); });
    menu.querySelector('.hm-del').onclick=function(){ closeAll(); delSheet(); };
    menu.querySelector('.hm-out').onclick=function(){ post('account',{action:'logout'}).then(function(){ try{ sessionStorage.removeItem(KEY); }catch(_){} location.href=(BASE||'./'); }); };
    menu.addEventListener('click',function(e){ var a=e.target.closest('a'); if(!a) return;
      // the language item works like the bar's switch: same view, and the account's e-mail language follows
      if(a.classList.contains('c-lang')){ a.setAttribute('href',a.getAttribute('href').split('#')[0]+location.hash); try{ navigator.sendBeacon(API+'account',new Blob([JSON.stringify({action:'lang',lang:document.documentElement.lang==='en'?'ar':'en'})],{type:'application/json'})); }catch(_){} return; }
      sameHash(e,a); });
    // opened by the pointer (resting on the picture, a click, a tap): no row taken; by the keys: the first one, once the rows are there (its glass drop with them)
    // a tap or a click: the menu itself, so a screen reader is inside it while no row is lit
    var f=how==='key'?menu.querySelector('[role=menuitem]'):how==='tap'?menu:null; if(f===menu) menu.setAttribute('tabindex','-1');
    if(f) setTimeout(function(){ if(menu===mine) f.focus({preventScroll:true}); },still?0:240);
  }
  /* ---- deleting one's own account: what goes, what stays, open work, the 14 days, then proof (password, or the e-mail for a Google account) ---- */
  var D=AR?{eye:'ACCOUNT',h:'حذف الحساب',lead:'نأسف لرحيلك. هذا ما سيحدث لبياناتك:',goes:'يُحذف',stays:'يبقى',
      g:['حسابك وبيانات الدخول','المشاريع والمهام والرسائل','الملفات ومكتبة الهوية','الإشعارات والتفضيلات'],s:['الفواتير وسجل المدفوعات، لأغراض محاسبية'],
      tasks:function(n){ return n===1?'عمل واحد قيد التنفيذ':n===2?'عملان قيد التنفيذ':n+(n<=10?' أعمال':' عملاً')+' قيد التنفيذ'; },
      warn:function(t,d){ return 'لديك '+[t,d].filter(Boolean).join(' و')+'. '+(t&&d?'سيتوقف العمل عليها، وتبقى الفاتورة مستحقة':t?'سيتوقف العمل عليها':'تبقى الفاتورة مستحقة'); },
      due:function(x){ return 'فاتورة غير مسددة بقيمة '+x; },
      grace:function(d){ return 'يُجمَّد حسابك الآن، ويُحذف نهائياً في <b>'+d+'</b>. إن غيّرت رأيك، سجّل دخولك قبل هذا التاريخ واستعده كما كان'; },
      pw:'كلمة السر للتأكيد',em:'اكتب بريدك الإلكتروني للتأكيد',agree:'أفهم أن الحذف يصبح نهائياً بعد 14 يوماً',go:'احذف حسابي',cancel:'إلغاء',
      hint:'يتفعّل الزر حين تكتب {x} وتعلّم المربع',hpw:'كلمة السر',hem:'بريدك الإلكتروني',wait:'لحظة…',load:'جارٍ التحميل…',
      doneH:'استلمنا طلبك',doneP:function(d){ return 'جُمِّد حسابك، وسيُحذف نهائياً في <b>'+d+'</b>. أرسلنا إليك رسالة فيها طريقة التراجع'; },ok:'حسناً',
      e:{wrong:'كلمة السر غير صحيحة',email:'البريد لا يطابق بريد حسابك','too many attempts':'محاولات كثيرة، حاول بعد قليل',net:'تعذّر الاتصال، حاول مرة أخرى'}}
    :{eye:'ACCOUNT',h:'Delete account',lead:'We are sorry to see you go. Here is what happens to your data:',goes:'Deleted',stays:'Kept',
      g:['Your account and sign-in','Projects, tasks and messages','Files and brand library','Notifications and preferences'],s:['Invoices and payment records, for accounting'],
      tasks:function(n){ return n===1?'one piece of work in progress':n+' pieces of work in progress'; },
      warn:function(t,d){ return 'You have '+[t,d].filter(Boolean).join(' and ')+'. '+(t&&d?'Work on it will stop, and the invoice stays due':t?'Work on it will stop':'The invoice stays due'); },
      due:function(x){ return 'an unpaid invoice of '+x; },
      grace:function(d){ return 'Your account is frozen now and deleted for good on <b>'+d+'</b>. Changed your mind? Sign in before then and restore it as it was'; },
      pw:'Your password, to confirm',em:'Type your e-mail to confirm',agree:'I understand the deletion becomes final after 14 days',go:'Delete my account',cancel:'Cancel',
      hint:'The button turns on once you type {x} and tick the box',hpw:'your password',hem:'your e-mail',wait:'One moment…',load:'Loading…',
      doneH:'We have your request',doneP:function(d){ return 'Your account is frozen and will be deleted for good on <b>'+d+'</b>. We have e-mailed you the way back'; },ok:'Done',
      e:{wrong:'That password is not right',email:'That is not your account\'s e-mail','too many attempts':'Too many attempts, try again shortly',net:'Could not connect, try again'}};
  function day(iso){ return new Date(iso).toLocaleDateString(AR?'ar-u-nu-latn':'en-GB',{day:'numeric',month:'long',year:'numeric'}); }
  function money(c,a){ return '<bdi dir="ltr">'+esc(c)+a.toLocaleString('en-US',{maximumFractionDigits:2})+'</bdi>'; }
  function delSheet(){
    var m=document.createElement('div'); m.className='acct-modal del-modal'; m.setAttribute('role','dialog'); m.setAttribute('aria-modal','true'); m.setAttribute('aria-labelledby','delH');
    m.innerHTML='<div class="sheet glass"><button class="x" type="button" aria-label="'+(AR?'إغلاق':'Close')+'">×</button><div class="dm"><p class="muted">'+D.load+'</p></div></div>';
    document.body.appendChild(m); document.body.style.overflow='hidden'; requestAnimationFrame(function(){ m.classList.add('show'); });
    var last=document.activeElement, ended=false, close=function(){ if(ended) return; ended=true; m.classList.remove('show'); document.body.style.overflow=''; removeEventListener('keydown',k); setTimeout(function(){ m.remove(); },420); if(last&&last.focus) try{ last.focus(); }catch(_){} };
    var k=function(e){ if(e.key==='Escape') close(); }; addEventListener('keydown',k);
    m.querySelector('.x').onclick=close; m.addEventListener('click',function(e){ if(e.target===m) close(); });
    var box=m.querySelector('.dm');
    post('account',{action:'deletePreview'}).then(function(j){
      if(!j||!j.ok){ box.innerHTML='<p class="msg">'+D.e.net+'</p>'; return; }
      var t=j.tasks?D.tasks(j.tasks):'', d=(j.due||[]).length?D.due(j.due.map(function(x){ return money(x.cur,x.amt); }).join(' + ')):'';
      var proof=j.password?'<label class="dm-f">'+D.pw+'<input name="pw" type="password" dir="ltr" autocomplete="current-password"></label>':'<label class="dm-f">'+D.em+'<input name="em" type="email" dir="ltr" autocomplete="off" spellcheck="false"></label>';
      box.innerHTML='<span class="eyebrow dm-eye">'+D.eye+'</span><h2 id="delH">'+D.h+'</h2><p class="muted">'+D.lead+'</p>'+
        '<div class="dm-cols"><div class="go"><h6>'+D.goes+'</h6><ul>'+D.g.map(function(x){ return '<li>'+x+'</li>'; }).join('')+'</ul></div><div class="st"><h6>'+D.stays+'</h6><ul>'+D.s.map(function(x){ return '<li>'+x+'</li>'; }).join('')+'</ul></div></div>'+
        (t||d?'<div class="dm-warn"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17h.01"/></svg><span>'+D.warn(t,d)+'</span></div>':'')+
        '<div class="dm-grace"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><span>'+D.grace(esc(day(j.until)))+'</span></div>'+
        '<form class="form dm-form" novalidate>'+proof+'<label class="dm-chk"><input type="checkbox" name="agree"><span>'+D.agree+'</span></label>'+
        '<div class="dm-acts"><button type="submit" class="dm-go" disabled>'+D.go+'</button><button type="button" class="dm-no">'+D.cancel+'</button></div>'+
        '<p class="msg" role="alert"></p><p class="dm-hint">'+D.hint.replace('{x}',j.password?D.hpw:D.hem)+'</p></form>';
      var f=box.querySelector('form'), E=f.elements, go=f.querySelector('.dm-go'), msg=f.querySelector('.msg'), inp=E.pw||E.em;
      var ready=function(){ go.disabled=!(E.agree.checked&&(E.pw?E.pw.value.length>0:/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(E.em.value.trim()))); };
      f.addEventListener('input',ready); f.addEventListener('change',ready); f.querySelector('.dm-no').onclick=close;
      setTimeout(function(){ inp.focus(); },350);
      f.onsubmit=function(e){ e.preventDefault(); if(go.disabled) return; var old=go.textContent; go.disabled=true; go.textContent=D.wait; msg.textContent='';
        post('account',{action:'deleteAccount',agree:true,password:E.pw?E.pw.value:undefined,email:E.em?E.em.value.trim():undefined}).then(function(r){
          if(!r||!r.ok){ go.textContent=old; ready(); msg.textContent=D.e[r&&r.error]||D.e.net; inp.focus(); return; }
          try{ sessionStorage.removeItem(KEY); }catch(_){}
          box.innerHTML='<span class="eyebrow dm-eye">'+D.eye+'</span><h2 id="delH">'+D.doneH+'</h2><p class="muted">'+D.doneP(esc(day(r.until)))+'</p><div class="dm-acts"><button type="button" class="btn btn-primary eb-metal dm-ok">'+D.ok+'</button></div>';
          var ok=box.querySelector('.dm-ok'); ok.focus(); ok.onclick=function(){ location.href=(BASE||'./'); }; m.querySelector('.x').onclick=ok.onclick; ended=true; }); };
    });
  }
  // a link to the workspace while on it only changes the hash
  function sameHash(e,a){ var h=a.getAttribute('href'); if(PAGE==='workspace'&&h.indexOf(WS)===0){ e.preventDefault(); var x=h.slice(WS.length)||'#w'; if(location.hash!==x) location.hash=x; else window.dispatchEvent(new HashChangeEvent('hashchange')); closeAll(); } else closeAll(); }

  /* ---- notifications panel ---- */
  // 1 Dec · it comes out of the bell and goes back into it, the account menu's way (Laith chose «A, the drop» for the menu, then the same
  // for the bell). Its rows are the workspace's notifications page in small: an unread one in light with the horizon's dot, its kind and
  // time under it. Choosing by kind is the notifications page's (six words do not fit one quiet line here). The last list is kept: a
  // second opening draws it at once, and the server's answer replaces it when it differs.
  var NT=AR?{accept:'قُبلت مهمة «%t»',info:'يحتاج الاستوديو إلى معلومات لمهمة «%t»',reject:'بخصوص مهمة «%t»',progress:'بدأ تنفيذ «%t»',status:'تحديث على «%t»',date:'موعد جديد لـ«%t»',dateNo:'بقي موعد «%t» كما هو',completed:'اكتملت مهمة «%t»',
      deliver:'نسخة جديدة من «%t» جاهزة للمراجعة',comment:'تعليق جديد من الاستوديو على «%t»',project:'مشروع جديد: «%n»',file:'ملف جديد في «%n»',invoice:'فاتورة جديدة %no',invoicePaid:'وصلت دفعتك للفاتورة %no',invoiceDue:'الفاتورة %no متأخرة',recurring:'مهمة دورية جديدة «%t»',added:'أضاف الاستوديو مهمة «%t»',report:'التقرير الشهري لـ«%n» جاهز',
      reviewWaiting:'النسخة %l من «%t» بانتظار رأيك',reviewFinal:'التسليم النهائي لـ«%t» بانتظار رأيك',infoWaiting:'ما زلنا بانتظار بعض التفاصيل لبدء «%t»',extras:'إضافة على «%t» بانتظار موافقتك',invoiceSoon:'تذكير ودّي بموعد الفاتورة %no',invoiceFollow:'نتابع معك بخصوص الفاتورة %no',periodReport:'تقريرك جاهز: ما أنجزناه %n',other:'تحديث جديد'}
    :{accept:'“%t” was accepted',info:'The studio needs information for “%t”',reject:'About “%t”',progress:'Work started on “%t”',status:'Update on “%t”',date:'New date for “%t”',dateNo:'The date of “%t” stays',completed:'“%t” is complete',
      deliver:'A new version of “%t” is ready',comment:'New studio comment on “%t”',project:'New project: “%n”',file:'New file in “%n”',invoice:'New invoice %no',invoicePaid:'Payment received for %no',invoiceDue:'Invoice %no is overdue',recurring:'New recurring task “%t”',added:'The studio added “%t”',report:'Monthly report for “%n” is ready',
      reviewWaiting:'Version %l of “%t” awaits your review',reviewFinal:'The final delivery of “%t” awaits your review',infoWaiting:'We are still waiting for a few details to start “%t”',extras:'An addition on “%t” awaits your approval',invoiceSoon:'A gentle reminder about invoice %no',invoiceFollow:'Following up on invoice %no',periodReport:'Your report is ready: what we did %n',other:'A new update'};
  // %no goes first: it holds %n
  function ntext(n){ var d=n.data||{}, t=NT[n.kind==='reviewWaiting'&&d.final?'reviewFinal':n.kind]||(d.title?NT.status:NT.other);
    return t.replace('%no',d.no||'').replace('%t',d.title||'').replace('%n',d.name||d.title||'').replace('%l',d.label||''); }
  function ago(s){ try{ var m=(Date.now()-new Date(s))/6e4; if(m<1) return AR?'الآن':'now'; if(m<60) return AR?'قبل '+Math.round(m)+' د':Math.round(m)+'m'; if(m<1440) return AR?'قبل '+Math.round(m/60)+' س':Math.round(m/60)+'h';
    return new Date(s).toLocaleDateString(AR?'ar-u-nu-latn':'en-GB',{day:'numeric',month:'short'}); }catch(_){ return ''; } }
  // ADD: a second transform can be added on top of the opening's (the list arriving while the glass still grows)
  var NJ=null, NP=null, ADD=(function(){ try{ var a=document.createElement('i').animate([{opacity:0},{opacity:1}],{duration:1,composite:'add'}), ok=!!a.effect&&a.effect.composite==='add'; a.cancel(); return ok; }catch(_){ return false; } })();
  function fetchN(){ return NP||(NP=get('work?view=notifications').then(function(j){ NP=null; if(j&&j.ok){ j.at=Date.now(); NJ=j; S.unread=j.unread; save(); badge(); } return j; })); }
  function prefetch(){ if(!panel&&(!NJ||Date.now()-NJ.at>3e4)) fetchN(); }   // the pointer or a finger on the bell: the list is often here before the click
  function togglePanel(e){ e.stopPropagation(); if(panel) return closeAll(); closeAll(); openPanel(e.detail===0); }   // detail 0: Enter or Space, so the first row takes the focus
  function bellKey(e){ if(e.key!=='ArrowDown') return; e.preventDefault(); if(!panel){ closeAll(); openPanel(true); } else { var f=panel.querySelector('.hp-i,.hp-f'); if(f) f.focus(); } }
  function row(n){ var d=n.data||{}, c=T.cat[n.cat];
    return '<a class="hp-i'+(n.read_at?'':' new')+'" href="'+WS+esc(n.link||'#w')+'" data-id="'+n.id+'"><i class="hp-nd" aria-hidden="true"></i><span class="hp-tx"><span class="t">'+esc(ntext(n))+'</span>'+
      (d.note?'<span class="hp-nn">'+esc(d.note)+'</span>':'')+'<span class="p">'+esc((c?c+' · ':'')+ago(n.created_at))+'</span></span></a>'; }
  function sig(j){ return j.items.map(function(n){ return n.id+(n.read_at?'r':''); }).join(); }
  function openPanel(byKey){
    var ph=matchMedia('(max-width:860px)').matches, mine=panel=document.createElement('div'), J=null, t0=Date.now(), want=byKey;
    mine.className='hpanel'+(ph?' ph':''); mine.setAttribute('role','dialog'); mine.setAttribute('aria-label',T.nt);
    mine.innerHTML='<div class="hm-glass"></div><div class="hp-in"><div class="hp-h"><b>'+T.nt+'</b><button type="button" class="hp-all" hidden>'+T.all+'</button></div>'+
      '<div class="hp-l"><div class="hp-load" aria-hidden="true"><i></i><i></i><i></i></div></div>'+
      '<a class="hp-f" href="'+WS+'#w/notifications">'+T.seeAll+'</a></div>';
    var inn=mine.querySelector('.hp-in'), list=mine.querySelector('.hp-l'), all=mine.querySelector('.hp-all'), foot=mine.querySelector('.hp-f');
    // more rows below: the list's foot fades instead of cutting a row in half
    var edge=function(){ list.classList.toggle('more',list.scrollHeight-list.clientHeight-list.scrollTop>2); }; list.addEventListener('scroll',edge,{passive:true});
    // a new height: the glass follows it from the top and the closing line with it (transforms only), and the rows rise in
    var settle=function(h0,how){ if(still) return; var h1=mine.offsetHeight, g=mine.querySelector('.hm-glass'), ez='cubic-bezier(.2,.8,.2,1)';
      if(Math.abs(h1-h0)>1&&(ADD||!g.getAnimations().length)){ var o={duration:380,easing:ez}; if(ADD) o.composite='add';
        g.animate([{transform:'scaleY('+(h0/h1)+')'},{transform:'scaleY(1)'}],o); foot.animate([{transform:'translateY('+(h0-h1)+'px)'},{transform:'translateY(0)'}],o);
        if(h1>h0) inn.animate([{clipPath:'inset(0 0 '+(h1-h0)+'px 0 round 22px)'},{clipPath:'inset(0 0 0 0 round 22px)'}],{duration:380,easing:ez}); }
      var w=how==='in'?Math.max(0,210-(Date.now()-t0)):0;
      [].forEach.call(list.querySelectorAll('.hp-i,.hp-e'),function(r,i){ r.animate(how==='in'?[{opacity:0,transform:'translateY(7px)'},{opacity:1,transform:'none'}]:[{opacity:0},{opacity:1}],{duration:how==='in'?340:220,delay:how==='in'?w+Math.min(i,10)*26:0,easing:ez,fill:'backwards'}); }); };
    // how: '' (the opening moves it), 'in' (the first list, after the waiting rows), 'swap' (a newer list)
    var draw=function(how){ var h0=mine.offsetHeight, f=document.activeElement, fid=f&&list.contains(f)&&f.getAttribute('data-id');
      list.innerHTML='<span class="hm-hl" aria-hidden="true"></span>'+(J.items.length?J.items.slice(0,12).map(row).join(''):'<p class="hp-e">'+T.none+'</p>');
      all.hidden=!J.items.some(function(n){ return !n.read_at; });
      if(fid) (list.querySelector('[data-id="'+fid+'"]')||list.querySelector('.hp-i')||foot).focus({preventScroll:true});
      edge(); if(how) settle(h0,how); };
    seat(mine,bell,ph); bell.setAttribute('aria-expanded','true');
    if(NJ){ J=NJ; draw(''); }
    grow(mine,dim,bell,[].slice.call(inn.querySelectorAll(J?'.hp-h,.hp-i,.hp-e,.hp-f':'.hp-h,.hp-load,.hp-f')));
    plate(mine,list,'.hp-i');
    // opened by the keys: the first row takes the focus once it is there
    var lead=function(){ var f=want&&(list.querySelector('.hp-i')||(J&&foot)); if(!f) return; want=false; setTimeout(function(){ if(panel===mine) f.focus({preventScroll:true}); },still?0:Math.max(0,240-(Date.now()-t0))); };
    lead();
    fetchN().then(function(j){ if(panel!==mine) return;
      if(!j||!j.ok){ if(!J){ var h0=mine.offsetHeight; list.innerHTML='<p class="hp-e">'+T.err+'</p>'; edge(); settle(h0,'in'); if(want){ want=false; foot.focus({preventScroll:true}); } } return; }
      if(J&&sig(J)===sig(j)){ J=j; return; } var how=J?'swap':'in'; J=j; draw(how); lead(); });
    list.addEventListener('click',function(e){ var a=e.target.closest('a[data-id]'); if(!a) return; var id=+a.getAttribute('data-id');
      if(a.classList.contains('new')){ post('work',{action:'read',ids:[id]}); S.unread=Math.max(0,(S.unread||0)-1); save(); badge(); J.items.forEach(function(n){ if(n.id===id) n.read_at=new Date().toISOString(); }); }
      sameHash(e,a); });
    all.addEventListener('click',function(){ if(all.busy) return; all.busy=1; post('work',{action:'read',all:true}).then(function(r){ all.busy=0; if(!r||!r.ok) return; S.unread=0; save(); badge(); var at=new Date().toISOString();
      if(J) J.items.forEach(function(n){ if(!n.read_at) n.read_at=at; }); [].forEach.call(mine.querySelectorAll('.hp-i.new'),function(x){ x.classList.remove('new'); });
      if(document.activeElement===all) (list.querySelector('.hp-i')||foot).focus({preventScroll:true}); all.hidden=true; if(window.EBPortal&&EBPortal.notified) EBPortal.notified(); }); });
    foot.addEventListener('click',function(e){ sameHash(e,foot); });
    mine.addEventListener('keydown',function(e){ keys(e,mine,'.hp-i,.hp-f',bell,false); });
  }
  function closeAll(){
    if(menu){ var m=menu, d=dim; menu=null; dim=null; acct.setAttribute('aria-expanded','false'); shrink(m,d,acct); }
    if(panel){ var p=panel, e=dim; panel=null; dim=null; if(bell) bell.setAttribute('aria-expanded','false'); shrink(p,e,bell&&bell.isConnected?bell:acct); }
  }
  document.addEventListener('click',function(e){ if((menu||panel)&&!e.target.closest('.hmenu,.hpanel,.hbell,.acct-link')) closeAll(); });
  document.addEventListener('keydown',function(e){ if(e.key==='Escape'&&(menu||panel)){ var w=panel?bell:acct; closeAll(); if(w) w.focus(); } });
  window.EBHdr={ refresh:refresh, setUnread:function(n){ if(!S) return; S.unread=+n||0; save(); badge(); }, user:function(){ return S&&S.u; } };
})();
