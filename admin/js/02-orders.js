/* Eyeblink admin · orders — loaded after the files before it; all of admin/js shares one scope */
  /* ---------------- orders ---------------- */
  var ST={'new':'جديد','discussing':'قيد النقاش','confirmed':'مؤكَّد','awaiting-payment':'بانتظار الدفع','paid':'مدفوع','in-progress':'قيد التنفيذ','review':'بانتظار المراجعة','delivered':'مُسلَّم','cancelled':'ملغى'};
  function sampleOrders(){ return [{key:'order:demo',code:'EB-DEMO1',status:'new',createdAt:new Date().toISOString(),name:'طلب تجريبي',contact:'@client.account',details:'فيديو موشن 45 ثانية لإطلاق منتج. (هذا طلب تجريبي ليظهر لك شكل الصندوق)',package:'motion',packageName:'فيديو موشن غرافيك',addons:['كتابة السكريبت'],total:'85 $',lang:'ar',price:'',method:'',paid:false,paidAmount:'',notes:'',history:[{at:new Date().toISOString(),status:'new'}],email:'client@example.com',unread:1,messages:[{from:'client',text:'مرحباً، هل يمكن التسليم قبل نهاية الأسبوع؟',at:new Date().toISOString()}],demo:true}]; }
  function loadOrders(){
    if(!LIVE){ if(!ORDERS.length) ORDERS=sampleOrders(); if(TAB==='orders') renderOrders(); else renderTabs(); return; }
    fetch(API+'/orders',{headers:headers({})}).then(function(r){return r.json()}).then(function(j){ ORDERS=j.orders||[]; ORD_READY=true; if(TAB==='orders') renderOrders(); else { renderTabs(); if(TAB==='reports'&&REP&&!REP.err) renderReports(); } }).catch(function(){});
  }
  function contactLink(c,text){
    c=String(c||'').trim(); var digits=c.replace(/[^0-9]/g,'');
    if(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c)) return 'mailto:'+c+'?body='+encodeURIComponent(text);   // an address has a name before its @ (an Instagram handle starts with it)
    if(/^\+?[0-9 ()-]{8,}$/.test(c)) return 'https://wa.me/'+digits+'?text='+encodeURIComponent(text);
    var h=c.replace(/^@/,'').replace(/^https?:\/\/(www\.)?instagram\.com\//,'').split(/[/?]/)[0];
    return h? 'https://ig.me/m/'+h : '';
  }
  function fill(tpl,o){
    var pm=(P&&P.payments)||{}, m=((C.payments&&C.payments.methods)||[]).filter(function(x){return x.id===o.method})[0];
    return tpl.replace(/\{(\w+)\}/g,function(_,k){ return ({name:o.name,code:o.code,package:o.packageName||o.package,price:o.price||o.total,method:m?m.name:'—',details:o.method?(pm[o.method]||''):''})[k]||''; });
  }
  /* ---------- the payment path of one order: four clear steps, one button at a time ---------- */
  function pnum(v){ var n=parseFloat(String(v==null?'':v).replace(/,/g,'').replace(/[^0-9.]/g,'')); return isFinite(n)?n:0; }
  // the currency written beside the price; a price in words («عند التواصل») has none, so the site's own currency stands
  function pcur(o){ var m=String(o.price||o.total||'').match(/[^\d\s.,]+/); return m&&!/[؀-ۿ]/.test(m[0])?m[0]:(C.packages&&C.packages.currency)||'$'; }
  function pfmt(n,c){ var v=(Math.round(n*100)/100).toFixed(n%1?2:0); return c==='$'||c==='€'?c+v:v+' '+c; }
  function payState(o){ var Pm=C.payments||{}, plan=o.plan||Pm.defaultPlan||'full', pct=+(o.depositPct||Pm.depositPct||50), total=pnum(o.price), dep=o.deposit&&o.deposit.paid;
    var stage= plan==='split'? (dep?'final':'deposit') : 'full', amt= stage==='deposit'? Math.round(total*pct)/100 : stage==='final'? Math.max(0,total-pnum(o.deposit&&o.deposit.amount)) : total;
    var asked=o.payInfo&&(o.payInfo.stage||'full')===stage, receipt=asked&&(o.messages||[]).some(function(m){return m.kind==='receipt'&&m.at>o.payInfo.at});
    var done= o.paid || (stage==='full'&&o.paid);
    return {plan:plan,pct:pct,total:total,stage:stage,amt:amt,asked:asked,receipt:receipt,done:done}; }
  var STG={full:'المبلغ كامل',deposit:'العربون',final:'الباقي'};
  function payFlow(o,k,methods){
    var S=payState(o), c=pcur(o), pm=(P&&P.payments)||{}, m=methods.filter(function(x){return x.id===o.method})[0], has=!!(o.method&&pm[o.method]);
    var step=function(n,ok,title,body){ return '<li class="pstep'+(ok?' ok':'')+'"><i>'+(ok?'✓':n)+'</i><div><b>'+title+'</b>'+body+'</div></li>'; };
    var methodSel='<select data-of="method" data-pmethod="'+k+'"><option value="">اختر…</option>'+methods.map(function(x){return '<option value="'+esc(x.id)+'"'+(x.id===o.method?' selected':'')+'>'+esc(x.name)+'</option>'}).join('')+'</select>';
    var acct= !o.method? '' : has? '<div class="pnote ok">✓ حساب الاستلام جاهز: <span dir="auto">'+esc(String(pm[o.method]).split('\n')[0].slice(0,60))+'</span></div>'
      : '<div class="pnote warn">لم تكتب بعد الحساب الذي يدفع إليه العميل عبر '+esc(m?m.name:o.method)+'. اكتبه هنا مرة واحدة ويُحفظ لجميع الطلبات:<textarea data-pacct="'+esc(o.method)+'" dir="auto" placeholder="مثال: إيميل PayPal أو Binance ID أو اسم المستلم والمدينة"></textarea></div>';
    var ask='', got='';
    if(S.done) got='<div class="pnote ok">✓ مدفوع بالكامل'+(o.invoice?' · فاتورة <b dir="ltr">'+esc(o.invoice.no)+'</b> <button class="btn sm" type="button" data-oinv="'+k+'" data-kind="final">أعد إرسالها</button>':'')+'</div>';
    else {
      ask='<button class="btn sm primary" type="button" data-pask="'+k+'"'+(o.email?'':' disabled')+'>'+(S.asked?'أعد إرسال طلب الدفع':'اطلب الدفع من العميل')+' · <span dir="ltr">'+esc(pfmt(S.amt,c))+'</span>'+(S.stage!=='full'?' ('+STG[S.stage]+')':'')+'</button>'+
        (S.asked?'<div class="pnote">'+(S.receipt?'📎 رفع العميل إيصال الدفع. تأكّد من وصول المبلغ، ثم اضغط «وصل الدفع»':'⏳ وصل العميلَ طلبُ دفع '+esc(o.payInfo.amount)+' · '+esc(new Date(o.payInfo.at).toLocaleString('ar',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}))+(o.payInfo.reminded?' · ⏰ وصله تذكير':'')+'</div>'):'');
      got='<button class="btn sm'+(S.asked?' primary':'')+'" type="button" data-pgot="'+k+'">✓ وصل '+STG[S.stage]+' · <span dir="ltr">'+esc(pfmt(S.amt,c))+'</span></button><div class="pnote">تُنشأ فاتورة برقم تسلسلي وتُرسل إلى العميل بالبريد الإلكتروني تلقائياً.</div>';
    }
    var depLine= o.deposit&&o.deposit.paid? '<div class="pnote ok">✓ العربون مدفوع <span dir="ltr">'+esc(pfmt(pnum(o.deposit.amount),c))+'</span>'+(o.deposit.invoice?' · فاتورة <b dir="ltr">'+esc(o.deposit.invoice.no)+'</b> <button class="btn sm" type="button" data-oinv="'+k+'" data-kind="deposit">أعد إرسالها</button>':'')+'</div>':'';
    return '<div class="pflow"><div class="ph"><b>مسار الدفع</b><span class="small muted">'+(S.done?'مكتمل':S.stage==='final'?'باقي الدفعة النهائية':'خطوة بخطوة')+'</span></div><ol>'+
      step(1,S.total>0,'السعر النهائي','<input data-of="price" dir="ltr" value="'+esc(o.price)+'" placeholder="'+esc(o.total)+'">')+
      step(2,true,'خطة الدفع','<div class="prow"><select data-of="plan" data-pplan="'+k+'"><option value="full"'+(S.plan==='full'?' selected':'')+'>المبلغ كاملاً دفعة واحدة</option><option value="split"'+(S.plan==='split'?' selected':'')+'>عربون والباقي قبل التسليم</option></select>'+
        (S.plan==='split'?'<label class="pct">العربون <input data-of="depositPct" type="number" min="10" max="90" value="'+esc(S.pct)+'">%</label>':'')+'</div>')+
      step(3,has,'طريقة الدفع وحساب الاستلام',methodSel+acct)+
      step(4,S.done,'الدفع',depLine+ask+got)+
    '</ol></div>';
  }
  function orderReq(o,extra,btn,okMsg){
    var box=btn.closest('.order'), d=readOrderForm(box); Object.assign(d,extra||{}); d.key=o.key;
    if(!LIVE||o.demo){ toast('يعمل على الموقع المنشور',true); return Promise.resolve(); }
    btn.disabled=true;
    return fetch(API+'/orders',{method:'PATCH',headers:headers({'content-type':'application/json'}),body:JSON.stringify(d)}).then(function(r){ return r.json().then(function(j){ if(!r.ok) throw new Error(j.error||'fail'); return j; }); })
      .then(function(j){ Object.assign(o,j.order); renderOrders(); var d2=document.querySelector('[data-okey="'+o.key+'"]'); if(d2) d2.open=true; toast(okMsg); })
      .catch(function(e){ btn.disabled=false; toast(({'set price and method first':'اكتب السعر واختر طريقة الدفع أولاً','set price first':'اكتب السعر النهائي بالخطوة 1 قبل تسجيل الدفع','no private details for this method':'اكتب حساب الاستلام بالخطوة 3'})[e.message]||'تعذّر ذلك، حاول مرة أخرى',true); });
  }
  document.addEventListener('click',function(e){
    var b=e.target.closest('[data-pask],[data-pgot]'); if(!b) return;
    var o=orderOf(b.dataset.pask||b.dataset.pgot), box=b.closest('.order'), d=readOrderForm(box);
    if(b.dataset.pask){
      if(!pnum(d.price)){ toast('اكتب السعر النهائي بالخطوة 1',true); box.querySelector('[data-of="price"]').focus(); return; }
      if(!d.method){ toast('اختر طريقة الدفع بالخطوة 3',true); box.querySelector('[data-pmethod]').focus(); return; }
      var ta=box.querySelector('[data-pacct]'), save=Promise.resolve();
      if(ta){ var v=ta.value.trim(); if(!v){ toast('اكتب حساب الاستلام بالخطوة 3',true); ta.focus(); return; }
        P=P||{}; P.payments=P.payments||{}; P.payments[ta.dataset.pacct]=v;
        save= LIVE? fetch(API+'/private',{method:'PUT',headers:headers({'content-type':'application/json'}),body:JSON.stringify(P)}).then(function(r){ if(!r.ok) throw 0; PSAVED=JSON.stringify(P); }) : Promise.resolve(savePrivDraft()); }
      save.then(function(){ return orderReq(o,{sendPayment:true},b,'وصل طلب الدفع لحساب العميل وإيميله'); }).catch(function(){ toast('لم يُحفظ حساب الاستلام، حاول مرة أخرى',true); });
    } else {
      var S=payState(Object.assign({},o,d)), extra= S.stage==='deposit'? {depositPaid:true} : {paid:true};
      orderReq(o,extra,b,'تمّ! أُنشئت الفاتورة وأُرسلت إلى العميل');
    }
  });
  document.addEventListener('change',function(e){ var el=e.target; if(!el.matches('[data-pmethod],[data-pplan]')) return;
    var o=orderOf(el.dataset.pmethod||el.dataset.pplan), box=el.closest('.order'), d=readOrderForm(box); Object.assign(o,{method:d.method,plan:d.plan,price:d.price,depositPct:d.depositPct});
    var fl=box.querySelector('.pflow'); if(fl){ var tmp=document.createElement('div'); tmp.innerHTML=payFlow(o,esc(o.key),((C.payments&&C.payments.methods)||[])); fl.replaceWith(tmp.firstChild); } });

  /* ---------- CRM: opportunities from outside the site, follow-ups, contact log, loss reasons, the funnel ---------- */
  var SRC={website:'الموقع',instagram:'إنستغرام',whatsapp:'واتساب',referral:'توصية',email:'إيميل',meeting:'لقاء',other:'مصدر آخر'};
  var LOST_DEF=['السعر','التوقيت','توقّف عن الرد','اختار جهة أخرى','غير مناسب لنا','غيره'];
  var OPEN_ST=['new','discussing','confirmed','awaiting-payment'], WON_ST=['paid','in-progress','review','delivered'], NEWOPP=false, OPPMODE='video', OPPLINKS=[], OPPFILES=[];
  function lostReasons(){ var l=P&&P.crm&&P.crm.lostReasons; return l&&l.length?l:LOST_DEF; }
  function todayISO(){ var d=new Date(); return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2); }
  function hiddenOpp(o){ return !!o.manual && !o.clientVisible && ['new','discussing','cancelled'].indexOf(o.status)>=0; }
  function srcOf(o){ return o.source||'website'; }
  function dueFollow(o){ return !!o.followUp && o.followUp<=todayISO() && o.status!=='cancelled' && o.status!=='delivered'; }
  function srcSel(attr,val){ return '<select '+attr+'>'+Object.keys(SRC).map(function(s){ return '<option value="'+s+'"'+(s===val?' selected':'')+'>'+SRC[s]+'</option>'; }).join('')+'</select>'; }
  function fdate(s){ return s? new Date(s+'T12:00:00').toLocaleDateString('ar-u-nu-latn',{day:'numeric',month:'short'}) : ''; }
  function topOf(arr){ var m={}; arr.forEach(function(x){ if(x) m[x]=(m[x]||0)+1; }); return Object.keys(m).sort(function(a,b){ return m[b]-m[a]; }).map(function(k){ return [k,m[k]]; }); }
  function funnel(){
    var open=ORDERS.filter(function(o){ return OPEN_ST.indexOf(o.status)>=0; }), val=open.reduce(function(a,o){ return a+pnum(o.price||o.total); },0);
    var since=Date.now()-30*864e5, recent=ORDERS.filter(function(o){ return Date.parse(o.createdAt)>=since; }), won=recent.filter(function(o){ return o.paid||WON_ST.indexOf(o.status)>=0; });
    var paidSum=ORDERS.filter(function(o){return o.paid}).reduce(function(a,o){ return a+(parseFloat(o.paidAmount||o.price)||0); },0);
    var srcs=topOf(ORDERS.map(srcOf)), lost=topOf(ORDERS.filter(function(o){ return o.status==='cancelled'; }).map(function(o){ return o.lostReason; }));
    var due=ORDERS.filter(dueFollow).length;
    return '<div class="kcs">'+kc(open.length,'فرص مفتوحة'+(val?' · <span dir="ltr">'+esc(pfmt(val,(C.packages&&C.packages.currency)||'$'))+'</span>':''),'new','orders')+
      kc(due,'بحاجة إلى متابعة اليوم','fix','k_wait')+
      kc(recent.length?Math.round(won.length*100/recent.length)+'%':'—','تحوّلت إلى مشاريع (آخر 30 يوماً'+(recent.length?' · '+won.length+' من '+recent.length:'')+')','info','reports',won.length)+
      kc('<span dir="ltr">'+paidSum+'</span>','مجموع المدفوع','ok','payments',paidSum>0)+'</div>'+
      (srcs.length||lost.length?'<p class="small muted crm-line">'+(srcs.length?'مصادر الفرص: '+srcs.slice(0,4).map(function(x){ return esc(SRC[x[0]]||x[0])+' <b>'+x[1]+'</b>'; }).join(' · '):'')+(lost.length?(srcs.length?'<span class="sep">|</span>':'')+'أكثر أسباب الخسارة: '+esc(lost[0][0])+' <b>'+lost[0][1]+'</b>':'')+'</p>':'');
  }
  // «فرصة جديدة» on EYEBLINK DIGITAL asks what the site's window asks: the package, its own needs (or the window's list), the languages
  // (more than one), a budget range (one, or none), the target date, the idea, and links and files. The files are the studio's own
  // on the request: they go up once it exists, internal (the client never sees them).
  function dPkgs(){ return ((C.packages&&C.packages.items)||[]).filter(function(x){ return x.service==='digital'; }); }
  function dNeeds(id){ var p=dPkgs().filter(function(x){ return x.id===id; })[0], G=(C.digital&&C.digital.order)||{}; return (p&&p.needs&&(p.needs.ar||[]).length?p.needs.ar:(G.features&&G.features.ar))||[]; }
  function dChips(name,list,on){ return list.map(function(v){ return '<label class="dgo"><input type="checkbox" name="'+name+'" value="'+esc(v)+'"'+((on||[]).indexOf(v)>=0?' checked':'')+'><span>'+esc(v)+'</span></label>'; }).join(''); }
  function oppRefs(){ return OPPLINKS.map(function(l,i){ return '<span class="dgc">'+LNK+'<bdi>'+esc(bareLink(l))+'</bdi><button type="button" data-opprm="l'+i+'" aria-label="إزالة">×</button></span>'; }).join('')+
    OPPFILES.map(function(f,i){ return '<span class="dgc"><bdi>'+esc(f.name)+'</bdi><b dir="ltr">'+fsize(f.size)+'</b><button type="button" data-opprm="f'+i+'" aria-label="إزالة">×</button></span>'; }).join(''); }
  function drawRefs(f){ var c=f&&f.querySelector('.dgrefs'); if(!c) return; c.innerHTML=oppRefs(); c.hidden=!(OPPLINKS.length||OPPFILES.length); }
  // what is typed in the link box becomes links (a bare domain gets https://); what is not a link stays in the box
  function oppLink(inp){ var left=[]; String(inp.value||'').split(/[\s,،]+/).forEach(function(t){ t=t.trim(); if(!t) return; if(t.length<4||!/[.@]/.test(t)||OPPLINKS.length>=5){ left.push(t); return; }
      t=/^https?:\/\//i.test(t)?t:/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(t)?'https://'+t:t; if(OPPLINKS.indexOf(t)<0) OPPLINKS.push(t); }); inp.value=left.join(' '); drawRefs(inp.form); }
  // the switch shows the other questions without drawing the form again (what is typed stays)
  function oppMode(f,m){ if(!f) return; OPPMODE=m; var dg=m==='digital'; f.classList.toggle('dg',dg);
    [].forEach.call(f.querySelectorAll('[data-vonly]'),function(x){ x.hidden=dg; }); [].forEach.call(f.querySelectorAll('[data-donly]'),function(x){ x.hidden=!dg; });
    [].forEach.call(f.querySelectorAll('[data-oppmode]'),function(x){ x.setAttribute('aria-pressed',String(x.dataset.oppmode===m)); });
    f.querySelector('[data-dlab]').textContent=dg?'الفكرة والتفاصيل':'التفاصيل'; f.querySelector('[type=submit]').textContent=dg?'إضافة الطلب':'إضافة الفرصة'; }
  function oppForm(){ var dg=OPPMODE==='digital', G=(C.digital&&C.digital.order)||{}, pk=dPkgs();
    return '<form class="opp'+(dg?' dg':'')+'" id="oppForm"><div class="ph"><b>فرصة جديدة</b><span class="small muted">تواصل معك أحد من خارج الموقع؟ سجّله هنا، ويمرّ بالمراحل ومسار الدفع نفسها</span></div>'+
      '<div class="mseg" role="group" aria-label="نوع الطلب"><button type="button" data-oppmode="video" aria-pressed="'+!dg+'">الإنتاج المرئي</button><button type="button" class="lat" data-oppmode="digital" aria-pressed="'+dg+'">EYEBLINK DIGITAL</button></div>'+
      '<div class="row"><div class="field"><label>الاسم *</label><input name="name" dir="auto" required></div><div class="field"><label>التواصل (رقم أو حساب)</label><input name="contact" dir="ltr"></div></div>'+
      '<div class="row"><div class="field"><label>البريد الإلكتروني (اختياري)</label><input name="email" type="email" dir="ltr"></div><div class="field"><label>المصدر</label>'+srcSel('name="source"','instagram')+'</div></div>'+
      '<div class="row" data-vonly'+(dg?' hidden':'')+'><div class="field"><label>المطلوب باختصار</label><input name="title" dir="auto" placeholder="مثال: فيديو إطلاق مطعم"></div><div class="field"><label>القيمة التقديرية</label><input name="value" dir="ltr" placeholder="300 $"></div></div>'+
      '<div class="dgq" data-donly'+(dg?'':' hidden')+'>'+
        '<div class="row"><div class="field"><label>الباقة</label><select name="package" data-dpkg>'+(pk.length?pk.map(function(p){ return '<option value="'+esc(p.id)+'">'+esc((p.name&&p.name.ar)||p.id)+'</option>'; }).join(''):'<option value="">مشروع رقمي</option>')+'</select></div>'+
          '<div class="field"><label>الموعد المستهدف</label><input name="deadline" type="date"></div></div>'+
        '<div class="field"><label>ماذا يحتاج المشروع؟</label><div class="chips" data-dneeds>'+dChips('dneed',dNeeds(pk[0]&&pk[0].id))+'</div></div>'+
        '<div class="row"><div class="field"><label>اللغات (يمكن اختيار أكثر من لغة)</label><div class="chips">'+dChips('dlang',(G.langOpts&&G.langOpts.ar)||[])+'</div></div>'+
          '<div class="field"><label>الميزانية التقريبية</label><div class="chips">'+dChips('dbud',(G.budgets&&G.budgets.ar)||[])+'</div></div></div>'+
      '</div>'+
      '<div class="field"><label data-dlab>'+(dg?'الفكرة والتفاصيل':'التفاصيل')+'</label><textarea name="details" dir="auto"></textarea></div>'+
      '<div class="field" data-donly'+(dg?'':' hidden')+'><label>رفع ملفات أو هوية أو مراجع</label><div class="mrow"><input data-dlink dir="ltr" placeholder="الصق رابطاً ثم Enter"><label class="btn sm" data-pick tabindex="0" role="button">📎 أرفق ملفات<input type="file" multiple hidden accept="'+DFACCEPT+'" data-oppfile></label></div>'+
        '<div class="chips dgrefs"'+(OPPLINKS.length||OPPFILES.length?'':' hidden')+'>'+oppRefs()+'</div><span class="hint">الملفات للاستوديو فقط، ولا تظهر للعميل · حتى 8 ملفات، و20MB للملف</span></div>'+
      '<div class="row"><div class="field"><label>الخطوة التالية</label><input name="nextStep" dir="auto" placeholder="مثال: إرسال عرض السعر"></div><div class="field"><label>موعد المتابعة</label><input name="followUp" type="date" value="'+todayISO()+'"></div></div>'+
      '<div class="actions"><button class="btn primary sm" type="submit">'+(dg?'إضافة الطلب':'إضافة الفرصة')+'</button><button class="btn sm" type="button" data-oppx>إلغاء</button></div></form>';
  }
  function crmFields(o,k){
    var cancelled=o.status==='cancelled', canConv=o.email && WON_ST.concat(['confirmed','awaiting-payment']).indexOf(o.status)>=0;
    return '<div class="crm">'+(hiddenOpp(o)?'<p class="small hid">🔒 مخفية عن العميل: لا تظهر في حسابه ولا يصله أي بريد حتى تصبح «مؤكَّد»</p>':'')+
      '<div class="row"><div class="field"><label>المصدر</label>'+srcSel('data-of="source"',srcOf(o))+'</div><div class="field"><label>موعد المتابعة</label><input type="date" data-of="followUp" value="'+esc(o.followUp||'')+'"></div></div>'+
      '<div class="field"><label>الخطوة التالية</label><input data-of="nextStep" dir="auto" value="'+esc(o.nextStep||'')+'" placeholder="ما الذي يجب أن يحدث بعد ذلك؟"></div>'+
      '<div class="field lostf"'+(cancelled?'':' hidden')+'><label>لماذا لم يكتمل؟</label><select data-of="lostReason"><option value="">اختر السبب…</option>'+lostReasons().map(function(r){ return '<option'+(r===o.lostReason?' selected':'')+'>'+esc(r)+'</option>'; }).join('')+(o.lostReason&&lostReasons().indexOf(o.lostReason)<0?'<option selected>'+esc(o.lostReason)+'</option>':'')+'</select></div>'+
      (o.email?'':'<div class="field"><label>بريد العميل الإلكتروني (لحسابه ومسار الدفع)</label><input data-of="email" type="email" dir="ltr" placeholder="name@example.com"></div>')+
      '<div class="touch"><div class="small muted">سجل التواصل</div><div class="trow">'+srcSel('data-tch','whatsapp')+'<input data-tnote dir="auto" placeholder="ماذا حدث؟ مثال: أرسلتُ له الأسعار، وسيردّ غداً"><button class="btn sm" type="button" data-otouch="'+k+'">سجّل</button></div>'+
        ((o.touches||[]).length?'<ul class="tlist">'+o.touches.slice(0,6).map(function(t){ return '<li><b>'+esc(SRC[t.channel]||t.channel)+'</b> '+esc(t.note)+'<span class="small muted"> · '+esc(new Date(t.at).toLocaleDateString('ar-u-nu-latn',{day:'numeric',month:'short'}))+'</span></li>'; }).join('')+'</ul>':'')+'</div>'+
      (canConv?'<button class="btn sm conv" type="button" data-oconv="'+k+'">حوّله لعميل متعاقد ←</button>':'')+
    '</div>';
  }
  function api(path,method,body){ return fetch(API+path,{method:method,headers:headers({'content-type':'application/json'}),body:JSON.stringify(body)}).then(function(r){ return r.json().then(function(j){ j.status=r.status; return j; },function(){ return {status:r.status}; }); }); }
  // a won order becomes a contracted client: the client record, the account (or the existing one upgraded), then the profile with the login details
  function convertClient(o,b){
    if(!LIVE||o.demo){ toast('يعمل على الموقع المنشور',true); return; }
    var em=o.email, phone=/^\+?[0-9 ()-]{8,}$/.test(o.contact||'')?o.contact.trim():''; b.disabled=true;
    fetch(API+'/work?admin=1&profile='+encodeURIComponent(em),{headers:headers({}),cache:'no-store'}).then(function(r){ return r.json(); }).catch(function(){ return {}; })
      .then(function(p){ return p&&p.ok&&p.client? null : api('/work','POST',{action:'clientSave',email:em,name:o.name,phone:phone}); })
      .then(function(){ return api('/access','POST',{action:'createAccount',email:em,name:o.name,lang:o.lang==='en'?'en':'ar'}); })
      .then(function(r){
        if(r.ok){ PKG={email:em,name:o.name,password:r.password,link:r.link,lang:r.lang,phone:phone,sent:r.sent}; return 'جاهز: هذه بيانات دخول العميل، أرسلها إليه'; }
        if(r.error==='exists') return api('/access','POST',{action:'setRole',email:em,role:'client'}).then(function(){ return 'لديه حساب مسبقاً، ففُعّلت له مساحة العمل'; });
        throw new Error(r.error||'fail'); })
      .then(function(msg){ return api('/orders','PATCH',{key:o.key,link:true}).then(function(){ return msg; },function(){ return msg; }); })
      .then(function(msg){ toast(msg); TAB='clients'; CL=null; render(); loadUsers(); loadClients(); loadProfile(em,'overview'); scrollTo(0,0); })
      .catch(function(){ b.disabled=false; toast('تعذّر التحويل، حاول مرة أخرى',true); });
  }
  document.addEventListener('change',function(e){ var el=e.target; if(TAB!=='orders') return;
    if(el.matches('.order [data-of="status"]')){ var lf=el.closest('.order').querySelector('.lostf'); if(lf) lf.hidden=el.value!=='cancelled'; }
    // «فرصة جديدة» on Digital: another package asks its own needs (what was chosen and is still there stays); one budget at most; the files
    if(el.matches('#oppForm [data-dpkg]')){ var nb=el.form.querySelector('[data-dneeds]'), was=[].map.call(nb.querySelectorAll('input:checked'),function(i){ return i.value; }); nb.innerHTML=dChips('dneed',dNeeds(el.value),was); }
    if(el.matches('#oppForm input[name=dbud]')&&el.checked) [].forEach.call(el.form.querySelectorAll('input[name=dbud]'),function(x){ if(x!==el) x.checked=false; });
    if(el.matches('#oppForm [data-oppfile]')){ var bad='';
      [].forEach.call(el.files,function(fl){ if(OPPFILES.length>=8){ bad='حتى 8 ملفات'; return; } if(!DFTYPES.test(String(fl.type||'').toLowerCase())){ bad='يُرفع هنا: صور، PDF، فيديو قصير، صوت، أو ملف مضغوط'; return; } if(fl.size>20*1048576){ bad='الحد 20MB للملف، وشارك الأكبر برابط'; return; } OPPFILES.push(fl); });
      el.value=''; drawRefs(el.form); if(bad) toast(bad,true); } });
  document.addEventListener('submit',function(e){ var f=e.target; if(f.id!=='oppForm') return; e.preventDefault();
    var dg=OPPMODE==='digital', li=f.querySelector('[data-dlink]'); if(dg&&li&&li.value.trim()) oppLink(li);
    // the questions of the other side are hidden, and not sent; the chips are read on their own
    var d={action:'manual'}; [].forEach.call(f.elements,function(el){ if(el.name&&el.type!=='checkbox'&&!el.closest('[hidden]')) d[el.name]=el.value.trim(); });
    if(!d.name){ toast('اكتب الاسم',true); f.elements.name.focus(); return; }
    if(d.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)){ toast('البريد الإلكتروني غير صحيح',true); f.elements.email.focus(); return; }
    var files=[];
    if(dg){ var ck=function(n){ return [].map.call(f.querySelectorAll('input[name='+n+']:checked'),function(i){ return i.value; }); }, op=f.elements.package&&f.elements.package.selectedOptions[0];
      d.packageName=op?op.textContent:'مشروع رقمي'; d.digital={needs:ck('dneed'),langs:ck('dlang'),budget:ck('dbud')[0]||'',links:OPPLINKS.slice()}; files=OPPFILES.slice(); }
    var add=function(o){ ORDERS.unshift(o); NEWOPP=false; OPPLINKS=[]; OPPFILES=[]; OFILTER='all'; OOPEN=o.key; OPICK=true; renderOrders(); var dd=document.querySelector('[data-okey="'+o.key+'"]'); if(dd){ dd.open=true; dd.scrollIntoView({block:'center'}); } toast((dg?'أُضيف الطلب ':'أُضيفت الفرصة ')+o.code); };
    if(!LIVE){ var now=new Date().toISOString(); add({key:'order:demo-'+Date.now(),code:'EB-DEMO'+(ORDERS.length+1),status:'new',createdAt:now,name:d.name,contact:d.contact,email:d.email,details:d.details||'—',package:d.package||'',packageName:d.packageName||d.title||'فرصة',total:d.value,deadline:d.deadline||'',digital:d.digital,source:d.source,manual:true,nextStep:d.nextStep,followUp:d.followUp,touches:[],messages:[],history:[{at:now,status:'new'}],demo:true}); if(files.length) toast('رفع الملفات يعمل على الموقع المنشور.',true); return; }
    var b=f.querySelector('[type=submit]'); b.disabled=true;
    api('/orders','POST',d).then(function(j){ if(!j.ok) throw new Error(j.error); add(j.order);
        if(files.length){ toast('جارٍ رفع الملفات…'); studioUpload(j.order,files).then(function(n){ if(n){ renderOrders(); toast(n>1?'أُرفقت '+n+' ملفات بالطلب':'أُرفق الملف بالطلب'); } }); } })
      .catch(function(err){ b.disabled=false; toast(err.message==='email'?'البريد الإلكتروني غير صحيح':'لم تُحفظ، حاول مرة أخرى',true); }); });
  // a link becomes a chip with Enter (not a submit) or when the box is left
  document.addEventListener('keydown',function(e){ var el=e.target; if(e.key!=='Enter'||e.isComposing||!el.matches||!el.matches('#oppForm [data-dlink]')) return; e.preventDefault(); oppLink(el); });
  document.addEventListener('focusout',function(e){ var el=e.target; if(el.matches&&el.matches('#oppForm [data-dlink]')&&el.value.trim()) oppLink(el); });
  document.addEventListener('click',function(e){ var b=e.target.closest('[data-oppnew],[data-oppx],[data-otouch],[data-oconv],[data-lostsave],[data-oppmode],[data-opprm]'); if(!b) return;
    if(b.dataset.oppmode){ oppMode(b.closest('form'),b.dataset.oppmode); return; }
    if(b.dataset.opprm){ (b.dataset.opprm[0]==='l'?OPPLINKS:OPPFILES).splice(+b.dataset.opprm.slice(1),1); drawRefs(b.closest('form')); return; }
    if(b.hasAttribute('data-oppnew')){ NEWOPP=!NEWOPP; OPPLINKS=[]; OPPFILES=[]; renderOrders(); var f=$('#oppForm'); if(f) f.elements.name.focus(); return; }
    if(b.hasAttribute('data-oppx')){ NEWOPP=false; OPPLINKS=[]; OPPFILES=[]; renderOrders(); return; }
    if(b.dataset.oconv){ convertClient(orderOf(b.dataset.oconv),b); return; }
    if(b.hasAttribute('data-lostsave')){ var l=$('#lostList').value.split('\n').map(function(s){ return s.trim(); }).filter(Boolean).slice(0,20);
      P=P||{}; P.crm=Object.assign({},P.crm,{lostReasons:l});
      if(!LIVE){ savePrivDraft(); renderOrders(); toast('حُفظت الأسباب'); return; }
      b.disabled=true; fetch(API+'/private',{method:'PUT',headers:headers({'content-type':'application/json'}),body:JSON.stringify(P)}).then(function(r){ if(!r.ok) throw 0; PSAVED=JSON.stringify(P); renderOrders(); toast('حُفظت الأسباب'); }).catch(function(){ b.disabled=false; toast('لم تُحفظ',true); }); return; }
    var o=orderOf(b.dataset.otouch), box=b.closest('.touch'), note=box.querySelector('[data-tnote]').value.trim(), ch=box.querySelector('[data-tch]').value;
    if(!note){ toast('اكتب ما حدث',true); box.querySelector('[data-tnote]').focus(); return; }
    var addT=function(t){ o.touches=t||[{at:new Date().toISOString(),channel:ch,note:note}].concat(o.touches||[]); renderOrders(); var dd=document.querySelector('[data-okey="'+o.key+'"]'); if(dd) dd.open=true; toast('سُجّل التواصل'); };
    if(!LIVE||o.demo){ addT(); return; }
    b.disabled=true; api('/orders','PATCH',{key:o.key,touch:{channel:ch,note:note}}).then(function(j){ if(!j.ok) throw 0; addT(j.order.touches); }).catch(function(){ b.disabled=false; toast('لم يُسجَّل',true); });
  });

  /* ---------- documents: a quote and an agreement per order, each a private link the client opens, saves as PDF and accepts / signs ---------- */
  var DTYPE={quote:'عرض سعر',agreement:'اتفاقية'}, DOCS={}, DED=null;
  var DDEF={
    ar:{includes:['مساحة عمل خاصة على الموقع لمتابعة المشروع ومراجعة النسخ واعتمادها','الموسيقى والمؤثرات الصوتية المرخّصة لاستخدامها ضمن المشروع','نسخ بالمقاسات المتفق عليها لكل منصة','الملف النهائي بجودة عالية (MP4)'],
        excludes:['التصوير الميداني ومعداته، ما لم يُذكر في البنود','الملفات المفتوحة للمشروع (Premiere Pro / After Effects)','تكاليف الإعلانات الممولة','تراخيص لقطات أو موسيقى يطلبها العميل من خارج مكتباتنا']},
    en:{includes:['A private workspace on our site to follow the project and review and approve each version','Licensed music and sound effects for use within this project','Versions in the agreed sizes for each platform','Final high-quality file (MP4)'],
        excludes:['On-location filming and equipment, unless listed above','Open project files (Premiere Pro / After Effects)','Paid advertising costs','Licences for footage or music the client requests from outside our libraries']}};
  // shortcut: fixed pegs (KWD is a basket, ~0.307) and a hand-set SYP rate; no live rates service, update the SYP rate when it moves
  var FXC=[['$','دولار أمريكي',1],['AED','درهم إماراتي',3.6725],['SAR','ريال سعودي',3.75],['QAR','ريال قطري',3.64],['KWD','دينار كويتي',0.307],['BHD','دينار بحريني',0.376],['OMR','ريال عُماني',0.3845],['SYP','ليرة سورية',13000]];
  // the pound follows the daily market price (sp-today, via /api/fx) unless the studio typed a rate after that update
  var FXLIVE=null;
  function loadFx(){ if(!LIVE) return; fetch(API+'/fx',{headers:headers({}),cache:'no-store'}).then(function(r){ return r.json(); }).then(function(j){ FXLIVE=j; if(TAB==='today') renderTabs(); }).catch(function(){ FXLIVE={ok:false}; }); }
  function fxRate(c){ var o=(P&&P.fx)||{}, at=(P&&P.fxAt)||{}; if(c==='SYP'&&FXLIVE&&+FXLIVE.SYP&&(!at.SYP||Date.parse(FXLIVE.at)>Date.parse(at.SYP))) return +FXLIVE.SYP; if(+o[c]) return +o[c]; var x=FXC.filter(function(k){ return k[0]===c; })[0]; return x?x[2]:1; }
  function fxConv(v,from,to){ var n=pnum(v)/fxRate(from)*fxRate(to); return to==='SYP'?Math.round(n):Math.round(n*100)/100; }
  function curSel(attr,val){ var known=FXC.some(function(k){ return k[0]===val; }); return '<select '+attr+'>'+FXC.map(function(k){ return '<option value="'+k[0]+'"'+(k[0]===val?' selected':'')+'>'+k[1]+' · '+k[0]+'</option>'; }).join('')+(val&&!known?'<option selected value="'+esc(val)+'">'+esc(val)+'</option>':'')+'</select>'; }
  function fxBox(c){ return c&&c!=='$'&&FXC.some(function(k){ return k[0]===c; })?'<span class="fx small muted">1$ = <input data-dfx="'+c+'" dir="ltr" value="'+fxRate(c)+'"> '+c+(c==='SYP'&&FXLIVE&&FXLIVE.at?' · <span title="سعر المبيع بدمشق">تلقائي من «الليرة اليوم» · '+esc(new Date(FXLIVE.at).toLocaleDateString('ar-u-nu-latn',{day:'numeric',month:'short'}))+'</span>':'')+'</span>':''; }
  function saveFx(c,v){ P=P||{}; P.fx=Object.assign({},P.fx); P.fx[c]=+v; P.fxAt=Object.assign({},P.fxAt); P.fxAt[c]=new Date().toISOString(); if(!LIVE){ savePrivDraft(); return; } fetch(API+'/private',{method:'PUT',headers:headers({'content-type':'application/json'}),body:JSON.stringify(P)}).then(function(r){ if(!r.ok) throw 0; PSAVED=JSON.stringify(P); toast('حُفظ سعر الصرف'); }).catch(function(){ toast('لم يُحفظ سعر الصرف',true); }); }
  document.addEventListener('change',function(e){ var el=e.target;
    if(el.dataset.dfx){ if(+el.value>0) saveFx(el.dataset.dfx,el.value); return; }
    // documents: switching currency converts every price and the discount from the old currency to the new one
    if(el.hasAttribute('data-dcur')&&DED){ var b=DED.b, from=b.cur||'$', to=el.value; b.items.forEach(function(x){ x.unit=fxConv(x.unit,from,to); }); if(pnum(b.discount)) b.discount=fxConv(b.discount,from,to); b.cur=to; drawDoc(); return; }
    // team task: the fee follows the currency
    if(el.hasAttribute('data-tcur')){ var fee=el.form&&el.form.elements.fee, from2=el.dataset.prev||'$'; if(fee&&pnum(fee.value)) fee.value=fxConv(fee.value,from2,el.value); el.dataset.prev=el.value; } });
  function dset(){ var d=(P&&P.docs)||{}, s=(C.settings||{});
    return {studioName:d.studioName||'Eyeblink Studio', studioPlace:d.studioPlace||'', studioContact:d.studioContact||[s.whatsapp,s.email].filter(Boolean).join('\n'),
      payMethods:d.payMethods||'Binance Pay (USDT) · Western Union', payIds:d.payIds||['binance','westernunion'], payOther:d.payOther||'', days:d.days||10, revisions:d.revisions!=null?d.revisions:2, valid:d.valid||14, plan:d.plan||'split', pct:d.pct||50,
      approvalDays:d.approvalDays||7, silenceDays:d.silenceDays||14, archiveDays:d.archiveDays||60, jurisdiction:d.jurisdiction||'', lists:d.lists||{}}; }
  function dlists(lang){ var L=dset().lists[lang]||{}; return {includes:L.includes||DDEF[lang].includes, excludes:L.excludes||DDEF[lang].excludes}; }
  function revAr(n){ return n==0?'لا يشمل جولات تعديل':'يشمل '+(n==1?'جولة واحدة':n==2?'جولتان':n+' جولات')+' من التعديلات'; }
  // the agreement's terms, written from the deal's numbers; the studio can still rewrite any of them for one client
  function clausesFor(lang,v){
    var en=lang==='en', total=v.total, pay;
    if(!en){
      pay= v.plan==='full' ? 'قيمة المشروع الإجمالية '+total+'، يدفعها الطرف الثاني كاملة قبل بدء التنفيذ. ويبدأ العمل بعد وصول المبلغ، وتصدر فاتورة بالدفعة'
        : 'قيمة المشروع الإجمالية '+total+'. يدفع الطرف الثاني '+v.pct+'% منها عربوناً قبل بدء التنفيذ، ويدفع الباقي قبل استلام النسخ النهائية. ويبدأ العمل بعد وصول العربون، وتصدر فاتورة بكل دفعة';
      return [
        {h:'موضوع الاتفاقية', p:'يتفق الطرف الأول ('+v.studio+') مع الطرف الثاني ('+v.client+') على تنفيذ مشروع «'+v.title+'» وفق نطاق العمل والمخرجات المبيّنة أعلاه، ووفق البريف المعتمد من الطرفين'},
        {h:'القيمة وطريقة الدفع', p:pay+(v.payMethods?'. طرق الدفع المعتمدة: '+v.payMethods+'، وأي رسوم تحويل يتحملها الطرف الثاني':'')},
        {h:'مدة التنفيذ', p:'مدة التنفيذ المتوقعة '+(v.days?v.days+' يوم عمل':'يُتفق عليها عند البدء')+'، تبدأ من تاريخ استلام العربون والمواد اللازمة كاملة. ولا تُحتسب ضمنها أي فترة تأخير سببها تأخر الطرف الثاني في إرسال المواد أو المحتوى، أو في الرد والملاحظات، أو طلب تعديلات خارج نطاق العمل'},
        {h:'المواد والمحتوى', p:'يلتزم الطرف الثاني بتزويد الطرف الأول بكل ما يلزم للتنفيذ قبل البدء، مثل اللقطات والصور والشعارات والنصوص والهوية البصرية والموافقات اللازمة. ويقرّ بأنه يملك حق استخدام كل ما يرسله، ويتحمل وحده أي مطالبة تتعلق به'},
        {h:'مساحة العمل', p:'يحصل الطرف الثاني طوال مدة المشروع على حساب في مساحة عمل Eyeblink على الموقع، يتابع منه مراحل التنفيذ، ويستلم النسخ ويراجعها ويعتمدها، ويرسل ملاحظاته وملفاته، ويجد فواتيره. وتُعدّ الموافقات والملاحظات المرسلة عبرها موافقات كتابية بموجب هذه الاتفاقية'},
        {h:'التعديلات', p:'المشروع '+revAr(v.revisions)+'. جولة التعديل هي قائمة ملاحظات واحدة مجمّعة على نسخة واحدة. ولا يُعد تعديلاً تغيير الفكرة أو السكريبت بعد اعتماده، أو إضافة مطالب جديدة، أو إعادة تنفيذ عمل معتمد، وتُحتسب هذه أعمالاً إضافية'},
        {h:'الأعمال الإضافية', p:'أي طلب خارج نطاق العمل أو زيادة في حجمه يُسعَّر ويُتفق عليه كتابياً قبل تنفيذه، وقد يغيّر موعد التسليم'},
        {h:'اعتماد المخرجات', p:'تُعدّ النسخة معتمدة عند موافقة الطرف الثاني عليها كتابياً بأي وسيلة تواصل معتمدة بين الطرفين، أو إذا مضى '+v.silenceDays+' يوماً على تسليمها دون ملاحظات. وإذا تأخر الرد أكثر من '+v.approvalDays+' أيام، يُعدَّل موعد التسليم بقدر التأخير'},
        {h:'الموسيقى والعناصر المرخّصة', p:'تُستخدم الموسيقى والمؤثرات واللقطات والخطوط المرخّصة وفق شروط مزوّديها، ولاستخدامها ضمن هذا المشروع فقط. ولا تشمل القيمة شراء تراخيص إضافية أو عناصر مدفوعة يطلبها الطرف الثاني، وتُحتسب تكلفتها منفصلة'},
        {h:'الملفات المفتوحة', p: v.sourceFiles ? 'تشمل قيمة المشروع تسليم الملفات المفتوحة للمشروع بعد سداد كامل القيمة، دون العناصر المرخّصة التي لا تسمح شروطها بنقلها'
          : 'لا تشمل قيمة المشروع تسليم الملفات المفتوحة أو المصدرية (مثل ملفات Premiere Pro وAfter Effects)، وتُسلَّم المخرجات النهائية بالصيغ المتفق عليها فقط، ما لم يُتفق كتابياً على غير ذلك'},
        {h:'الملكية وحقوق الاستخدام', p:'تنتقل حقوق استخدام المخرجات النهائية إلى الطرف الثاني بعد سداد كامل قيمة المشروع، ولا يحق له نشرها أو استخدامها قبل ذلك. وتُرسل نسخ المراجعة بجودة مخفّضة أو بعلامة مائية'},
        {h:'حق عرض الأعمال', p: v.portfolio ? 'يحتفظ الطرف الأول بحقه في عرض المشروع أو مقاطع منه ضمن أعماله وملف أعماله ومنصاته بعد نشره من الطرف الثاني، ما لم يُتفق كتابياً على خلاف ذلك'
          : 'لا يعرض الطرف الأول المشروع ضمن أعماله أو على منصاته إلا بموافقة كتابية من الطرف الثاني'},
        {h:'إلغاء المشروع', p:'إذا ألغى الطرف الثاني المشروع بعد بدء التنفيذ فلا يُسترد العربون، ويلتزم بسداد قيمة ما أُنجز حتى تاريخ الإلغاء إن تجاوزت العربون'},
        {h:'التأخر في الدفع', p:'إذا تأخر الطرف الثاني عن سداد أي دفعة مستحقة، يحق للطرف الأول إيقاف العمل أو تأجيل التسليم حتى استلامها، دون أن يُعد ذلك إخلالاً بالتزاماته'},
        {h:'السرية', p:'يلتزم الطرفان بعدم مشاركة أي ملفات أو معلومات خاصة بالمشروع مع أي طرف ثالث دون موافقة الطرف الآخر'},
        {h:'حفظ الملفات', p:'يحتفظ الطرف الأول بنسخة من ملفات المشروع مدة '+v.archiveDays+' يوماً من تاريخ التسليم النهائي، ولا يلتزم بعدها بحفظها أو توفير نسخ منها'},
        {h:'أحكام عامة', p:'تُعدّ المراسلات والموافقات عبر البريد الإلكتروني وتطبيقات المراسلة المعتمدة بين الطرفين جزءاً مكمّلاً لهذه الاتفاقية. ولا يُعتدّ بأي تعديل عليها ما لم يكن موثّقاً وموافَقاً عليه من الطرفين، وعند التعارض مع أي اتفاق سابق تُعدّ هذه الاتفاقية المرجع المعتمد. ويسعى الطرفان لحل أي خلاف ودياً، وإن تعذّر ذلك '+(v.jurisdiction?'فالمرجع: '+v.jurisdiction:'فالاختصاص للمحاكم المختصة في بلد الطرف الأول')} ];
    }
    pay= v.plan==='full' ? 'The total project value is '+total+', paid in full by the Client before work begins. Work starts once payment is received, and an invoice is issued for it'
      : 'The total project value is '+total+'. The Client pays '+v.pct+'% as a deposit before work begins and the balance before receiving the final versions. Work starts once the deposit is received, and an invoice is issued for each payment';
    var rev= v.revisions==0?'includes no revision rounds':'includes '+(v.revisions==1?'one revision round':v.revisions==2?'two revision rounds':v.revisions+' revision rounds');
    return [
      {h:'Purpose', p:'The First Party ('+v.studio+') agrees with the Second Party ('+v.client+') to produce the project “'+v.title+'” according to the scope and deliverables set out above and the brief approved by both parties'},
      {h:'Value and payment', p:pay+(v.payMethods?'. Accepted payment methods: '+v.payMethods+'; any transfer fees are borne by the Client':'')},
      {h:'Timeline', p:'The expected timeline is '+(v.days?v.days+' working days':'agreed at kick-off')+', starting from receipt of the deposit and all required materials. It excludes any delay caused by the Client sending materials late, replying or giving feedback late, or requesting changes outside the scope'},
      {h:'Materials and content', p:'The Client provides everything needed before work begins — footage, images, logos, copy, brand assets and approvals — and confirms it holds the right to use everything it sends, bearing sole responsibility for any related claim'},
      {h:'Workspace', p:'For the length of the project the Client has an account in the Eyeblink workspace on our site to follow each stage, receive, review and approve versions, send feedback and files, and find its invoices. Approvals and feedback sent there count as written approvals under this agreement'},
      {h:'Revisions', p:'The project '+rev+'. A revision round is one consolidated list of feedback on one version. Changing the idea or script after approval, adding new requirements, or redoing approved work are not revisions and are charged as additional work'},
      {h:'Additional work', p:'Any request outside the scope, or an increase in its volume, is priced and agreed in writing before it is done, and may change the delivery date'},
      {h:'Approval of deliverables', p:'A version is approved once the Client confirms it in writing through any agreed channel, or if '+v.silenceDays+' days pass after delivery without feedback. If a reply takes longer than '+v.approvalDays+' days, the delivery date moves by the length of the delay'},
      {h:'Music and licensed elements', p:'Licensed music, sound effects, footage and fonts are used under their providers’ terms and for this project only. The value does not include buying extra licences or paid elements the Client requests; those are charged separately'},
      {h:'Project files', p: v.sourceFiles ? 'The value includes the open project files, handed over after full payment, excluding licensed elements whose terms do not allow transfer'
        : 'The value does not include open or source files (such as Premiere Pro and After Effects projects); final deliverables are provided in the agreed formats only, unless agreed otherwise in writing'},
      {h:'Ownership and usage rights', p:'Usage rights to the final deliverables pass to the Client once the project is paid in full; before that the Client may not publish or use them. Review versions are sent at reduced quality or watermarked'},
      {h:'Portfolio', p: v.portfolio ? 'The First Party may show the project, or parts of it, in its portfolio and on its platforms after the Client has published it, unless agreed otherwise in writing'
        : 'The First Party will not show the project in its portfolio or on its platforms without the Client’s written consent'},
      {h:'Cancellation', p:'If the Client cancels after work has begun, the deposit is non-refundable, and the Client pays for the work completed up to the cancellation date where it exceeds the deposit'},
      {h:'Late payment', p:'If any payment is late, the First Party may pause work or postpone delivery until it is received, without this being a breach of its obligations'},
      {h:'Confidentiality', p:'Neither party shares files or private information about the project with any third party without the other’s consent'},
      {h:'File retention', p:'The First Party keeps a copy of the project files for '+v.archiveDays+' days after final delivery, after which it is not obliged to keep them or provide copies'},
      {h:'General', p:'Emails and messages exchanged through the parties’ agreed channels form part of this agreement. No amendment is valid unless documented and accepted by both parties, and this agreement prevails over any earlier arrangement. The parties will try to settle any dispute amicably; failing that, it falls under '+(v.jurisdiction||'the competent courts in the First Party’s country')} ];
  }
  /* ---------- Eyeblink Digital agreements (7 Dec): one per kind — a website, a store, a platform, an app — picked from the request's package ---------- */
  // the kind of a digital agreement; any other package keeps the video agreement exactly as it was
  var DKIND={site:{ar:'موقع',en:'Website',arW:'تصميم وتطوير موقع إلكتروني',enW:'the design and development of a website'},
    store:{ar:'متجر',en:'Store',arW:'تصميم وتطوير متجر إلكتروني',enW:'the design and development of an online store'},
    platform:{ar:'منصة',en:'Platform',arW:'تصميم وتطوير منصة رقمية',enW:'the design and development of a digital platform'},
    app:{ar:'تطبيق',en:'App',arW:'تصميم وتطوير تطبيق هاتف لنظامي iOS وAndroid',enW:'the design and development of a mobile app for iOS and Android'}};
  function dkindOf(o){ var k=({'d-site':'site','d-store':'store','d-platform':'platform','d-app':'app'})[o&&o.package]; return k||(isDigital(o)?'site':''); }
  // the stages Laith starts from (he sets every percentage per client); a stage added in the editor takes the next name here
  var DSTAGES={ar:['عند توقيع الاتفاقية','عند اعتماد تصاميم واجهة المستخدم (UI)','قبل الإطلاق وتسليم الحسابات'],en:['on signing this agreement','on approval of the UI designs','before go-live and the handover of accounts']};
  var DSTAGEMORE={ar:['عند اكتمال التطوير البرمجي','عند بدء اختبار قبول المستخدم (UAT)','عند اعتماد معمارية النظام'],en:['on completion of development','at the start of user acceptance testing (UAT)','on approval of the system architecture']};
  var DDIG={schedule:[50,25,25],rounds:2,warranty:60,testDays:7};
  function dStages(lang,pcts){ return pcts.map(function(p,i){ return {h:DSTAGES[lang][i]||DSTAGEMORE[lang][i-3]||'',pct:p}; }); }
  var DLISTS={
    ar:{site:{includes:['تصميم واجهة متجاوبة للكمبيوتر والهاتف للصفحات المحددة','التطوير البرمجي ونظام إدارة المحتوى (CMS)','التهيئة التقنية لمحركات البحث (Technical SEO) وأدوات التحليلات','الاتصال المشفّر وحماية النماذج من الرسائل المزعجة','مساحة عمل خاصة لمتابعة كل مرحلة واعتمادها','الإطلاق وتسليم الحسابات وجلسة تدريب'],
          excludes:['رسوم النطاق والاستضافة والبريد (باسم العميل)','كتابة المحتوى والتصوير، ما لم تنص المسودة على ذلك','القوالب والإضافات والتراخيص المدفوعة','الإعلانات الممولة وإدارة الحملات','الصيانة والتطوير بعد فترة الضمان']},
      store:{includes:['تصميم واجهة المتجر وصفحات المنتجات للكمبيوتر والهاتف','السلة وإتمام الطلب وحسابات العملاء','الربط ببوابة الدفع وشركات الشحن المحددة','لوحة إدارة الطلبات والمنتجات والمخزون والتقارير','رسائل الطلب والفواتير للعملاء','الإطلاق وتسليم الحسابات وجلسة تدريب'],
          excludes:['رسوم بوابة الدفع وشركات الشحن وعقودها (باسم العميل)','رسوم النطاق والاستضافة','تصوير المنتجات وإدخال بياناتها، ما لم تنص المسودة على ذلك','صياغة سياسات المتجر القانونية','الصيانة والتطوير بعد فترة الضمان']},
      platform:{includes:['تصميم تجربة المستخدم (UX) وواجهاته (UI) لكل نوع من المستخدمين','الحسابات والصلاحيات ولوحات المتابعة','قاعدة البيانات والخدمات الخلفية (Back-end) وواجهات برمجة التطبيقات (API)','التكاملات المحددة في مسودة المشروع','لوحة إدارة كاملة','الإطلاق وتسليم الحسابات والوثيقة التقنية'],
          excludes:['رسوم الاستضافة والخدمات الخارجية (باسم العميل)','تكاملات غير مذكورة في المسودة','ترحيل البيانات، ما لم تنص المسودة على ذلك','التراخيص المدفوعة لأطراف أخرى','الصيانة والتطوير بعد فترة الضمان']},
      app:{includes:['تصميم واجهات التطبيق لنظامي iOS وAndroid','تطوير متعدد المنصات (Cross-Platform) من قاعدة برمجية واحدة','الخدمات الخلفية (Back-end) وواجهات برمجة التطبيقات (API) ولوحة الإدارة','الإشعارات الفورية (Push Notifications)','النسخ التجريبية (Beta) والنشر في App Store وGoogle Play','تسليم الحسابات والشفرة المصدرية وجلسة تدريب'],
          excludes:['رسوم حسابات المطوّرين لدى Apple وGoogle (باسم العميل)','رسوم الخدمات السحابية والإشعارات والاشتراكات','ضمان قبول المتجرين للتطبيق','دعم أجهزة أو إصدارات أقدم من المحددة','الصيانة والتطوير بعد فترة الضمان']}},
    en:{site:{includes:['Responsive interface design for desktop and mobile for the agreed pages','Development and a content management system (CMS)','Technical SEO and analytics','An encrypted connection and spam protection for forms','A private workspace to follow and approve every stage','Launch, handover of accounts and a training session'],
          excludes:['Domain, hosting and email fees (in the client’s name)','Copywriting and photography, unless the draft says so','Paid themes, plugins and licences','Paid advertising and campaign management','Maintenance and development after the warranty period']},
      store:{includes:['Storefront and product page design for desktop and mobile','Cart, checkout and customer accounts','Connection to the agreed payment gateway and shipping companies','An admin panel for orders, products, stock and reports','Order and invoice messages to customers','Launch, handover of accounts and a training session'],
          excludes:['Payment gateway and shipping fees and contracts (in the client’s name)','Domain and hosting fees','Product photography and data entry, unless the draft says so','Drafting the store’s legal policies','Maintenance and development after the warranty period']},
      platform:{includes:['User experience (UX) and interface (UI) design for each user type','Accounts, permissions and dashboards','Database, back-end services and APIs','The integrations set in the project draft','A full admin panel','Launch, handover of accounts and the technical document'],
          excludes:['Hosting and third-party service fees (in the client’s name)','Integrations not listed in the draft','Data migration, unless the draft says so','Paid third-party licences','Maintenance and development after the warranty period']},
      app:{includes:['App interface design for iOS and Android','Cross-platform development from a single codebase','Back-end services, APIs and an admin panel','Push notifications','Beta builds and publishing on the App Store and Google Play','Handover of accounts and source code, and a training session'],
          excludes:['Apple and Google developer account fees (in the client’s name)','Cloud, notification and subscription fees','A guarantee that the stores approve the app','Support for devices or versions older than those agreed','Maintenance and development after the warranty period']}}};
  function dlistsD(kind,lang){ var L=dset().lists[kind+':'+lang]||{}, D=DLISTS[lang==='en'?'en':'ar'][kind]; return {includes:L.includes||D.includes,excludes:L.excludes||D.excludes}; }
  // Arabic counted days: 3–10 «أيام», 11 and more «يوماً»
  function daysAr(n){ n=+n; return n==1?'يوم واحد':n==2?'يومين':n>=3&&n<=10?n+' أيام':n+' يوماً'; }
  function dVars(b){ var v=docVars(b), t=0; (b.items||[]).forEach(function(x){ t+=(+x.qty||1)*pnum(x.unit); }); t=Math.max(0,t-pnum(b.discount));
    v.schedule=(b.schedule||[]).map(function(x){ return {h:String(x.h||'').trim(),pct:+x.pct||0}; }); v.warranty=+b.warranty||0; v.testDays=+b.testDays||7; return v; }
  // the terms of a digital agreement: one body for every digital project, and the clauses only one kind needs, in their place
  function digitalClauses(kind,lang,v){
    var en=lang==='en', K=DKIND[kind], C=[], add=function(h,p){ C.push({h:h,p:p}); }, store=kind==='store', app=kind==='app', sc=v.schedule;
    var pays= sc.length===1 ? (en?'paid in a single payment '+sc[0].h:'تُدفع دفعة واحدة '+sc[0].h)
      : (en?'paid in stages: '+sc.slice(0,-1).map(function(x){ return x.pct+'% '+x.h; }).join(', ')+' and '+sc[sc.length-1].pct+'% '+sc[sc.length-1].h:'تُدفع على مراحل: '+sc.map(function(x){ return x.pct+'% '+x.h; }).join('، و'));
    if(!en){
      add('موضوع الاتفاقية','يتفق الطرف الأول ('+v.studio+'، عبر قسمه Eyeblink Digital) مع الطرف الثاني ('+v.client+') على '+K.arW+' باسم «'+v.title+'»، وفق نطاق العمل المبيّن أعلاه ومسودة المشروع المعتمدة من الطرفين. وتُعدّ مسودة المشروع جزءاً لا يتجزأ من هذه الاتفاقية، ويُرجع إليها في تفاصيل الصفحات والميزات والتسليمات');
      if(kind==='site') add('نطاق الموقع','يشمل العمل الصفحات والأقسام واللغات المحددة في مسودة المشروع، بتصميم متجاوب يعمل على الكمبيوتر والهاتف، ولوحة تحكم لإدارة المحتوى متى شملها النطاق، والأساسيات التقنية لظهور الموقع في محركات البحث (بنية الصفحات وسرعتها وبياناتها الوصفية وخريطة الموقع). ولا يتضمن ذلك ضمان ترتيب معيّن في نتائج البحث');
      if(store) add('نطاق المتجر','يشمل العمل واجهة المتجر وصفحات المنتجات وتصنيفاتها وخياراتها، وسلة الشراء وإتمام الطلب، وحسابات العملاء، ولوحة إدارة الطلبات والمنتجات والمخزون، وما تحدده مسودة المشروع من كوبونات وتقارير وإشعارات، بتصميم متجاوب يعمل على الكمبيوتر والهاتف');
      if(kind==='platform') add('نطاق المنصة','يشمل العمل أنواع المستخدمين وصلاحياتهم، ومسارات العمل ولوحات المتابعة والإشعارات، والتكاملات المحددة في مسودة المشروع، ولوحة إدارة للطرف الثاني. ويُبنى نموذج البيانات والبنية التقنية لحجم الاستخدام المتوقع المذكور في المسودة');
      if(app) add('نطاق التطبيق','يشمل العمل تطبيقاً لنظامي iOS وAndroid من قاعدة برمجية واحدة، والخدمات الخلفية وواجهات الربط البرمجية (API) التي يحتاجها، ولوحة إدارة للطرف الثاني، بالشاشات والميزات المحددة في مسودة المشروع. ويدعم التطبيق إصدارات أنظمة التشغيل المحددة في المسودة، ولا يشمل الأجهزة والإصدارات الأقدم منها');
      add('المراحل والموافقات','يُنفَّذ المشروع وفق دورة حياة تطوير البرمجيات الآمنة (SSDLC) بمنهجية Agile، على المراحل التالية: تحليل المتطلبات وتحديد النطاق، ثم تصميم تجربة المستخدم (UX)'+(app?' وفق إرشادات Apple وGoogle لتصميم الواجهات':'')+'، ثم تصميم واجهة المستخدم (UI) ونظام التصميم، ثم معمارية النظام ونمذجة التهديدات، ثم التطوير البرمجي بدورات قصيرة (Sprints)'+({site:' ويشمل نظام إدارة المحتوى (CMS) والتهيئة التقنية لمحركات البحث (Technical SEO)',store:' ويشمل كتالوج المنتجات والربط ببوابة الدفع وشركات الشحن',platform:' ويشمل واجهات برمجة التطبيقات (API) والتكاملات وترحيل البيانات متى شمله النطاق',app:' لنظامي iOS وAndroid من قاعدة برمجية واحدة'}[kind])+'، ثم الاختبارات الأمنية، ثم ضمان الجودة (QA)'+(store?' ومنه اختبار عمليات الدفع في البيئة التجريبية لبوابة الدفع (Sandbox)':app?' ومنه النسخ التجريبية (Beta)':'')+'، ثم اختبار قبول المستخدم (UAT)، ثم النشر والإطلاق'+(app?' بالتقديم للمراجعة والنشر في App Store وGoogle Play':' على بيئة الإنتاج (Production)')+'. ولكل مرحلة تسليم ونقطة موافقة عبر مساحة عمل Eyeblink، وما يوافق عليه الطرف الثاني يُبنى عليه، وتغييره بعد الموافقة يُعامل عملاً إضافياً');
      add('القيمة وجدول الدفعات','قيمة المشروع الإجمالية '+v.total+'، '+pays+'. ويبدأ العمل بعد وصول الدفعة الأولى، وتصدر فاتورة بكل دفعة'+(sc.length>1?'، ولا ينتقل العمل إلى المرحلة التالية قبل سداد دفعة المرحلة التي سبقتها':'')+(v.payMethods?'. طرق الدفع المعتمدة: '+v.payMethods+'، وأي رسوم تحويل يتحملها الطرف الثاني':''));
      add('مدة التنفيذ','مدة التنفيذ التقديرية '+(v.days?v.days+' يوم عمل':'يُتفق عليها في مسودة المشروع')+'، تبدأ من تاريخ استلام الدفعة الأولى والمحتوى والصلاحيات اللازمة كاملة. ويطّلع الطرف الثاني على التقدم أسبوعياً في مساحة العمل. ولا تُحتسب ضمن المدة أي فترة تأخير سببها تأخر الطرف الثاني في تقديم المحتوى أو الصلاحيات أو الموافقات، أو طلب تغييرات خارج النطاق، أو تأخر جهة خارجية مثل بوابات الدفع ومتاجر التطبيقات');
      add('التصميم وجولات المراجعة',(v.revisions==0?'لا يشمل التصميم جولات مراجعة':'يشمل التصميم '+(v.revisions==1?'جولة مراجعة واحدة':v.revisions==2?'جولتَي مراجعة':v.revisions+' جولات مراجعة'))+' على تصاميم الواجهة قبل اعتمادها. وجولة المراجعة هي قائمة ملاحظات واحدة مجمّعة على نسخة واحدة. ولا يُعدّ مراجعةً تغيير هيكل المشروع أو مساراته بعد اعتمادها، أو إضافة صفحات أو ميزات جديدة، وتُحتسب هذه أعمالاً إضافية');
      add('طلبات التغيير والأعمال الإضافية','أي ميزة أو تعديل خارج نطاق العمل ومسودة المشروع يُقدَّم طلب تغيير مكتوب، ويُسعَّر ويُحدَّد أثره على الموعد، ولا يُنفَّذ قبل موافقة الطرف الثاني عليه كتابياً');
      add('المحتوى والمواد','يقدّم الطرف الثاني النصوص والصور والشعارات والبيانات التي يحتاجها المشروع'+(store?'، ومنها بيانات المنتجات وأسعارها وصورها ومخزونها':'')+'، ويقرّ بأنه يملك حق استخدامها ويتحمل وحده أي مطالبة تتعلق بها. ويتولى الطرف الأول إعداد أي محتوى أو إدخال بيانات متى نصّت مسودة المشروع على ذلك');
      add('الحسابات والخدمات الخارجية','تُنشأ حسابات النطاق والاستضافة والبريد'+(store?' وبوابات الدفع وشركات الشحن':'')+(app?' وحسابات المطوّرين لدى Apple وGoogle وخدمات الإشعارات':'')+' باسم الطرف الثاني، وتكون رسومها واشتراكاتها عليه ما لم تذكر هذه الاتفاقية غير ذلك. ويساعده الطرف الأول في إنشائها وإعدادها، ويمنحه الطرف الثاني الصلاحيات اللازمة للعمل، وله أن يسحبها بعد التسليم. ولا يتحكم الطرف الأول في توفر خدمات الأطراف الأخرى ولا في تغيّر شروطها وأسعارها');
      if(store){
        add('الدفع الإلكتروني','يُربط المتجر ببوابة الدفع التي يتعاقد معها الطرف الثاني باسمه. وتعالج البوابة بيانات البطاقات مباشرة، ولا يحفظ المتجر أرقام البطاقات. ويكون قبول الحساب لدى البوابة ورسومها وتسوياتها والاعتراضات على العمليات بين الطرف الثاني والبوابة');
        add('الشحن والضريبة والفوترة','يُربط المتجر بشركات الشحن المحددة في مسودة المشروع. ويحدد الطرف الثاني أسعار الشحن ونسب الضريبة ومتطلبات الفوترة الإلكترونية في بلده بالرجوع إلى محاسبه، ويهيئ الطرف الأول المتجر وفق ما يقدمه');
        add('سياسات المتجر والامتثال','يتحمل الطرف الثاني مسؤولية محتوى سياسات الاستبدال والاسترجاع والشحن والخصوصية، والتزام متجره بأنظمة التجارة الإلكترونية وحماية المستهلك في بلده. ويضع الطرف الأول هذه السياسات في أماكنها من المتجر كما يعتمدها الطرف الثاني'); }
      if(kind==='platform'){
        add('التكامل مع الأنظمة الأخرى','يعتمد ربط المنصة بأي نظام أو خدمة خارجية على توفر واجهاتها البرمجية ووثائقها والصلاحيات التي يقدمها الطرف الثاني. وأي تغيير تجريه الجهة الخارجية على خدمتها بعد التسليم يُعامل عملاً جديداً لا يشمله الضمان');
        add('ترحيل البيانات','متى شمل النطاق نقل بيانات قائمة، يقدّمها الطرف الثاني في صيغة قابلة للتصدير، وينقلها الطرف الأول إلى المنصة، ويراجع الطرف الثاني صحتها ويعتمدها قبل الإطلاق'); }
      if(app){
        add('النشر في متاجر التطبيقات','يجهّز الطرف الأول التطبيق وفق إرشادات App Store وGoogle Play، ويرفعه للمراجعة من حسابات الطرف الثاني، ويتابعها حتى النشر، ويعالج ملاحظات المتجرين ضمن نطاق المشروع. ويبقى قرار القبول وتوقيته لـ Apple وGoogle، ولا يتحمل الطرف الأول رفضاً سببه محتوى الطرف الثاني أو نموذج عمله أو تراخيصه. ويعتمد الطرف الثاني وصف التطبيق في المتجرين ومعلومات الخصوصية فيهما');
        add('النسخ التجريبية','قبل النشر يختبر الطرف الثاني التطبيق على أجهزته عبر TestFlight وبرنامج الاختبار الداخلي في Google Play، ويرسل ملاحظاته في مساحة العمل');
        add('تحديثات أنظمة التشغيل','ما يحتاجه التطبيق من تحديثات بسبب إصدارات جديدة من iOS أو Android، أو تغيّر سياسات المتجرين، بعد انتهاء فترة الضمان، يُعدّ صيانة باتفاق مستقل'); }
      add('اختبار قبول المستخدم (UAT)','قبل الإطلاق يتاح للطرف الثاني نسخة كاملة على بيئة الاختبار (Staging) يختبرها خلال '+daysAr(v.testDays)+'، ويرسل ملاحظاته في مساحة العمل. ويُعدّ المشروع مقبولاً عند موافقة الطرف الثاني كتابياً، أو إذا مضى '+daysAr(v.silenceDays)+' على إتاحة النسخة دون ملاحظات تمنع تشغيله. والملاحظات البسيطة التي لا تمنع التشغيل لا تؤخر الإطلاق، وتُعالج ضمن فترة الضمان');
      if(!app) add('التوافق',(store?'يعمل المتجر':kind==='platform'?'تعمل المنصة':'يعمل الموقع')+' على أحدث إصدارين من متصفحات Chrome وSafari وEdge وFirefox، على الكمبيوتر والهاتف. ولا يشمل ذلك المتصفحات القديمة أو المتوقفة عن التحديث');
      add('الأمان','يطبّق الطرف الأول ممارسات الأمان المناسبة لطبيعة المشروع، مثل الاتصال المشفّر، والحماية من الهجمات الشائعة، وضبط الصلاحيات، والنسخ الاحتياطي حيث يشمله النطاق. ولا يوجد نظام محصّن تماماً، ويلتزم الطرف الثاني بحفظ كلمات المرور وصلاحيات الدخول، وبمنح صلاحيات فريقه وسحبها');
      add('بيانات المستخدمين وحمايتها','حين يجمع المشروع بيانات مستخدميه يكون الطرف الثاني المسؤول عنها، ويعالجها الطرف الأول نيابة عنه ولغرض المشروع فقط، وفق الأنظمة المعمول بها، مثل نظام حماية البيانات الشخصية في المملكة العربية السعودية. ويتولى الطرف الثاني نشر سياسة الخصوصية والحصول على موافقات مستخدميه، ويحذف الطرف الأول بعد التسليم ما لديه من نسخ بيانات التشغيل، ما لم يُتفق على غير ذلك');
      add('الملكية الفكرية والشفرة المصدرية','تُحفظ الشفرة المصدرية والتصاميم الخاصة بالمشروع في حسابات باسم الطرف الثاني من اليوم الأول، وتنتقل إليه حقوقها كاملة بسداد قيمة المشروع. ولا يحق إطلاق المشروع للعموم قبل سداد الدفعات المستحقة حتى الإطلاق. وتبقى المكتبات والأدوات مفتوحة المصدر أو المرخّصة من أطراف أخرى خاضعة لتراخيصها، ويحتفظ الطرف الأول بأدواته وخبراته العامة غير الخاصة بالمشروع');
      add('التسليم','يتسلّم الطرف الثاني عند الإطلاق: حسابات الإدارة، والوصول الكامل إلى الشفرة المصدرية، ووثيقة تقنية مختصرة، وجلسة تدريب على لوحة الإدارة'+(app?'، والتطبيق منشوراً من حساباته في المتجرين':'')+'. وتُرسل بيانات الدخول بوسيلة آمنة');
      add('الضمان بعد الإطلاق',(v.warranty?'يصلح الطرف الأول دون مقابل أي خلل فيما بناه خلال '+daysAr(v.warranty)+' من تاريخ الإطلاق، والخلل هو عمل المشروع على نحو يخالف النطاق المعتمد. ولا يشمل الضمان ما ينتج عن تعديلات يجريها غير الطرف الأول بعد التسليم، أو تغيّر خدمات الأطراف الأخرى، أو الميزات الجديدة':'لا يشمل المشروع فترة ضمان بعد الإطلاق، وأي إصلاح بعده يكون باتفاق مستقل'));
      add('الصيانة والتطوير بعد الضمان','الصيانة المستمرة والتطوير الجديد بعد انتهاء فترة الضمان باتفاق مستقل، يحدد نطاقه وقيمته');
      add('حق عرض الأعمال',v.portfolio?'يحق للطرف الأول عرض المشروع دراسة حالة ضمن أعماله ومنصاته بعد إطلاقه، دون بيانات مستخدميه أو أي معلومة حساسة، ما لم يُتفق كتابياً على خلاف ذلك':'لا يعرض الطرف الأول المشروع ضمن أعماله أو على منصاته إلا بموافقة كتابية من الطرف الثاني');
      add('إيقاف المشروع','إذا أوقف الطرف الثاني المشروع، لا تُسترد دفعات المراحل التي بدأ تنفيذها أو اكتملت، ويتسلّم ما أُنجز منها حتى تاريخ الإيقاف. ولا تُسترد الرسوم المدفوعة لأطراف أخرى، مثل النطاق والاستضافة وحسابات المطوّرين والاشتراكات');
      add('التأخر في الدفع','إذا تأخر الطرف الثاني عن سداد أي دفعة مستحقة، يحق للطرف الأول إيقاف العمل أو تأجيل الإطلاق حتى استلامها، دون أن يُعدّ ذلك إخلالاً بالتزاماته');
      add('السرية','يلتزم الطرفان بعدم مشاركة أي معلومات أو ملفات أو بيانات خاصة بالمشروع مع أي طرف ثالث دون موافقة الطرف الآخر، ويلتزم فريق الطرف الأول باتفاقية سرية، ولا يطّلع إلا على ما تحتاجه مهمته');
      add('حدود المسؤولية','يبذل الطرف الأول أقصى عنايته المهنية، ولا يتحمل الأضرار غير المباشرة، مثل فوات الربح أو توقف النشاط. وتقتصر مسؤوليته في أي حال على المبالغ التي دفعها الطرف الثاني بموجب هذه الاتفاقية');
      add('أحكام عامة','تُعدّ مسودة المشروع والموافقات والمراسلات عبر مساحة العمل والبريد الإلكتروني وتطبيقات المراسلة المعتمدة بين الطرفين جزءاً مكمّلاً لهذه الاتفاقية. ولا يُعتدّ بأي تعديل عليها ما لم يكن موثّقاً وموافَقاً عليه من الطرفين، وعند التعارض مع أي اتفاق سابق تُعدّ هذه الاتفاقية المرجع المعتمد. ويسعى الطرفان لحل أي خلاف ودياً، وإن تعذّر ذلك '+(v.jurisdiction?'فالمرجع: '+v.jurisdiction:'فالاختصاص للمحاكم المختصة في بلد الطرف الأول'));
      return C;
    }
    add('Purpose','The First Party ('+v.studio+', through its Eyeblink Digital division) agrees with the Second Party ('+v.client+') on '+K.enW+' named “'+v.title+'”, according to the scope set out above and the project draft approved by both parties. The project draft forms an integral part of this agreement and governs the details of pages, features and deliverables');
    if(kind==='site') add('Website scope','The work covers the pages, sections and languages set in the project draft, in a responsive design for desktop and mobile, a content management panel where the scope includes one, and the technical groundwork for search engines (page structure, speed, metadata and a sitemap). It does not guarantee any particular ranking in search results');
    if(store) add('Store scope','The work covers the storefront, product pages with their categories and options, the cart and checkout, customer accounts, and an admin panel for orders, products and stock, together with any coupons, reports and notifications the project draft sets, in a responsive design for desktop and mobile');
    if(kind==='platform') add('Platform scope','The work covers the user types and their permissions, workflows, dashboards and notifications, the integrations set in the project draft, and an admin panel for the Second Party. The data model and technical architecture are built for the expected usage stated in the draft');
    if(app) add('App scope','The work covers an app for iOS and Android from a single codebase, the backend services and APIs it needs, and an admin panel for the Second Party, with the screens and features set in the project draft. The app supports the operating system versions set in the draft, not older devices or versions');
    add('Stages and approvals','The project follows the secure software development life cycle (SSDLC) in Agile sprints, in these stages: requirements and scoping, user experience (UX) design'+(app?' to Apple’s and Google’s interface guidelines':'')+', user interface (UI) design and the design system, system architecture and threat modelling, development in short sprints'+({site:' including the content management system (CMS) and technical SEO',store:' including the product catalogue and the payment gateway and shipping integrations',platform:' including the APIs, the integrations and any data migration the scope includes',app:' for iOS and Android from a single codebase'}[kind])+', security testing, quality assurance (QA)'+(store?' including payment tests in the gateway’s sandbox':app?' including beta builds':'')+', user acceptance testing (UAT), then deployment and go-live'+(app?' through review and publication on the App Store and Google Play':' to production')+'. Each stage ends with a delivery and an approval point in the Eyeblink workspace; what the Second Party approves is built upon, and changing it after approval is treated as additional work');
    add('Value and payment schedule','The total project value is '+v.total+', '+pays+'. Work starts once the first payment is received and an invoice is issued for each payment'+(sc.length>1?'; work moves to the next stage only after the payment for the stage before it is settled':'')+(v.payMethods?'. Accepted payment methods: '+v.payMethods+'; any transfer fees are borne by the Second Party':''));
    add('Timeline','The estimated timeline is '+(v.days?v.days+' working days':'set in the project draft')+', starting from receipt of the first payment and all required content and access. The Second Party sees progress weekly in the workspace. The timeline excludes any delay caused by the Second Party providing content, access or approvals late, by changes outside the scope, or by third parties such as payment gateways and app stores');
    add('Design and review rounds',(v.revisions==0?'The design includes no review rounds':'The design includes '+(v.revisions==1?'one review round':v.revisions==2?'two review rounds':v.revisions+' review rounds'))+' on the interface designs before they are approved. A review round is one consolidated list of feedback on one version. Changing the project’s structure or flows after approval, or adding new pages or features, is not a review and is charged as additional work');
    add('Change requests and additional work','Any feature or change outside the scope and the project draft is raised as a written change request, priced with its effect on the timeline stated, and is not carried out before the Second Party approves it in writing');
    add('Content and materials','The Second Party provides the copy, images, logos and data the project needs'+(store?', including product data, prices, images and stock':'')+', confirms it holds the right to use them, and bears sole responsibility for any related claim. The First Party prepares content or enters data only where the project draft says so');
    add('Accounts and third-party services','Accounts for the domain, hosting and email'+(store?', payment gateways and shipping companies':'')+(app?', Apple and Google developer accounts and notification services':'')+' are opened in the Second Party’s name, and their fees and subscriptions are its own unless this agreement says otherwise. The First Party helps set them up, and the Second Party grants the access the work needs and may withdraw it after handover. The First Party does not control the availability of third-party services or changes to their terms and prices');
    if(store){
      add('Online payments','The store connects to the payment gateway the Second Party contracts with in its own name. The gateway processes card data directly; the store does not keep card numbers. Account approval with the gateway, its fees and settlements, and disputes over transactions are between the Second Party and the gateway');
      add('Shipping, tax and invoicing','The store connects to the shipping companies set in the project draft. The Second Party sets shipping rates, tax rates and the e-invoicing requirements of its country with its accountant, and the First Party configures the store accordingly');
      add('Store policies and compliance','The Second Party is responsible for the content of its exchange, returns, shipping and privacy policies, and for its store complying with the e-commerce and consumer protection rules of its country. The First Party places these policies in the store as the Second Party approves them'); }
    if(kind==='platform'){
      add('Integration with other systems','Connecting the platform to any external system or service depends on its APIs, documentation and the access the Second Party provides. Any change the external party makes to its service after handover is treated as new work not covered by the warranty');
      add('Data migration','Where the scope includes moving existing data, the Second Party provides it in an exportable format, the First Party moves it into the platform, and the Second Party checks and approves it before launch'); }
    if(app){
      add('Publishing on the app stores','The First Party prepares the app to App Store and Google Play guidelines, submits it for review from the Second Party’s accounts, follows the review through to publication, and handles the stores’ feedback within the project scope. Approval and its timing remain with Apple and Google, and the First Party is not responsible for a rejection caused by the Second Party’s content, business model or licences. The Second Party approves the app’s store listings and privacy details');
      add('Test builds','Before publication the Second Party tests the app on its own devices through TestFlight and Google Play internal testing, and sends its feedback in the workspace');
      add('Operating system updates','Updates the app needs because of new iOS or Android releases, or changes to the stores’ policies, after the warranty period are maintenance under a separate agreement'); }
    add('User acceptance testing (UAT)','Before launch the Second Party receives a complete version on the staging environment to test within '+v.testDays+' days, and sends its feedback in the workspace. The project is accepted when the Second Party confirms it in writing, or if '+v.silenceDays+' days pass after the test version is made available without feedback that prevents it from running. Minor issues that do not prevent it from running do not delay launch and are fixed within the warranty period');
    if(!app) add('Compatibility',(store?'The store works':kind==='platform'?'The platform works':'The website works')+' on the latest two versions of Chrome, Safari, Edge and Firefox, on desktop and mobile. This excludes old browsers and those no longer updated');
    add('Security','The First Party applies security practices suited to the project, such as encrypted connections, protection against common attacks, access control, and backups where the scope includes them. No system is completely immune; the Second Party keeps its passwords and access credentials safe, and grants and withdraws its team’s access');
    add('User data and its protection','Where the project collects its users’ data, the Second Party is responsible for it, and the First Party processes it on its behalf and for the project only, in line with the applicable laws, such as the Personal Data Protection Law of the Kingdom of Saudi Arabia. The Second Party publishes the privacy policy and obtains its users’ consent, and after handover the First Party deletes any copies of operational data it holds, unless agreed otherwise');
    add('Intellectual property and source code','The source code and designs of the project are kept in accounts in the Second Party’s name from day one, and full rights to them pass to it once the project value is paid. The project may not be launched publicly before the payments due up to launch are settled. Open-source or third-party licensed libraries and tools remain under their own licences, and the First Party keeps its general tools and know-how that are not specific to the project');
    add('Handover','At launch the Second Party receives the admin accounts, full access to the source code, a short technical document and a training session on the admin panel'+(app?', with the app published from its own store accounts':'')+'. Login details are sent through a secure channel');
    add('Warranty after launch',v.warranty?'The First Party fixes, free of charge, any defect in what it built within '+v.warranty+' days of launch; a defect is the project working in a way that differs from the approved scope. The warranty does not cover issues caused by changes made by anyone other than the First Party after handover, changes to third-party services, or new features':'The project includes no warranty period after launch; any fix after it is under a separate agreement');
    add('Maintenance and development after the warranty','Ongoing maintenance and new development after the warranty period are under a separate agreement that sets their scope and value');
    add('Portfolio',v.portfolio?'The First Party may present the project as a case study in its portfolio and on its platforms after launch, without its users’ data or any sensitive information, unless agreed otherwise in writing':'The First Party will not show the project in its portfolio or on its platforms without the Second Party’s written consent');
    add('Stopping the project','If the Second Party stops the project, payments for stages already started or completed are non-refundable, and it receives the work completed up to the date it stops. Fees paid to third parties, such as the domain, hosting, developer accounts and subscriptions, are non-refundable');
    add('Late payment','If any payment is late, the First Party may pause work or postpone launch until it is received, without this being a breach of its obligations');
    add('Confidentiality','Neither party shares any information, files or data about the project with any third party without the other’s consent. The First Party’s team is bound by a confidentiality agreement and sees only what its task needs');
    add('Limitation of liability','The First Party applies its utmost professional care and is not liable for indirect damages, such as loss of profit or business interruption. Its liability in any case is limited to the amounts the Second Party has paid under this agreement');
    add('General','The project draft, and approvals and correspondence through the workspace, email and the parties’ agreed messaging apps, form part of this agreement. No amendment is valid unless documented and accepted by both parties, and this agreement prevails over any earlier arrangement. The parties will try to settle any dispute amicably; failing that, it falls under '+(v.jurisdiction||'the competent courts in the First Party’s country'));
    return C;
  }
  // the terms of any agreement: a digital one from its kind, a video one as before
  function termsFor(b){ return b.dkind? digitalClauses(b.dkind,b.lang,dVars(b)) : clausesFor(b.lang,docVars(b)); }
  // a digital agreement's own fields, from the studio's saved defaults (Laith's percentages, rounds, warranty, testing days); keep: the days and rounds came from a quote
  function dSeed(b,kind,keep){ var S=dset(), D=S.digital||{}, L=dlistsD(kind,b.lang);
    b.dkind=kind; b.schedule=D.schedule&&D.schedule.length?JSON.parse(JSON.stringify(D.schedule)):dStages(b.lang,DDIG.schedule);
    if(!keep){ b.revisions=D.rounds!=null?D.rounds:DDIG.rounds; b.days=D.days||0; } b.warranty=D.warranty!=null?D.warranty:DDIG.warranty; b.testDays=D.testDays||DDIG.testDays;
    b.includes=L.includes.slice(); b.excludes=L.excludes.slice(); return b; }
  // Laith sets any stage's percentage; the stages after it share what is left, in whole numbers (35 → 33 and 32)
  // (a digital project's stage that has an invoice is locked: it keeps its share)
  function dSplit(sc,from){ var rest=sc.filter(function(x,i){ return i>from&&!x.lock&&!x.link; }), n=rest.length; if(!n) return;
    var left=Math.max(0,100-dSum(sc.filter(function(x,i){ return i<=from||x.lock||x.link; }))), each=Math.floor(left/n), extra=Math.round((left-each*n)*100)/100;
    rest.forEach(function(x){ var one=Math.min(1,extra); x.pct=Math.round((each+one)*100)/100; extra=Math.round((extra-one)*100)/100; }); }
  function dSum(sc){ return Math.round((sc||[]).reduce(function(a,x){ return a+(+x.pct||0); },0)*100)/100; }
  // the agreement's kind, in the editor: video, or one of the four digital kinds
  function dKindSeg(D){ var k=D.b.dkind||'', pk=dkindOf(D.o);
    return dField('نوع الاتفاقية','<div class="mseg dkseg" role="group" aria-label="نوع الاتفاقية"><button type="button" data-dkind="" aria-pressed="'+!k+'">الإنتاج المرئي</button>'+['site','store','platform','app'].map(function(x){ return '<button type="button" data-dkind="'+x+'" aria-pressed="'+(k===x)+'">'+DKIND[x].ar+'</button>'; }).join('')+'</div>'+
      '<div class="small muted dkn">'+(k&&k===pk?'اختير من باقة الطلب «'+esc(D.o.packageName||D.o.package)+'». ':'')+'تغيير النوع يكتب البنود والنطاق من جديد</div>'); }
  // the payment schedule: Laith writes any stage's percentage and the stages after it share the rest; «+ دفعة» for longer projects
  function dSchedule(b,total){ var sc=b.schedule||[], sum=dSum(sc), cur=b.cur||'$';
    return dField('جدول الدفعات','<div class="ditems dsch"><div class="dih"><span>المرحلة</span><span>النسبة %</span><span>المبلغ</span><span></span></div>'+
      sc.map(function(x,i){ return '<div class="dirow"><input data-dp="schedule.'+i+'.h" value="'+esc(x.h)+'" dir="auto" placeholder="متى تُدفع، مثال: عند اعتماد التصميم"><input data-dsch="'+i+'" type="number" min="0" max="100" value="'+esc(x.pct)+'" dir="ltr" aria-label="نسبة الدفعة '+(i+1)+'"><b class="dsamt" dir="ltr">'+esc(pfmt(total*(+x.pct||0)/100,cur))+'</b>'+(sc.length>1?'<button class="btn sm" type="button" data-dschx="'+i+'" title="حذف الدفعة">×</button>':'<span></span>')+'</div>'; }).join('')+
      '<div class="actions"><button class="btn sm" type="button" data-dschadd>+ دفعة</button><span class="small dssum'+(sum===100?'':' bad')+'">المجموع <b dir="ltr">'+sum+'%</b>'+(sum===100?'':' · يجب أن يكون 100%')+'</span></div>'+
      '<p class="small muted dsnote">اكتب نسبة أي دفعة، وتتوزّع الدفعات التي بعدها على الباقي وحدها. وإضافة دفعة أو حذفها تُبقي الأولى كما هي وتوزّع الباقي</p></div>'); }
  function dSchRefresh(){ var b=DED.b, el=$('#dsheet'), t=0; if(!el||!b.schedule) return; b.items.forEach(function(x){ t+=(+x.qty||1)*pnum(x.unit); }); t=Math.max(0,t-pnum(b.discount));
    var am=el.querySelectorAll('.dsamt'); b.schedule.forEach(function(x,i){ var inp=el.querySelector('[data-dsch="'+i+'"]'); if(inp&&inp!==document.activeElement) inp.value=x.pct; if(am[i]) am[i].textContent=pfmt(t*(+x.pct||0)/100,b.cur||'$'); });
    var sm=el.querySelector('.dssum'), sum=dSum(b.schedule); if(sm){ sm.className='small dssum'+(sum===100?'':' bad'); sm.innerHTML='المجموع <b dir="ltr">'+sum+'%</b>'+(sum===100?'':' · يجب أن يكون 100%'); } }
  // a digital agreement's clauses follow its numbers (value, schedule, days, warranty…) as they change, except a clause Laith rewrote by hand
  function dGen(b){ var m={}; termsFor(b).forEach(function(c){ m[c.h]=c.p; }); return m; }
  function dFollow(){ var D=DED, b=D&&D.b; if(!b||!b.dkind||D.type!=='agreement'||!b.clauses) return; var g1=dGen(b), g0=D.gen;
    if(g0) b.clauses.forEach(function(c,j){ if(g0[c.h]!=null&&g0[c.h]===c.p&&g1[c.h]!=null&&g1[c.h]!==c.p){ c.p=g1[c.h]; var t=document.querySelector('#dsheet [data-dp="clauses.'+j+'.p"]'); if(t&&t!==document.activeElement) t.value=c.p; } });
    D.gen=g1; }
  function docUrl(t,type){ return location.origin+'/'+(type==='agreement'?'agreement':type==='quote'?'quote':'d')+'/'+t; }
  function payList(){ return ((C.payments&&C.payments.methods)||[]).filter(function(m){ return m&&m.id&&m.name; }); }
  // the methods line the client reads: the ticked methods in the site's order, then anything written by hand
  function payText(b){ var ids=b.payIds||[]; return payList().filter(function(m){ return ids.indexOf(m.id)>=0; }).map(function(m){ return m.name; }).concat(String(b.payOther||'').trim()?[String(b.payOther).trim()]:[]).join(' · '); }
  function docShareText(o,s,lang,url){ var en=lang==='en', n=(o.name||'').trim(), dg=s.type==='agreement'&&isDigital(o);
    return en ? 'Hello '+n+', here is the '+(s.type==='quote'?'quote':dg?'design and development agreement':'service agreement')+' for “'+(s.title||'')+'”:\n'+url+'\nYou can download it as a PDF and '+(s.type==='quote'?'accept it':'sign it')+' from the same link'
      : 'مرحباً '+n+'، هذا '+(s.type==='quote'?'عرض السعر':dg?'اتفاقية التصميم والتطوير':'اتفاق العمل')+' لمشروع «'+(s.title||'')+'»:\n'+url+'\nيمكنك تحميله PDF و'+(s.type==='quote'?'الموافقة عليه':'توقيعه')+' من الرابط نفسه'; }
  function waLink(contact,text){ var dg=String(contact||'').replace(/[^0-9]/g,''); return 'https://wa.me/'+(/^\+?[0-9 ()-]{8,}$/.test(String(contact||'').trim())?dg:'')+'?text='+encodeURIComponent(text); }
  function docState(s){ return s.status==='accepted'? (s.type==='quote'?'✓ وافق':'✓ وقّع')+(s.acceptedBy?' · '+s.acceptedBy:'') : s.viewedAt? 'اطّلع عليه العميل' : 'مُرسل، لم يُفتح بعد'; }
  function docsBox(o,k){
    var list=o.docs||[];
    return '<div class="docs"><div class="dh"><b>عرض السعر والاتفاقية</b><span class="small muted">برابط خاص: يفتحه العميل، ويحمّله PDF، ثم يوافق أو يوقّع</span></div>'+
      (list.length?'<ul class="dlist">'+list.map(function(s){ return '<li><div class="dl1"><b>'+esc(DTYPE[s.type])+'</b> <span dir="ltr" class="muted">'+esc(s.no)+(s.ver>1?' · v'+s.ver:'')+'</span><span class="pill '+(s.status==='accepted'?'ok':s.viewedAt?'seen':'')+'">'+esc(docState(s))+'</span></div>'+
        '<div class="dl2"><a class="btn sm" href="'+esc(docUrl(s.token,s.type))+'" target="_blank" rel="noopener">فتح</a><a class="btn sm" href="'+esc(docUrl(s.token,s.type))+'?print=1" target="_blank" rel="noopener">PDF</a>'+
        '<button class="btn sm" type="button" data-dshare="'+k+'" data-t="'+esc(s.token)+'">إرسال</button>'+(s.status!=='accepted'?'<button class="btn sm" type="button" data-dedit="'+k+'" data-t="'+esc(s.token)+'" data-type="'+s.type+'">تعديل</button>':'')+
        (s.type==='quote'&&s.status==='accepted'&&!list.some(function(x){return x.type==='agreement'})?'<button class="btn sm primary" type="button" data-dnew="'+k+'" data-type="agreement" data-from="'+esc(s.token)+'">اتفاقية من هذا العرض</button>':'')+'</div></li>'; }).join('')+'</ul>':'')+
      onboardBox(o,k)+
      '<div class="actions"><button class="btn sm" type="button" data-dnew="'+k+'" data-type="quote">+ عرض سعر</button><button class="btn sm" type="button" data-dnew="'+k+'" data-type="agreement">+ اتفاقية</button></div></div>';
  }
  // after the agreement is signed: the client's way in, their project in the workspace, then the deposit — one short checklist
  function onboardBox(o,k){
    var ag=(o.docs||[]).filter(function(s){ return s.type==='agreement'&&s.status==='accepted'; })[0]; if(!ag) return '';
    var ob=o.onboard||{}, inv=ob.invite?location.origin+(o.lang==='en'?'/en':'')+'/account?invite='+ob.invite:'', dep=o.paid||(o.deposit&&o.deposit.paid);
    var row=function(done,title,body){ return '<li class="'+(done?'ok':'')+'"><i>'+(done?'✓':'')+'</i><div><b>'+title+'</b>'+(body?'<div class="small">'+body+'</div>':'')+'</div></li>'; };
    var waTxt=(o.lang==='en'?'Your workspace for the project is ready. Activate it with your email '+(ob.email||o.email||'')+':\n':'مساحة العمل الخاصة بمشروعك جاهزة. فعّلها ببريدك '+(ob.email||o.email||'')+':\n')+inv;
    return '<div class="onb"><div class="small muted">بعد التوقيع</div><ol>'+
      row(true,'وقّع الاتفاقية '+esc(ag.no),esc(ag.acceptedBy||'')+(ag.acceptedAt?' · '+esc(new Date(ag.acceptedAt).toLocaleDateString('ar-u-nu-latn',{day:'numeric',month:'short'})):''))+
      row(!!ob.client,'مساحة العمل', ob.client?'لديه حساب متعاقد مسبقاً':
        (inv?'الدعوة جاهزة وظاهرة للعميل في صفحة الاتفاقية نفسها، وحين يفعّلها يصلك إشعار على تيليغرام<div class="dl2"><a class="btn sm" target="_blank" rel="noopener" href="'+esc(waLink(o.contact,waTxt))+'">أرسل الدعوة عبر واتساب</a><button class="btn sm" type="button" data-copytxt="'+esc(inv)+'">نسخ رابط الدعوة</button>'+(o.email?'<button class="btn sm" type="button" data-oconv="'+k+'">أو أعدّ حسابه بكلمة سر مؤقتة</button>':'')+'</div>':'لا يوجد بريد إلكتروني للعميل'))+
      row(!!o.projectId,'مشروعه بمساحة العمل', o.projectId?'مربوط بـ «'+esc(o.projectName||'')+'»':'<div class="dl2"><button class="btn sm primary" type="button" data-oproj="'+k+'">افتح مشروعه من الاتفاقية</button></div>')+
      row(!!dep,'العربون', dep?'وصل':'من «مسار الدفع» في الأسفل: السعر وخطة الدفع جاهزان من العرض')+
    '</ol></div>';
  }
  // the agreement becomes a project in the workspace: client record (if new), project with dates from the timeline, linked to this order
  function openProject(o,b){
    if(!LIVE||o.demo){ toast('يعمل على الموقع المنشور',true); return; }
    var em=o.email; if(!em){ toast('لا يوجد بريد إلكتروني للعميل',true); return; } b.disabled=true;
    loadDocs(o).then(function(list){ var ag=list.filter(function(d){ return d.type==='agreement'&&d.accepted; })[0]; if(!ag) throw new Error('no agreement');
      var B=ag.body, start=new Date(), end=new Date(Date.now()+Math.ceil((+B.days||10)*7/5)*864e5), iso=function(d){ return d.toISOString().slice(0,10); };
      return fetch(API+'/work?admin=1&profile='+encodeURIComponent(em),{headers:headers({}),cache:'no-store'}).then(function(r){ return r.json(); }).catch(function(){ return {}; })
        .then(function(p){ return p&&p.ok&&p.client? null : api('/work','POST',{action:'clientSave',email:em,name:B.client.name||o.name,company:B.client.company||'',phone:/^\+?[0-9 ()-]{8,}$/.test(o.contact||'')?o.contact.trim():''}); })
        .then(function(){ return api('/work','POST',{action:'project',client_email:em,name:B.title,type:'once',start_date:iso(start),end_date:iso(end),description:(B.summary?B.summary+'\n\n':'')+B.items.map(function(x){ return '• '+x.name+(x.qty>1?' ×'+x.qty:''); }).join('\n')+'\n\n'+ag.no,services:B.items.map(function(x){ return x.name; }).slice(0,12)}); })
        .then(function(j){ if(!j.ok) throw new Error(j.error||'fail'); return api('/orders','PATCH',{key:o.key,project:j.id}); })
        .then(function(j){ if(!j.ok) throw new Error(j.error||'fail'); Object.assign(o,j.order); WORK=null; renderOrders(); var dd=document.querySelector('[data-okey="'+o.key+'"]'); if(dd) dd.open=true; toast('فُتح مشروعه في مساحة العمل ورُبط بالطلب'); }); })
      .catch(function(err){ b.disabled=false; toast(({'not client':'لديه حساب عادي حتى الآن: انتظر حتى يفعّل الدعوة، أو رقِّه من «العملاء»','no account':'لا يوجد حساب ولا سجل عميل بهذا البريد','no agreement':'لا توجد اتفاقية موقّعة'})[err.message]||'تعذّر ذلك، حاول مرة أخرى',true); });
  }
  document.addEventListener('click',function(e){ var b=e.target.closest('[data-oproj],[data-copytxt]'); if(!b) return;
    if(b.dataset.oproj){ openProject(orderOf(b.dataset.oproj),b); return; }
    try{ navigator.clipboard.writeText(b.dataset.copytxt).then(function(){ toast('نُسخ الرابط'); }); }catch(_){ toast('تعذّر النسخ',true); } });
  function loadDocs(o){ if(!LIVE||o.demo) return Promise.resolve([]);
    return fetch(API+'/docs?key='+encodeURIComponent(o.key),{headers:headers({}),cache:'no-store'}).then(function(r){ return r.json(); }).then(function(j){ DOCS[o.key]=j.docs||[]; return DOCS[o.key]; }); }
  // a fresh document starts from the order (and, for an agreement, from its quote when there is one)
  function docSeed(o,type,from){
    var S=dset(), lang=o.lang==='en'?'en':'ar', items;
    if(from) { var b=JSON.parse(JSON.stringify(from.body)); b.quoteNo=from.no; return b; }
    if((o.items||[]).length) items=o.items.filter(function(x){return x&&x.name}).map(function(x){ return {name:x.name,desc:'',qty:+x.qty||1,unit:pnum(x.unit)}; });
    else { var q=+o.qty||1, t=pnum(o.price||o.total); items=[{name:o.packageName||o.package||'',desc:[o.addons&&o.addons.length?(lang==='en'?'Add-ons: ':'الإضافات: ')+o.addons.join(lang==='en'?', ':'، '):'',(o.platforms||[]).length?(lang==='en'?'Platforms: ':'المنصات: ')+o.platforms.join(', '):''].filter(Boolean).join('\n'),qty:q,unit:t?Math.round(t/q*100)/100:0}]; }
    var L=dlists(lang), digits=String(o.contact||'');
    // the client picked a currency on the site: start the quote in it
    if(o.ccy&&o.ccy!=='$'&&o.ccy!==pcur(o)&&FXC.some(function(k){ return k[0]===o.ccy; })){ items.forEach(function(x){ x.unit=fxConv(x.unit,pcur(o)==='$'?'$':pcur(o),o.ccy); }); var CCY=o.ccy; }
    return {lang:lang,title:o.packageName&&o.packageName!=='فرصة'?o.packageName:'',summary:'',client:{name:o.name||'',company:'',place:'',contact:o.contact||'',email:o.email||''},
      studio:{name:S.studioName,place:S.studioPlace,contact:S.studioContact},items:items,cur:CCY||pcur(o),discount:0,days:S.days,revisions:S.revisions,valid:S.valid,
      plan:o.plan||S.plan,pct:+(o.depositPct||S.pct),includes:L.includes.slice(),excludes:L.excludes.slice(),payIds:S.payIds.slice(),payOther:S.payOther,payMethods:'',notes:'',quoteNo:'',
      clauses:null,v:{approvalDays:S.approvalDays,silenceDays:S.silenceDays,archiveDays:S.archiveDays,sourceFiles:false,portfolio:true,jurisdiction:S.jurisdiction}};
  }
  function openDoc(o,type,token,fromToken){
    var go=function(list){
      var ex=token&&list.filter(function(d){return d.token===token})[0], from=fromToken&&list.filter(function(d){return d.token===fromToken})[0];
      if(!from&&type==='agreement'&&!ex){ from=list.filter(function(d){return d.type==='quote'&&d.status==='accepted'})[0]||null; }
      var b= ex? JSON.parse(JSON.stringify(ex.body)) : docSeed(o,type,from);
      if(!b.payIds){ var pm=String(b.payMethods||''); b.payIds=payList().filter(function(m){ return pm.indexOf(m.name)>=0; }).map(function(m){ return m.id; }); if(!b.payIds.length) b.payOther=pm; }   // documents made before the picker
      var S=dset(); b.v=b.v||{approvalDays:S.approvalDays,silenceDays:S.silenceDays,archiveDays:S.archiveDays,sourceFiles:false,portfolio:true,jurisdiction:S.jurisdiction};
      if(type==='agreement'&&!ex&&!b.dkind&&dkindOf(o)) dSeed(b,dkindOf(o),!!from);   // a request for a website, a store, a platform or an app
      if(type==='agreement'&&!b.clauses) b.clauses=termsFor(b);
      DED={o:o,type:type,token:ex?ex.token:null,no:ex?ex.no:'',b:b,quotes:list.filter(function(d){return d.type==='quote'}),result:null};
      drawDoc(); };
    if(!LIVE||o.demo){ go([]); return; }
    loadDocs(o).then(go).catch(function(){ toast('تعذّر تحميل المستندات',true); });
  }
  function docVars(b){ var v=b.v||{}, t=0; (b.items||[]).forEach(function(x){ t+=(+x.qty||1)*pnum(x.unit); }); t=Math.max(0,t-pnum(b.discount));
    return {studio:(b.studio&&b.studio.name)||'Eyeblink Studio',client:(b.client&&(b.client.company||b.client.name))||'—',title:b.title||'—',total:pfmt(t,b.cur||'$'),plan:b.plan,pct:b.pct,days:+b.days||0,revisions:+b.revisions,
      payMethods:payText(b)||b.payMethods,approvalDays:v.approvalDays||7,silenceDays:v.silenceDays||14,archiveDays:v.archiveDays||60,sourceFiles:!!v.sourceFiles,portfolio:v.portfolio!==false,jurisdiction:v.jurisdiction||''}; }
  function dField(lbl,html,cls){ return '<div class="field'+(cls?' '+cls:'')+'"><label>'+lbl+'</label>'+html+'</div>'; }
  function dIn(path,val,attrs){ return '<input data-dp="'+path+'" value="'+esc(val==null?'':val)+'" '+(attrs||'dir="auto"')+'>'; }
  function drawDoc(){
    var D=DED, b=D.b, q=D.type==='quote', en=b.lang==='en', pk=((C.packages&&C.packages.items)||[]), dg=!q&&b.dkind;
    if(dg&&!D.result) dFollow();
    var sub=0; b.items.forEach(function(x){ sub+=(+x.qty||1)*pnum(x.unit); }); var total=Math.max(0,sub-pnum(b.discount));
    var el=$('#dsheet'); if(!el){ el=document.createElement('div'); el.id='dsheet'; el.setAttribute('role','dialog'); el.setAttribute('aria-modal','true'); document.body.appendChild(el); }
    document.documentElement.classList.add('dlock');
    var head='<div class="dtop"><div><b>'+(D.token?'تعديل ':'')+DTYPE[D.type]+(dg?' · Eyeblink Digital':'')+'</b><span class="muted small"> · '+esc(D.o.name)+' · <span dir="ltr">'+esc(D.o.code)+'</span>'+(D.no?' · <span dir="ltr">'+esc(D.no)+'</span>':'')+'</span></div><button class="btn sm" type="button" data-dclose>إغلاق</button></div>';
    if(D.result){ var r=D.result, txt=docShareText(D.o,r.s,b.lang,r.url);
      el.innerHTML='<div class="dbox">'+head+'<div class="dres"><div class="dok">✓ '+(r.updated?'حُدّث المستند على الرابط نفسه':'جاهز. هذا رابط '+(q?'عرض السعر':'الاتفاقية')+' الخاص بالعميل')+'</div><div class="dlink" dir="ltr">'+esc(r.url)+'</div>'+
        '<div class="field"><label>الرسالة</label><textarea id="dmsg" dir="auto" rows="4">'+esc(txt)+'</textarea></div>'+
        '<div class="actions"><a class="btn primary" id="dwa" href="'+esc(waLink(D.o.contact,txt))+'" target="_blank" rel="noopener">إرسال على واتساب</a><button class="btn" type="button" data-dcopy>نسخ الرسالة</button>'+
        (D.o.email&&!hiddenOpp(D.o)?'<button class="btn" type="button" data-dchat>إرسال بمحادثة الموقع</button>':'')+'<a class="btn" href="'+esc(r.url)+'" target="_blank" rel="noopener">فتح</a><a class="btn" href="'+esc(r.url)+'?print=1" target="_blank" rel="noopener">تحميل PDF</a></div>'+
        '<p class="small muted">لإنستغرام أو أي مكان آخر: انسخ الرسالة وأرسلها. حين يفتح العميل الرابط أو يوافق، يصلك إشعار على تيليغرام ويُسجَّل في الطلب</p></div></div>';
      return; }
    var items='<div class="ditems"><div class="dih"><span>البند</span><span>الوصف</span><span>الكمية</span><span>سعر الوحدة</span><span></span></div>'+b.items.map(function(x,i){
      return '<div class="dirow"><input data-dp="items.'+i+'.name" value="'+esc(x.name)+'" dir="auto" placeholder="مثال: فيلم إطلاق 60 ثانية"><textarea data-dp="items.'+i+'.desc" dir="auto" rows="2" placeholder="ماذا يشمل بالتحديد">'+esc(x.desc)+'</textarea><input data-dp="items.'+i+'.qty" type="number" min="1" value="'+esc(x.qty)+'"><input data-dp="items.'+i+'.unit" dir="ltr" value="'+esc(x.unit)+'"><button class="btn sm" type="button" data-ditemx="'+i+'" title="حذف">×</button></div>'; }).join('')+
      '<div class="actions"><button class="btn sm" type="button" data-ditemadd>+ بند</button>'+(pk.length?'<select data-dpkg><option value="">أضف من الباقات…</option>'+pk.map(function(p,i){ return '<option value="'+i+'">'+esc((p.name&&(p.name[b.lang]||p.name.ar))||p.id)+' · '+esc(p.price)+'</option>'; }).join('')+'</select>':'')+'</div></div>';
    var money='<div class="row">'+dField('العملة',curSel('data-dcur',b.cur||'$')+fxBox(b.cur))+dField('خصم (مبلغ)',dIn('discount',b.discount||'','dir="ltr" placeholder="0"'))+'<div class="field dtotal"><label>الإجمالي</label><b dir="ltr">'+esc(pfmt(total,b.cur||'$'))+'</b></div></div>';
    var terms= dg ? '<div class="row">'+dField('مدة التنفيذ التقديرية (أيام عمل)',dIn('days',b.days,'type="number" min="0"'))+dField('جولات مراجعة التصميم',dIn('revisions',b.revisions,'type="number" min="0" max="10"'))+dField('الضمان بعد الإطلاق (أيام)',dIn('warranty',b.warranty,'type="number" min="0" max="365"'))+'</div>'+dSchedule(b,total)
      : '<div class="row">'+dField('مدة التنفيذ (أيام عمل)',dIn('days',b.days,'type="number" min="0"'))+dField('جولات التعديل',dIn('revisions',b.revisions,'type="number" min="0" max="10"'))+(q?dField('العرض صالح لمدة (يوم)',dIn('valid',b.valid,'type="number" min="1"')):'')+'</div>'+
      '<div class="row">'+dField('خطة الدفع','<select data-dp="plan"><option value="split"'+(b.plan!=='full'?' selected':'')+'>عربون والباقي قبل التسليم</option><option value="full"'+(b.plan==='full'?' selected':'')+'>كامل المبلغ قبل البدء</option></select>')+(b.plan!=='full'?dField('نسبة العربون %',dIn('pct',b.pct,'type="number" min="10" max="90"')):'')+'</div>';
    terms+=
      dField('طرق الدفع المقبولة في هذا المستند','<div class="dpay">'+payList().map(function(m){ var on=(b.payIds||[]).indexOf(m.id)>=0; return '<label class="dchip'+(on?' on':'')+'"><input type="checkbox" data-dpay="'+esc(m.id)+'"'+(on?' checked':'')+'>'+(m.logo?'<img src="'+esc(abs(String(m.logo).replace(/^\//,'')))+'" alt="">':'')+esc(m.name)+'</label>'; }).join('')+'</div>'+dIn('payOther',b.payOther,'dir="auto" placeholder="غيرها (اختياري): مثال تحويل بنكي"'))+
      '<div class="small muted dpayline">يظهر للعميل: <b>'+esc(payText(b)||'—')+'</b></div>';
    var lists='<div class="row">'+dField('يشمل (كل سطر بند)','<textarea data-dp="includes" data-lines dir="auto" rows="4">'+esc((b.includes||[]).join('\n'))+'</textarea>')+dField('لا يشمل','<textarea data-dp="excludes" data-lines dir="auto" rows="4">'+esc((b.excludes||[]).join('\n'))+'</textarea>')+'</div>';
    var v=b.v||{};
    var agr= q?'':'<section class="dsec"><h4>البنود</h4><p class="small muted">تُولَّد من الأرقام أعلاه. عدّل أي بند لهذا العميل وحده، أو اضغط «توليد البنود من جديد» بعد تغيير الأرقام</p>'+
      (dg ? '<div class="row">'+dField('مهلة اختبار النسخة التجريبية (أيام)',dIn('testDays',b.testDays,'type="number" min="1" max="60"'))+dField('يُقبل المشروع تلقائياً بعد (أيام بلا ملاحظات)',dIn('v.silenceDays',v.silenceDays,'type="number" min="3"'))+'</div>'+
        '<div class="row"><label class="check"><input type="checkbox" data-dp="v.portfolio"'+(v.portfolio!==false?' checked':'')+'> يحق لنا عرضه دراسة حالة بعد إطلاقه</label></div>'
      : '<div class="row">'+dField('مهلة الرد قبل تأجيل الموعد (أيام)',dIn('v.approvalDays',v.approvalDays,'type="number" min="1"'))+dField('تُعتمد النسخة تلقائياً بعد (أيام بلا رد)',dIn('v.silenceDays',v.silenceDays,'type="number" min="3"'))+dField('حفظ الملفات بعد التسليم (أيام)',dIn('v.archiveDays',v.archiveDays,'type="number" min="7"'))+'</div>'+
        '<div class="row"><label class="check"><input type="checkbox" data-dp="v.sourceFiles"'+(v.sourceFiles?' checked':'')+'> تشمل الملفات المفتوحة</label><label class="check"><input type="checkbox" data-dp="v.portfolio"'+(v.portfolio!==false?' checked':'')+'> يحق لنا عرضه ضمن أعمالنا</label></div>')+
      dField('جهة الاختصاص عند الخلاف',dIn('v.jurisdiction',v.jurisdiction,'dir="auto" placeholder="المحاكم المختصة في بلد الطرف الأول"'))+
      '<div class="actions"><button class="btn sm" type="button" data-dregen>توليد البنود من جديد</button></div>'+
      '<div class="dclauses">'+b.clauses.map(function(c,i){ return '<div class="dcl"><span class="dn" dir="ltr">'+('0'+(i+1)).slice(-2)+'</span><div><input data-dp="clauses.'+i+'.h" value="'+esc(c.h)+'" dir="auto"><textarea data-dp="clauses.'+i+'.p" dir="auto" rows="3">'+esc(c.p)+'</textarea></div><button class="btn sm" type="button" data-dclx="'+i+'" title="حذف البند">×</button></div>'; }).join('')+'</div>'+
      '<div class="actions"><button class="btn sm" type="button" data-dcladd>+ بند</button></div></section>';
    var fromQ= !q&&D.quotes.length? dField('مبني على عرض سعر','<select data-dfromq><option value="">—</option>'+D.quotes.map(function(x){ return '<option value="'+esc(x.token)+'"'+(b.quoteNo===x.no?' selected':'')+'>'+esc(x.no)+' · '+esc(x.body.title)+(x.status==='accepted'?' ✓':'')+'</option>'; }).join('')+'</select>') : '';
    el.innerHTML='<div class="dbox">'+head+
      '<section class="dsec"><h4>الأساس</h4>'+(q?'':dKindSeg(D))+'<div class="row">'+dField('لغة المستند','<select data-dp="lang"><option value="ar"'+(!en?' selected':'')+'>عربي</option><option value="en"'+(en?' selected':'')+'>English</option></select>')+fromQ+'</div>'+
        dField('عنوان المشروع *',dIn('title',b.title,'dir="auto" placeholder="مثال: حملة إطلاق مطعم بيت الشام"'))+dField('ملخص قصير (يظهر تحت العنوان)','<textarea data-dp="summary" dir="auto" rows="2" placeholder="سطرين عن الفكرة والهدف">'+esc(b.summary)+'</textarea>')+'</section>'+
      '<section class="dsec"><h4>العميل</h4><div class="row">'+dField('الاسم',dIn('client.name',b.client.name))+dField('الشركة / النشاط',dIn('client.company',b.client.company))+dField('المدينة والدولة',dIn('client.place',b.client.place))+'</div><div class="row">'+dField('التواصل',dIn('client.contact',b.client.contact,'dir="ltr"'))+dField('الإيميل',dIn('client.email',b.client.email,'dir="ltr" type="email"'))+'</div></section>'+
      '<section class="dsec"><h4>'+(q?'البنود والسعر':'نطاق العمل والقيمة')+'</h4>'+items+money+'</section>'+
      '<section class="dsec"><h4>الشروط</h4>'+terms+lists+dField('ملاحظات (اختياري)','<textarea data-dp="notes" dir="auto" rows="2">'+esc(b.notes)+'</textarea>')+'</section>'+agr+
      '<details class="dsec dstudio"><summary>بياناتنا بالمستند (الطرف الأول)</summary><div class="row">'+dField('الاسم',dIn('studio.name',b.studio.name))+dField('المدينة والدولة',dIn('studio.place',b.studio.place))+'</div>'+dField('التواصل (كل وسيلة في سطر)','<textarea data-dp="studio.contact" dir="ltr" rows="2">'+esc(b.studio.contact)+'</textarea>')+'</details>'+
      '<div class="dfoot"><button class="btn" type="button" data-ddefault title="يصبح هذا الإعداد لكل مستند جديد">احفظ الشروط كافتراضية</button><span class="sp"></span><button class="btn" type="button" data-dclose>إلغاء</button><button class="btn primary" type="button" data-dissue>'+(D.token?'تحديث المستند':'إصدار الرابط')+'</button></div></div>';
  }
  function dpath(obj,path,val){ var p=path.split('.'), o=obj; for(var i=0;i<p.length-1;i++){ o=o[p[i]]=o[p[i]]||{}; } o[p[p.length-1]]=val; }
  function closeDoc(){ var el=$('#dsheet'); if(el) el.remove(); document.documentElement.classList.remove('dlock'); var o=DED&&DED.o; DED=null; if(o&&TAB==='orders'){ renderOrders(); var dd=document.querySelector('[data-okey="'+o.key+'"]'); if(dd) dd.open=true; } }
  document.addEventListener('input',function(e){ var el=e.target; if(!DED||!el.closest('#dsheet')) return;
    if(el.hasAttribute('data-dsch')){ var sc=DED.b.schedule, i=+el.dataset.dsch; sc[i].pct=Math.max(0,Math.min(100,parseFloat(el.value)||0)); dSplit(sc,i); dSchRefresh(); dFollow(); return; }
    if(!el.dataset.dp) return;
    var v= el.type==='checkbox'? el.checked : el.hasAttribute('data-lines')? el.value.split('\n') : el.value; dpath(DED.b,el.dataset.dp,v);
    if(/^items\.|^discount|^cur/.test(el.dataset.dp)){ var b=DED.b, s=0; b.items.forEach(function(x){ s+=(+x.qty||1)*pnum(x.unit); }); var t=$('#dsheet .dtotal b'); if(t) t.textContent=pfmt(Math.max(0,s-pnum(b.discount)),b.cur||'$'); dSchRefresh(); }
    dFollow(); });
  document.addEventListener('change',function(e){ var el=e.target; if(!DED||!el.closest('#dsheet')) return;
    if(el.dataset.dpay){ var ids=(DED.b.payIds||[]).filter(function(x){ return x!==el.dataset.dpay; }); if(el.checked) ids.push(el.dataset.dpay); DED.b.payIds=ids; DED.b.payMethods=payText(DED.b); drawDoc(); return; }
    if(el.dataset.dp==='plan'||el.dataset.dp==='lang'||el.type==='checkbox'){ if(el.dataset.dp==='lang'){ var b=DED.b, L=b.dkind?dlistsD(b.dkind,el.value):dlists(el.value), was=el.value==='en'?'ar':'en'; b.includes=L.includes.slice(); b.excludes=L.excludes.slice();
        (b.schedule||[]).forEach(function(x){ var n=DSTAGES[was].indexOf(x.h), m=DSTAGEMORE[was].indexOf(x.h); if(n>=0) x.h=DSTAGES[el.value][n]; else if(m>=0) x.h=DSTAGEMORE[el.value][m]; });
        if(DED.type==='agreement') b.clauses=termsFor(b); } drawDoc(); return; }
    if(el.hasAttribute('data-dpkg')&&el.value!==''){ var p=C.packages.items[+el.value], lg=DED.b.lang, f=(p.features&&(p.features[lg]||p.features.ar))||[];
      DED.b.items.push({name:(p.name&&(p.name[lg]||p.name.ar))||'',desc:f.join(lg==='en'?' · ':' · '),qty:1,unit:+p.price||0}); drawDoc(); return; }
    if(el.hasAttribute('data-dfromq')){ var qd=DED.quotes.filter(function(x){return x.token===el.value})[0]; if(!qd) return; var keep=DED.b.v, ob=DED.b, nb=JSON.parse(JSON.stringify(qd.body)); nb.quoteNo=qd.no; nb.v=keep; if(ob.dkind){ ['dkind','schedule','warranty','testDays','includes','excludes'].forEach(function(f){ nb[f]=ob[f]; }); } nb.clauses=termsFor(nb); DED.b=nb; drawDoc(); toast('مُلئت الاتفاقية من العرض '+qd.no); } });
  document.addEventListener('click',function(e){ var b=e.target.closest('[data-dnew],[data-dedit],[data-dshare],[data-dclose],[data-ditemadd],[data-ditemx],[data-dcladd],[data-dclx],[data-dregen],[data-dissue],[data-ddefault],[data-dcopy],[data-dchat],[data-dkind],[data-dschadd],[data-dschx]'); if(!b) return;
    if(b.dataset.dnew||b.dataset.dedit){ var o=orderOf(b.dataset.dnew||b.dataset.dedit); if(!LIVE||o.demo){ toast('يعمل على الموقع المنشور',true); return; } openDoc(o,b.dataset.type,b.dataset.t||null,b.dataset.from||null); return; }
    if(b.dataset.dshare){ var o2=orderOf(b.dataset.dshare), s=(o2.docs||[]).filter(function(x){return x.token===b.dataset.t})[0]; if(!s) return;
      DED={o:o2,type:s.type,token:s.token,no:s.no,b:{lang:o2.lang==='en'?'en':'ar'},quotes:[],result:{url:docUrl(s.token,s.type),s:s,updated:false,share:true}}; drawDoc(); $('#dsheet .dok').textContent='رابط '+(s.type==='quote'?'عرض السعر':'الاتفاقية')+' '+s.no; return; }
    if(!DED) return; var B=DED.b;
    if(b.hasAttribute('data-dclose')){ closeDoc(); return; }
    if(b.hasAttribute('data-ditemadd')){ B.items.push({name:'',desc:'',qty:1,unit:0}); drawDoc(); return; }
    if(b.dataset.ditemx){ B.items.splice(+b.dataset.ditemx,1); drawDoc(); return; }
    if(b.hasAttribute('data-dcladd')){ B.clauses.push({h:'',p:''}); drawDoc(); return; }
    if(b.hasAttribute('data-dkind')){ var nk=b.dataset.dkind; if(nk===(B.dkind||'')) return;
      // a hand-edited agreement asks once before it is written again for the new kind
      if(JSON.stringify(B.clauses)!==JSON.stringify(termsFor(B))&&b.dataset.armed!=='1'){ b.dataset.armed='1'; var kn=$('#dsheet .dkn'); if(kn){ kn.textContent='عدّلت بنود هذه الاتفاقية. اضغط «'+b.textContent+'» مرة أخرى لكتابتها من جديد بهذا النوع، وتُحذف تعديلاتك'; kn.classList.add('warn'); } return; }
      var S2=dset();
      if(!nk){ ['dkind','schedule','warranty','testDays'].forEach(function(f){ delete B[f]; }); var L2=dlists(B.lang); B.includes=L2.includes.slice(); B.excludes=L2.excludes.slice(); B.days=S2.days; B.revisions=S2.revisions; }
      else if(B.dkind){ B.dkind=nk; var L3=dlistsD(nk,B.lang); B.includes=L3.includes.slice(); B.excludes=L3.excludes.slice(); }
      else dSeed(B,nk,false);
      B.clauses=termsFor(B); DED.gen=null; drawDoc(); return; }
    if(b.hasAttribute('data-dschadd')){ var sc=B.schedule, ln=B.lang==='en'?'en':'ar', name=DSTAGEMORE[ln].filter(function(n){ return !sc.some(function(x){ return x.h===n; }); })[0]||'';
      sc.splice(Math.max(1,sc.length-1),0,{h:name,pct:0}); dSplit(sc,0); drawDoc(); return; }
    if(b.dataset.dschx){ B.schedule.splice(+b.dataset.dschx,1); if(B.schedule.length===1) B.schedule[0].pct=100; else dSplit(B.schedule,0); drawDoc(); return; }
    if(b.dataset.dclx){ B.clauses.splice(+b.dataset.dclx,1); drawDoc(); return; }
    if(b.hasAttribute('data-dregen')){ if(b.dataset.armed!=='1'){ b.dataset.armed='1'; b.textContent='هل أنت متأكد؟ ستُحذف تعديلاتك على البنود'; return; } B.clauses=termsFor(B); drawDoc(); toast('وُلّدت البنود من الأرقام الحالية'); return; }
    if(b.hasAttribute('data-dcopy')){ var t=$('#dmsg'); try{ navigator.clipboard.writeText(t.value).then(function(){ toast('نُسخت الرسالة'); },function(){ t.select(); }); }catch(_){ t.select(); } return; }
    if(b.hasAttribute('data-dchat')){ sendMsg(DED.o.key,$('#dmsg').value,b); return; }
    if(b.hasAttribute('data-ddefault')){ P=P||{}; var d=P.docs=Object.assign({},P.docs);
      Object.assign(d,{studioName:B.studio.name,studioPlace:B.studio.place,studioContact:B.studio.contact,payIds:(B.payIds||[]).slice(),payOther:B.payOther||'',payMethods:payText(B)});
      if(B.dkind) d.digital={schedule:(B.schedule||[]).map(function(x){ return {h:x.h,pct:+x.pct}; }),rounds:+B.revisions,days:+B.days||0,warranty:+B.warranty||0,testDays:+B.testDays||7};
      else Object.assign(d,{days:+B.days,revisions:+B.revisions,valid:+B.valid||14,plan:B.plan,pct:+B.pct});
      if(B.v) Object.assign(d,B.dkind?{silenceDays:+B.v.silenceDays,jurisdiction:B.v.jurisdiction||''}:{approvalDays:+B.v.approvalDays,silenceDays:+B.v.silenceDays,archiveDays:+B.v.archiveDays,jurisdiction:B.v.jurisdiction||''});
      d.lists=Object.assign({},d.lists); d.lists[B.dkind?B.dkind+':'+B.lang:B.lang]={includes:(B.includes||[]).filter(Boolean),excludes:(B.excludes||[]).filter(Boolean)};
      b.disabled=true; fetch(API+'/private',{method:'PUT',headers:headers({'content-type':'application/json'}),body:JSON.stringify(P)}).then(function(r){ if(!r.ok) throw 0; PSAVED=JSON.stringify(P); toast('حُفظت إعدادات افتراضية لكل مستند جديد'); }).catch(function(){ toast('لم تُحفظ',true); }).then(function(){ b.disabled=false; }); return; }
    if(b.hasAttribute('data-dissue')){
      if(!String(B.title||'').trim()){ toast('اكتب عنوان المشروع',true); var ti=$('#dsheet [data-dp="title"]'); if(ti) ti.focus(); return; }
      B.items=B.items.filter(function(x){ return String(x.name||'').trim(); }); if(!B.items.length){ toast('أضف بنداً واحداً على الأقل',true); drawDoc(); return; }
      if(DED.type==='agreement') B.clauses=(B.clauses||[]).filter(function(c){ return String(c.h||'').trim()||String(c.p||'').trim(); });
      if(B.dkind&&DED.type==='agreement'){ if(dSum(B.schedule)!==100){ toast('مجموع جدول الدفعات يجب أن يكون 100%',true); return; } if(B.schedule.some(function(x){ return !String(x.h||'').trim()||!(+x.pct>0); })){ toast('اكتب لكل دفعة متى تُدفع ونسبتها',true); return; } }
      B.payMethods=payText(B); b.disabled=true; var wasToken=DED.token;
      api('/docs','POST',{action:'issue',key:DED.o.key,type:DED.type,token:DED.token,doc:B}).then(function(j){
        if(!j.ok) throw new Error(j.error||'fail');
        DED.o.docs=j.docs; DED.token=j.doc.token; DED.no=j.doc.no; DED.result={url:docUrl(j.doc.token,j.doc.type),s:j.docs.filter(function(x){return x.token===j.doc.token})[0],updated:!!wasToken}; drawDoc();
      }).catch(function(err){ b.disabled=false; toast(({title:'اكتب عنوان المشروع',items:'أضف بنداً واحداً على الأقل',clauses:'أضف بنداً واحداً على الأقل',locked:'وافق عليه العميل، فلا يمكن تعديله. أنشئ نسخة جديدة',schedule:'مجموع جدول الدفعات يجب أن يكون 100%'})[err.message]||'لم يُحفظ، حاول مرة أخرى',true); }); return; }
  });
  document.addEventListener('keydown',function(e){ if(e.key==='Escape'&&DED) closeDoc(); });
