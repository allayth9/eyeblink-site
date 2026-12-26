/* Eyeblink admin · digital projects (a client's site, store, platform or app, paid in installments) and what each invoice is for —
   loaded after the files before it; all of admin/js shares one scope */
  // DPV: the pane beside the invoices: {list:1}, or the form's state. DPN: a project saved from the invoice form, picked there once it is loaded
  var DPV=null, DPN='', BKC='', DORD=['الأولى','الثانية','الثالثة','الرابعة','الخامسة','السادسة','السابعة','الثامنة','التاسعة','العاشرة','الحادية عشرة','الثانية عشرة'];
  function dps(em){ return ((BILL&&BILL.dprojects)||[]).filter(function(p){ return !em||p.client_email===em; }); }
  function dpOf(id){ return id?dps().filter(function(p){ return p.id===id; })[0]:null; }
  function kdTag(k){ return '<span class="kd'+(k?' kdg':'')+'">'+(k?DKIND[k].ar:'محتوى')+'</span>'; }
  // an installment in words: its invoice's state, else the next one is ready to issue
  function dpSay(s,next){ return s.invoice?esc(BST[s.invoice.state]||s.invoice.state)+(Math.abs(s.invoice.total-s.amount)>.009?' · بمبلغ <bdi dir="ltr">'+esc(mny(s.invoice.total,s.invoice.currency))+'</bdi>':''):next?'جاهزة للإصدار':'لم تصدر بعد'; }
  function dpNext(p){ return p.stages.filter(function(s){ return !s.invoice; })[0]; }
  function dpCell(s,i){ return '<span>'+DORD[i]+' · <bdi dir="ltr">'+s.pct+'%</bdi><br><small>'+esc(s.label)+'</small></span>'; }
  function dpAmt(s,cur){ return '<b dir="ltr">'+esc(mny(s.amount,cur))+'</b>'; }

  /* ---- the invoice form: what it is for. Content is the form as it always was; a digital project fills the title, the line and the amount ---- */
  function dpForm(p,sid){ var n=dpNext(p), s=sid==='extra'?null:p.stages.filter(function(v){ return sid?v.id===sid:v===n; })[0];
    return {email:p.client_email,dp:p.id,ds:s?s.id:'extra',title:s?s.title:p.extraTitle,currency:p.currency,items:[{desc:s?s.line:'',qty:1,unit:s?s.amount:'',project:''}]}; }
  function bKind(f){ var box=f.querySelector('.bkind'), em=f.elements.email.value, id=BFORM&&BFORM.id, x=id&&BILL.invoices.filter(function(v){ return v.id===id; })[0];
    var p=dpOf(id?(x&&x.client_email===em?x.dproject_id:''):BFORM&&BFORM.dp); f._dn=p?p.name:''; f.querySelector('.bscope-f').hidden=!!p;
    if(id||!em||(BFORM&&BFORM.imported)){ box.innerHTML=''; return; }
    var btn=function(k,l,on){ return '<button type="button" data-bkd="'+esc(k)+'" aria-pressed="'+!!on+'">'+l+'</button>'; }, n=p&&dpNext(p);
    box.innerHTML='<div class="field"><label>هذه الفاتورة عن</label><div class="mseg dkseg" role="group" aria-label="هذه الفاتورة عن">'+btn('','المحتوى',!p)+dps(em).map(function(v){ return btn(v.id,esc(v.name),v===p); }).join('')+
        '<button type="button" data-dpnew="1">+ موقع أو تطبيق</button></div></div>'+
      (p?'<div class="field"><label>الدفعة</label><div class="inst">'+p.stages.map(function(s,i){ return s.invoice
          ?'<div class="r off"><span aria-hidden="true">'+(s.invoice.state==='paid'?'✓':'')+'</span>'+dpCell(s,i)+'<small>'+dpSay(s)+' · <bdi dir="ltr">'+esc(s.invoice.no)+'</bdi></small>'+dpAmt(s,p.currency)+'</div>'
          :'<label class="r'+(BFORM.ds===s.id?' on':'')+'"><input type="radio" name="bds" value="'+esc(s.id)+'"'+(BFORM.ds===s.id?' checked':'')+'>'+dpCell(s,i)+'<small>'+dpSay(s,s===n)+'</small>'+dpAmt(s,p.currency)+'</label>'; }).join('')+
        '<label class="r'+(BFORM.ds==='extra'?' on':'')+'"><input type="radio" name="bds" value="extra"'+(BFORM.ds==='extra'?' checked':'')+'><span>أعمال إضافية<br><small>خارج الدفعات المتفق عليها، بمبلغ تكتبه أنت</small></span><span></span><span></span></label></div></div>':''); }
  // in place, so the dates and the note already written stay; what was collected from the content work goes with the content
  function bKindPick(f,pid,sid){ var E=f.elements, p=dpOf(pid), auto=BFORM&&BFORM.dp?BFORM.title:null, cr=f.querySelector('.bcred');
    BFORM=p?dpForm(p,sid):{email:E.email.value}; if(cr) cr.remove();
    if(p){ E.title.value=BFORM.title; E.currency.value=p.currency; } else if(E.title.value===auto) E.title.value='';
    f.querySelector('.bgroups').innerHTML=''; bInit(f,null);
    var t=f.querySelector(sid?'[name=bds]:checked':'[data-bkd][aria-pressed=true]'); if(t) t.focus(); }

  /* ---- the invoice card: what it is for, and changing it (older invoices all count as content) ---- */
  function bKindLine(x){ var p=dpOf(x.dproject_id), s=p&&p.stages.filter(function(v){ return v.id===x.dstage_id; })[0], P=dps(x.client_email);
    if(BKC!==x.id) return '<div class="bkl"><span class="small muted">هذه الفاتورة عن</span>'+kdTag(p&&p.kind)+(p?'<span>'+esc(s?s.title:p.extraTitle)+'</span>':'')+(x.status==='cancelled'?'':'<button class="linkbtn small" type="button" data-bkc="'+esc(x.id)+'">تغيير</button>')+'</div>';
    var opt=function(v,l,on){ return '<option value="'+esc(v)+'"'+(on?' selected':'')+'>'+esc(l)+'</option>'; };
    return '<div class="bkl on"><select data-bks aria-label="هذه الفاتورة عن">'+opt('','المحتوى',!p)+P.map(function(v){ return v.stages.filter(function(w){ return !w.invoice||w.invoice.id===x.id; }).map(function(w){ return opt(v.id+'|'+w.id,w.title+' · \u2066'+mny(w.amount,v.currency)+'\u2069',w===s); }).join('')+opt(v.id+'|',v.extraTitle,v===p&&!s); }).join('')+'</select>'+
      '<button class="btn sm primary" type="button" data-bkok="'+esc(x.id)+'">حفظ</button><button class="btn sm" type="button" data-bkc="">إلغاء</button>'+(P.length?'':'<button class="btn sm" type="button" data-dpnew="'+esc(x.client_email)+'">سجّل المشروع أولاً</button>')+'</div>'; }

  /* ---- the projects: each with where its installments stand ---- */
  function dpName(em){ var L=BILL.clients||[], c=L.filter(function(v){ return v.email===em; })[0]; return c?clLabel(c,L):em; }
  function dpList(){ var L=dps();
    return '<div class="order item odetail"><div class="odh"><button class="btn sm oback" type="button" data-dpx>‹ كل الفواتير</button><b>المواقع والتطبيقات</b></div><div class="body dpl">'+
      '<p class="hint">سجّل المشروع مرة واحدة بقيمته ودفعاته، ثم أصدر فاتورة كل دفعة في وقتها.</p><div class="actions"><button class="btn sm primary" type="button" data-dpnew="">+ مشروع جديد</button></div>'+
      L.map(function(p){ var n=dpNext(p), done=p.stages.filter(function(s){ return s.invoice&&s.invoice.state==='paid'; }).length;
        return '<article class="dpc"><div class="dph">'+kdTag(p.kind)+'<b>'+esc(p.name)+'</b><small class="muted">'+esc(dpName(p.client_email))+'</small><span class="dpv" dir="ltr">'+esc(mny(p.value,p.currency))+'</span></div>'+
          '<div class="inst">'+p.stages.map(function(s,i){ return '<div class="r"><span aria-hidden="true">'+(s.invoice&&s.invoice.state==='paid'?'✓':'')+'</span>'+dpCell(s,i)+
            (s.invoice?'<small>'+dpSay(s)+' · <button class="linkbtn small" type="button" data-bopen="ws:'+esc(s.invoice.id)+'" dir="ltr">'+esc(s.invoice.no)+'</button></small>':'<button class="btn sm'+(s===n?' primary':'')+'" type="button" data-dpi="'+esc(s.id)+'" data-p="'+esc(p.id)+'">أصدر فاتورتها</button>')+dpAmt(s,p.currency)+'</div>'; }).join('')+'</div>'+
          '<div class="actions"><span class="small muted">'+(done===p.stages.length?'اكتملت الدفعات':'مدفوع '+done+' من '+p.stages.length)+(p.extras?' · أعمال إضافية: '+p.extras:'')+'</span><button class="btn sm" type="button" data-dpe="'+esc(p.id)+'">تعديل المشروع</button></div></article>'; }).join('')+
      (L.length?'':'<div class="empty small">لا توجد مشاريع رقمية بعد.</div>')+'</div></div>'; }

  /* ---- one project's form: its value and its installments. The agreement's own schedule rules (dSplit); an installment with an invoice is fixed ---- */
  function dpOpen(p,em,back){ var D=(dset().digital||{}).schedule, c=((BILL&&BILL.clients)||[]).filter(function(v){ return v.email===em; })[0], en=c&&c.lang==='en';
    DPV={id:p?p.id:'',email:p?p.client_email:em||'',kind:p?p.kind:'site',name:p?p.name:'',value:p?p.value:'',cur:p?p.currency:'$',extras:p?p.extras:0,back:back||'',
      sc:p?p.stages.map(function(s){ return {id:s.id,h:s.label,pct:s.pct,amount:s.amount,lock:!!s.invoice,inv:s.invoice}; }):!en&&D&&D.length?JSON.parse(JSON.stringify(D)):dStages(en?'en':'ar',DDIG.schedule)};
    dpWeigh(); BFORM=null; BOPEN=null; IMP=null; route(); renderBilling(); scrollTo(0,0); }
  // an installment holds an amount; its percentage is read from it. Fixed (lock: it has an invoice; fix: its amount was typed, or came with an
  // older invoice) keeps that amount, the others share the rest of the value by their weights, and the last of them takes the cents
  function dpFix(x){ return x.lock||x.fix; }
  function r2(n){ return Math.round(n*100)/100; }
  function dpTot(){ return r2(DPV.sc.reduce(function(a,x){ return a+(+x.amount||0); },0)); }
  function dpWeigh(){ var v=pnum(DPV.value); DPV.sc.forEach(function(x){ x.w=v?+x.amount||0:+x.pct||0; }); }
  function dpShare(from){ var S=DPV.sc, v=pnum(DPV.value), open=S.filter(function(x,i){ return i>from&&!dpFix(x); }), W=open.reduce(function(a,x){ return a+x.w; },0), left, got=0;
    if(!v){ S.forEach(function(x){ if(!dpFix(x)){ x.pct=x.w; x.amount=0; } }); return; }
    left=Math.max(0,r2(v-S.reduce(function(a,x){ return open.indexOf(x)<0?a+(+x.amount||0):a; },0)));
    open.forEach(function(x,i){ x.amount=i===open.length-1?r2(left-got):r2(W?left*x.w/W:left/open.length); got=r2(got+x.amount); });
    S.forEach(function(x){ x.pct=r2(x.amount/v*100); });
    var last=S.filter(function(x){ return !dpFix(x); }).pop(); if(last&&dpTot()===r2(v)) last.pct=r2(last.pct+100-dSum(S)); }
  // the percentages as typed or split, turned into amounts; an amount that already reads as its percentage stays to the cent
  function dpMoney(){ var S=DPV.sc, v=pnum(DPV.value), open=S.filter(function(x){ return !dpFix(x); }), last=open[open.length-1]; open.forEach(function(x){ if(!v||r2((+x.amount||0)/v*100)!==r2(+x.pct||0)) x.amount=r2(v*(+x.pct||0)/100); });
    if(last&&Math.abs(dSum(S)-100)<=.1) last.amount=r2(v-dpTot()+last.amount); dpWeigh(); }
  function dpSumHTML(){ var v=r2(pnum(DPV.value)), d=r2(v-dpTot()), ok=v?!d:Math.abs(dSum(DPV.sc)-100)<=.1;
    return '<span class="small dssum'+(ok?'':' bad')+'">المجموع <b dir="ltr">'+(ok?100:dSum(DPV.sc))+'%</b>'+(ok?'':' · '+(v?(d>0?'ينقص ':'يزيد ')+'<bdi dir="ltr">'+esc(mny(Math.abs(d),DPV.cur||'$'))+'</bdi> عن قيمة المشروع':'يجب أن يكون 100%'))+'</span>'; }
  function dpRowAmt(x){ return mny(+x.amount||0,DPV.cur||'$'); }
  // installments whose invoice was made before the project was written down: each can take one of the client's invoices
  function dpOld(){ return (BILL.invoices||[]).filter(function(x){ return x.client_email===DPV.email&&!x.dstage_id&&x.status!=='cancelled'&&x.status!=='refunded'&&x.currency===(DPV.cur||'$'); }); }
  function dpFree(){ DPV.sc.forEach(function(x){ if(x.link){ delete x.link; delete x.fix; } }); }
  function dpTie(x,v){ if(v){ x.link=v.id; x.fix=1; x.amount=v.total; } else { delete x.link; delete x.fix; } dpShare(-1); }
  function dpLinks(){ var V=DPV, open=V.sc.filter(function(x){ return !x.lock; }), C=dpOld();
    if(!C.length||!open.length) return '';
    return '<div class="field"><label>دفعات وصلت قبل اليوم</label><div class="inst">'+V.sc.map(function(x,i){ if(x.lock) return '';
      var L=C.filter(function(v){ return v.id===x.link||!V.sc.some(function(y){ return y.link===v.id; }); });
      return '<div class="r'+(x.link?' on':'')+'"><input type="checkbox" data-dpk="'+i+'"'+(x.link?' checked':L.length?'':' disabled')+' aria-label="للدفعة '+DORD[i]+' فاتورة موجودة"><span>'+DORD[i]+' · <bdi dir="ltr">'+x.pct+'%</bdi>'+(x.link?'<br><small>فاتورتها موجودة، وتأخذ الدفعة مبلغها</small>':'')+'</span>'+
        (x.link?'<select data-dpl="'+i+'" aria-label="فاتورة الدفعة '+DORD[i]+'">'+L.map(function(v){ return '<option value="'+esc(v.id)+'"'+(v.id===x.link?' selected':'')+'>'+esc(v.no+' · '+mny(v.total,v.currency))+'</option>'; }).join('')+'</select>':'<span></span>')+'<b dir="ltr">'+esc(dpRowAmt(x))+'</b></div>'; }).join('')+'</div></div>'; }
  function dpEdit(){ var V=DPV, cl=BILL.clients||[], held=V.sc.some(function(x){ return x.lock; });
    return '<div class="order item odetail"><div class="odh"><button class="btn sm oback" type="button" data-dpx>‹ '+(V.back?'الفاتورة':'المشاريع')+'</button><b>'+(V.id?'تعديل المشروع':'مشروع جديد')+'</b>'+(V.email?'<span class="muted small">'+esc(dpName(V.email))+'</span>':'')+'</div><div class="body"><form class="dpf" novalidate>'+
      (V.id?'':'<div class="field"><label>العميل</label><select data-dpc><option value="">اختر العميل</option>'+cl.map(function(c){ return '<option value="'+esc(c.email)+'"'+(c.email===V.email?' selected':'')+'>'+esc(clLabel(c,cl))+'</option>'; }).join('')+'</select></div>')+
      '<div class="field"><label>النوع</label><div class="mseg" role="group" aria-label="النوع">'+Object.keys(DKIND).map(function(k){ return '<button type="button" data-dpt="'+k+'" aria-pressed="'+(V.kind===k)+'">'+DKIND[k].ar+'</button>'; }).join('')+'</div></div>'+
      '<div class="row"><div class="field"><label>الاسم</label><input data-dpv="name" dir="auto" maxlength="80" value="'+esc(V.name)+'" placeholder="مثلاً: '+DKIND[V.kind].ar+' الشركة"></div><div class="field"><label>القيمة المتفق عليها</label><input data-dpv="value" type="number" min="0" step="any" dir="ltr" value="'+esc(V.value)+'"></div>'+
        '<div class="field"><label>العملة</label><input data-dpv="cur" dir="ltr" maxlength="8" value="'+esc(V.cur)+'"'+(held?' disabled':'')+'></div></div>'+
      '<div class="field"><label>جدول الدفعات</label><div class="ditems dsch"><div class="dih"><span>المرحلة</span><span>النسبة %</span><span>المبلغ</span><span></span></div>'+
        V.sc.map(function(x,i){ return x.lock?'<div class="dirow dpk"><span class="dpn">'+esc(x.h)+'<small>'+dpSay({invoice:x.inv,amount:x.amount})+' · <bdi dir="ltr">'+esc(x.inv.no)+'</bdi></small></span><span class="dpp" dir="ltr">'+x.pct+'%</span><b class="dsamt" dir="ltr">'+esc(dpRowAmt(x))+'</b><span></span></div>'
          :'<div class="dirow"><input class="dpn" data-dph="'+i+'" dir="auto" maxlength="140" value="'+esc(x.h)+'" placeholder="متى تُدفع، مثال: عند اعتماد التصميم" aria-label="مرحلة الدفعة '+DORD[i]+'"><input data-dpp="'+i+'" type="number" min="0" max="100" step="any" value="'+esc(x.pct)+'" dir="ltr" aria-label="نسبة الدفعة '+DORD[i]+'"'+(x.link?' disabled':'')+'><input class="dsa" data-dpa="'+i+'" type="number" min="0" step="any" value="'+esc(x.amount||'')+'" placeholder="0" dir="ltr" aria-label="مبلغ الدفعة '+DORD[i]+'"'+(x.link?' disabled':'')+'>'+(V.sc.length>1?'<button class="btn sm" type="button" data-dpdel="'+i+'" aria-label="حذف الدفعة '+DORD[i]+'">×</button>':'<span></span>')+'</div>'; }).join('')+
        '<div class="actions">'+(V.sc.length<DORD.length?'<button class="btn sm" type="button" data-dpadd>+ دفعة</button>':'')+'<span class="dps">'+dpSumHTML()+'</span></div>'+
        '<p class="small muted dsnote">'+(held?'الدفعة التي صدرت فاتورتها ثابتة، والباقي يتوزّع على ما بعدها.':'اكتب نسبة أي دفعة أو مبلغها، ويتوزّع الباقي على ما بعدها.')+'</p></div></div>'+
      '<div class="dplk">'+dpLinks()+'</div>'+
      '<div class="actions"><button class="btn primary sm" type="submit">احفظ المشروع</button><button class="btn sm" type="button" data-dpx>إلغاء</button>'+(V.id&&!held&&!V.extras?'<button class="btn sm danger" type="button" data-dprm>حذف المشروع</button>':'')+'</div></form></div></div>'; }
  function dpPane(){ return DPV.list?dpList():dpEdit(); }
  // the numbers follow what is typed, without redrawing the field being typed in
  function dpSync(){ var f=document.querySelector('.dpf'); if(!f) return; var A=document.activeElement, am=f.querySelectorAll('.dpk .dsamt'), pp=f.querySelectorAll('.dpk .dpp'), h=0;
    DPV.sc.forEach(function(x,i){ if(x.lock){ am[h].textContent=dpRowAmt(x); pp[h++].textContent=x.pct+'%'; return; }
      [['p',x.pct],['a',x.amount||'']].forEach(function(k){ var n=f.querySelector('[data-dp'+k[0]+'="'+i+'"]'); if(n!==A) n.value=k[1]; n.disabled=!!x.link; }); });
    f.querySelector('.dps').innerHTML=dpSumHTML(); f.querySelector('.dplk').innerHTML=dpLinks(); }
  document.addEventListener('input',function(e){ var t=e.target; if(TAB!=='billing'||!DPV||!t.closest('.dpf')) return;
    if(t.dataset.dpv){ DPV[t.dataset.dpv]=t.value; if(t.dataset.dpv==='cur') dpFree(); if(t.dataset.dpv!=='name'){ dpShare(-1); dpSync(); } return; }
    if(t.dataset.dph){ DPV.sc[+t.dataset.dph].h=t.value; return; }
    if(t.dataset.dpp){ var i=+t.dataset.dpp; delete DPV.sc[i].fix; DPV.sc[i].pct=Math.max(0,Math.min(100,parseFloat(t.value)||0)); dSplit(DPV.sc,i); dpMoney(); dpSync(); return; }
    if(t.dataset.dpa){ var k=+t.dataset.dpa, y=DPV.sc[k]; if(t.value) y.fix=1; else delete y.fix; y.amount=r2(Math.max(0,parseFloat(t.value)||0)); dpShare(k); dpSync(); } });
  document.addEventListener('change',function(e){ var t=e.target; if(TAB!=='billing') return;
    if(t.name==='bds'){ bKindPick(t.closest('.bform'),BFORM.dp,t.value); return; }
    if(!DPV||!t.closest('.dpf')) return;
    if(t.hasAttribute('data-dpc')){ DPV.email=t.value; dpFree(); dpShare(-1); renderBilling(); return; }
    if(t.dataset.dpk){ dpTie(DPV.sc[+t.dataset.dpk],t.checked&&dpOld().filter(function(v){ return !DPV.sc.some(function(y){ return y.link===v.id; }); })[0]);
      dpSync(); var c=document.querySelector('[data-dpk="'+t.dataset.dpk+'"]'); if(c) c.focus(); return; }
    if(t.dataset.dpl){ var k=t.dataset.dpl; dpTie(DPV.sc[+k],dpOld().filter(function(v){ return v.id===t.value; })[0]); dpSync(); var s=document.querySelector('[data-dpl="'+k+'"]'); if(s) s.focus(); } });
  document.addEventListener('submit',function(e){ var f=e.target; if(!f.classList||!f.classList.contains('dpf')) return; e.preventDefault(); var V=DPV;
    if(!V.email){ f.querySelector('[data-dpc]').focus(); toast('اختر العميل',true); return; }
    bpost({action:'dprojectSave',id:V.id||undefined,email:V.email,kind:V.kind,name:V.name,value:V.value,currency:V.cur,schedule:V.sc.map(function(x){ return {id:x.id,label:x.h,amount:x.amount,link:x.link}; })},f.querySelector('[type=submit]'),'حُفظ المشروع')
      .then(function(j){ if(!j.ok) return; if(V.back){ DPN=j.id; DPV=null; } else DPV={list:1}; }); });
  document.addEventListener('click',function(e){ if(TAB!=='billing') return; var b=e.target.closest('button'); if(!b) return; var D=b.dataset;
    if(D.bkd!==undefined){ bKindPick(b.closest('.bform'),D.bkd); return; }
    if(b.hasAttribute('data-dps')){ DPV={list:1}; BFORM=null; BOPEN=null; IMP=null; route(); renderBilling(); scrollTo(0,0); return; }
    if(D.dpnew!==undefined){ var f=D.dpnew==='1'&&b.closest('.bform'); dpOpen(null,f?f.elements.email.value:D.dpnew,f?1:''); return; }
    if(D.dpe){ dpOpen(dpOf(D.dpe)); return; }
    if(D.dpi){ BFORM=dpForm(dpOf(D.p),D.dpi); BOPEN=null; renderBilling(); scrollTo(0,0); return; }
    if(b.hasAttribute('data-dpx')){ if(DPV.list) DPV=null; else if(DPV.back){ BFORM={email:DPV.email}; DPV=null; } else DPV={list:1}; renderBilling(); return; }
    if(D.dpt){ DPV.kind=D.dpt; renderBilling(); var t=document.querySelector('[data-dpt="'+D.dpt+'"]'); if(t) t.focus(); return; }
    if(b.hasAttribute('data-dpadd')){ var S=DPV.sc, used=S.map(function(x){ return x.h; }), last=S.reduce(function(a,x,i){ return dpFix(x)?i+1:a; },0);
      S.splice(Math.max(1,last,S.length-1),0,{h:DSTAGEMORE.ar.filter(function(n){ return used.indexOf(n)<0; })[0]||'',pct:0}); dSplit(S,0); dpMoney(); renderBilling(); return; }
    if(D.dpdel){ var L=DPV.sc; L.splice(+D.dpdel,1); if(L.length===1&&!dpFix(L[0])) L[0].pct=100; else dSplit(L,0); dpMoney(); renderBilling(); return; }
    if(b.hasAttribute('data-dprm')){ if(D.armed!=='1'){ D.armed='1'; b.textContent='متأكد؟ اضغط مرة أخرى'; return; } bpost({action:'dprojectDelete',id:DPV.id},b,'حُذف المشروع').then(function(j){ if(j.ok) DPV={list:1}; }); return; }
    if(D.bkc!==undefined){ BKC=D.bkc; renderBilling(); return; }
    if(D.bkok){ var v=b.closest('.bkl').querySelector('[data-bks]').value.split('|'); bpost({action:'invoiceKind',id:D.bkok,dproject:v[0]||undefined,dstage:v[1]||undefined},b,'حُدّث نوع الفاتورة، بلا رسالة للعميل').then(function(j){ if(j.ok) BKC=''; }); } });
