/* Eyeblink admin · billing — loaded after the files before it; all of admin/js shares one scope */
  /* ---------------- billing: workspace invoices (six statuses) + order payments, one list ---------------- */
  var BILL=null, BF={status:'',source:'',client:'',kind:''}, BOPEN=null, BFORM=null, BPREV={};
  var BST={pending:'بانتظار الدفع',partial:'مدفوعة جزئياً',paid:'مدفوعة',overdue:'متأخرة',cancelled:'ملغاة',refunded:'مستردة',draft:'مسودة'};
  var CURS=['$','€','£','SAR','AED','OMR','QAR','KWD','BHD','JOD','EGP','TRY','SYP'];
  function nn(v){ var n=parseFloat(String(v==null?'':v).replace(/,/g,'').replace(/[^0-9.\-]/g,'')); return isFinite(n)?n:0; }
  function mny(n,c){ var a=Math.abs(+n||0), v=(Math.round(a*100)/100).toFixed(a%1?2:0); return ((+n||0)<0?'−':'')+(c==='$'||c==='€'||c==='£'?c+v:v+' '+c); }
  function loadBilling(){ if(!LIVE){ BILL={err:'live'}; if(TAB==='billing') renderBilling(); return; }
    fetch(API+'/work?admin=1&view=billing',{headers:headers({}),cache:'no-store'}).then(function(r){ return r.json(); }).then(function(j){ BILL=j.ok?j:{err:j.error||'fail'}; renderTabs(); if(TAB==='billing') renderBilling(); })
      .catch(function(){ BILL={err:'net'}; if(TAB==='billing') renderBilling(); }); }
  function bpost(body,btn,ok){ if(btn) btn.disabled=true; if(NEXT_NOTIFY){ body.notify=NEXT_NOTIFY; ok=sndSay(NEXT_NOTIFY,ok); }   // the send sheet's choice
    return fetch(API+'/work',{method:'POST',headers:headers({'content-type':'application/json'}),body:JSON.stringify(body)}).then(function(r){ return r.json().then(function(j){ j._s=r.status; return j; }); })
      .then(function(j){ if(btn) btn.disabled=false; if(j.ok){ if(ok) toast(ok); BPREV={}; loadBilling(); } else toast(({items:'أضف بنداً واحداً على الأقل','no account':'لا يوجد حساب بهذا البريد',project:'المشروع لا يخص هذا العميل',due:'تاريخ الاستحقاق قبل تاريخ الإصدار','too much':'المبلغ أكبر من المتبقي',amount:'اكتب مبلغاً صحيحاً',paid:'لا يمكن إلغاء فاتورة عليها دفعات — استخدم الاسترداد',state:'لا يمكن تنفيذ ذلك في حالتها الحالية','below paid':'الإجمالي أقل من المدفوع',sent:'لا يمكن حذف فاتورة أُرسلت أو عليها دفعات',
        'stage taken':'لهذه الدفعة فاتورة قائمة. ألغِها أولاً أو اختر دفعة أخرى',dproject:'المشروع الرقمي لم يعد موجوداً',dfields:'اكتب اسم المشروع والقيمة المتفق عليها',schedule:'أكمل جدول الدفعات: لكل دفعة مرحلتها ومبلغها، والمجموع يساوي قيمة المشروع','stage used':'لا تُحذف دفعة صدرت فاتورتها','below invoiced':'القيمة أقل من الدفعات التي صدرت فواتيرها',link:'الفاتورة المختارة مرتبطة بدفعة أخرى','content work':'تشمل هذه الفاتورة أعمال محتوى، فتبقى فاتورة محتوى','stage amount':'مبلغ الفاتورة يختلف عن مبلغ هذه الدفعة. افتح «تعديل المشروع» واربطها من هناك',dcur:'عملة الفاتورة تختلف عن عملة المشروع','project used':'لهذا المشروع فواتير قائمة، فلا يُحذف'})[j.error]||'تعذّر التنفيذ',true); return j; })
      .catch(function(){ if(btn) btn.disabled=false; toast('تعذّر التنفيذ',true); return {ok:false}; }); }
  // the order flow keeps its own invoices; here we only read where each order stands
  function orderTotal(o){ return nn(o.price)||(o.items||[]).reduce(function(a,x){ return a+nn(x.unit)*(nn(x.qty)||1); },0)||nn(o.total); }
  function orderBills(){ return ORDERS.filter(function(o){ return !o.demo; }).map(function(o){
      var c=o.cur||(String(o.price||o.total||'').match(/[^\d\s.,]+/)||['$'])[0], t=orderTotal(o), dep=o.deposit&&o.deposit.paid?nn(o.deposit.amount):0, fin=o.invoice?nn(o.invoice.amount):0, paid=o.paid?Math.max(t,dep+fin):dep+fin;
      var st=o.status==='cancelled'?'cancelled':o.paid?'paid':dep>0?'partial':(o.payInfo||o.status==='awaiting-payment')?'pending':null; if(!st||(st==='cancelled'&&!paid&&!o.payInfo)) return null;
      var pays=[]; if(dep) pays.push({amount:dep,date:o.deposit.at}); if(fin) pays.push({amount:fin,date:o.invoice.at}); else if(o.paid&&!dep) pays.push({amount:t,date:o.updatedAt||o.createdAt});
      return {src:'order',kind:dkindOf(o),id:o.code,code:o.code,no:[o.deposit&&o.deposit.invoice&&o.deposit.invoice.no,o.invoice&&o.invoice.no].filter(Boolean).join(' · ')||'—',name:o.name,email:o.email,title:o.packageName||o.package||'',
        issue:((o.payInfo&&o.payInfo.at)||o.createdAt||'').slice(0,10),due:null,total:t,paid:paid,balance:st==='cancelled'?0:Math.max(0,t-paid),currency:c,state:st,payments:pays}; }).filter(Boolean); }
  function billRows(){ var B=BILL||{}, names={}; (B.clients||[]).forEach(function(c){ names[c.email]=c.name; }); (USERS||[]).forEach(function(u){ names[u.email]=names[u.email]||u.name; });
    var ws=(B.invoices||[]).map(function(x){ return {src:'ws',kind:(dpOf(x.dproject_id)||{}).kind||'',id:x.id,no:x.no,name:names[x.client_email]||x.client_email,email:x.client_email,title:[x.title,x.period].filter(Boolean).join(' · '),project:x.project_name,issue:x.issue_date,due:x.due_date,total:x.total,paid:x.paid,balance:x.balance,currency:x.currency,state:x.sent_at?x.state:'draft',x:x,payments:x.payments}; });
    var dk=function(r){ return (r.payments||[]).reduce(function(m,p){ var d=String(p.date||p.at||'').slice(0,10); return d>m?d:m; },'')||r.issue||''; };
    return ws.concat(orderBills()).sort(function(a,b){ return dk(b)<dk(a)?-1:dk(b)>dk(a)?1:0; }); }
  function bform(x){ var B=BILL, cl=B.clients||[], f=BFORM||{}, it=(x&&x.items)||f.items||[{desc:'',qty:1,unit:''}], em=(x&&x.client_email)||f.email||'';
    var td=B.today, due=(x&&x.due_date)||f.due||new Date(Date.now()+7*864e5).toISOString().slice(0,10), imp=!x&&f.imported, rc=!x&&f.received;
    return '<form class="bform" data-bid="'+esc(x?x.id:'')+'" novalidate>'+(x?(function(){ var m=/^INV-(\d{4})-0*(\d+)$/.exec(x.no||''), yr=m?m[1]:String(x.issue_date||'').slice(0,4)||new Date().getFullYear(), n=m?m[2]:((/(\d+)\s*$/.exec(x.no||'')||[])[1]||'');
      return '<div class="row"><div class="field"><label>رقم الفاتورة</label><div class="bno" dir="ltr"><span>INV-'+esc(yr)+'-</span><input name="no" type="number" min="1" step="1" inputmode="numeric" data-yr="'+esc(yr)+'" value="'+esc(n)+'" aria-label="رقم الفاتورة"></div>'+(m?'':'<p class="hint">الرقم الحالي '+esc(x.no)+'. عند الحفظ يصبح بالصيغة المعتادة</p>')+'</div></div>'; })():'')+'<div class="row"><div class="field"><label>العميل</label><select name="email">'+(cl.length?'':'<option value="">لا يوجد عملاء متعاقدون</option>')+cl.map(function(c){ return '<option value="'+esc(c.email)+'"'+(c.email===em?' selected':'')+'>'+esc(clLabel(c,cl))+'</option>'; }).join('')+(em&&!cl.some(function(c){return c.email===em})?'<option value="'+esc(em)+'" selected>'+esc(em)+'</option>':'')+'</select></div>'+
      '<div class="field bscope-f"><label>ما تشمله الفاتورة</label><div class="bscope" role="group" aria-label="ما تشمله الفاتورة"></div></div></div><div class="bkind"></div><div class="bagree"></div>'+
      '<div class="row"><div class="field"><label>العنوان</label><input name="title" dir="auto" value="'+esc(x?x.title:(f.title||''))+'" placeholder="مثلاً: باقة المحتوى الشهرية"></div><div class="field"><label>الفترة (اختياري)</label><input name="period" dir="auto" value="'+esc(x?x.period:'')+'" placeholder="نوفمبر 2026"></div>'+
        '<div class="field"><label>العملة</label><input name="currency" dir="ltr" list="bcurs" value="'+esc(x?x.currency:(f.currency||'$'))+'"><datalist id="bcurs">'+CURS.map(function(c){ return '<option value="'+c+'">'; }).join('')+'</datalist></div></div>'+
      (imp?impStrip(f):'')+'<div class="small muted">البنود</div><div class="bgroups"></div>'+
      (!x&&f.credit>0?'<div class="field bcred"><label>يُخصم من الرصيد المقدّم</label><input name="credit" type="number" min="0" step="any" dir="ltr" value="'+esc(f.credit)+'"><p class="hint">يُسجَّل دفعةً على الفاتورة، ويقلّ رصيد العميل بقدره.</p></div>':'')+
      '<div class="row"><div class="field"><label>خصم</label><input name="discount" type="number" min="0" step="any" value="'+esc(x&&x.discount?x.discount:'')+'"></div><div class="field"><label>تاريخ الإصدار</label><input name="issue" type="date" value="'+esc(x?x.issue_date:(f.issue||td))+'"></div><div class="field"><label>تاريخ الاستحقاق</label><input name="due" type="date" value="'+esc(due)+'"></div></div>'+
      '<div class="field"><label>ملاحظة على الفاتورة (اختياري)</label><textarea name="note" dir="auto">'+esc(x?x.note:'')+'</textarea></div>'+
      (x?'':'<div class="brcv"><label class="check"><input type="checkbox" name="rcv"'+(rc?' checked':'')+'> الدفعة وصلت (تُنشأ الفاتورة مدفوعة)</label><div class="row"'+(rc?'':' hidden')+'><div class="field"><label>تاريخ الوصول</label><input name="rdate" type="date" value="'+esc(rc&&rc.date||td)+'"></div><div class="field"><label>الطريقة</label><select name="rmeth">'+payOpts(rc&&rc.method)+'</select></div></div></div>')+
      '<div class="actions"><b class="btot">—</b><label class="check"'+(imp?' hidden':'')+'><input type="checkbox" name="send"'+(x&&x.sent_at||imp?'':' checked')+'> '+(x&&x.sent_at?'أعد إرسالها للعميل بعد الحفظ':'أرسلها للعميل الآن (بريد + إشعار)')+'</label><button class="btn primary sm" type="submit">'+(x?'حفظ الفاتورة':'إنشاء الفاتورة')+'</button><button class="btn sm" type="button" data-bx>إلغاء</button></div></form>'; }
  /* what the invoice covers: one project, several, all of them, or general lines; each group holds its own lines */
  // the group of lines without a project: «الباقة الشهرية» when it holds package lines, «بنود أخرى» otherwise
  function noProj(f){ var g=f.querySelector('.bgrp[data-proj=""]'); if(!g) return 'بنود أخرى'; var r=[].filter.call(g.querySelectorAll('.bitem'),function(x){ return x.children[0].value.trim(); }), p=r.filter(function(x){ return x.dataset.grp==='pkg'; }).length;
    var l=f._dn||(p&&p===r.length?'الباقة':p?'الباقة وبنود أخرى':'بنود أخرى'), h=g.querySelector('.bgh b'); if(h) h.textContent=l; return l; }
  function bPN(f){ var em=f.elements.email.value; return (BILL.projects||[]).filter(function(p){ return p.client_email===em&&p.status!=='archived'; }); }
  function bRow(i){ var d=document.createElement('div'); d.className='bitem'; i=i||{}; if(i.group) d.dataset.grp=i.group;
    d.innerHTML='<input name="desc" dir="auto" placeholder="البيان" value="'+esc(i.desc||'')+'"><input name="qty" type="number" min="0" step="any" placeholder="الكمية" value="'+esc(i.qty||1)+'"><input name="unit" type="number" min="0" step="any" placeholder="سعر الوحدة" value="'+esc(i.unit===''||i.unit==null?'':i.unit)+'"><button type="button" class="linkbtn" data-brm aria-label="حذف البند">×</button>'; return d; }
  function bInit(f,x){ bKind(f); var P=bPN(f), ids={}, s=null; P.forEach(function(p){ ids[p.id]=1; }); try{ s=x&&x.scope?JSON.parse(x.scope):null; }catch(_){}
    var it=((x&&x.items)||(!x&&BFORM&&BFORM.items)||[]).map(function(i){ var k=i.project||(x&&x.project_id&&!(x.items||[]).some(function(y){ return y.project; })?x.project_id:''); return {desc:i.desc,qty:i.qty,unit:i.unit,project:ids[k]?k:'',group:i.group}; });
    f._sc={all:s==='all',keys:{}}; it.forEach(function(i){ f._sc.keys[i.project]=1; });
    if(!it.length){ var pj=(BFORM&&BFORM.project&&ids[BFORM.project])?BFORM.project:(P.length===1?P[0].id:''); f._sc.keys[pj]=1; }
    f._init=it; f.querySelector('.bgroups').innerHTML=''; bGroups(f,true); bAgree(f,x); }
  // what this client agreed to, per project: a monthly package or a price per unit; one click fills this month's invoice from it
  /* ---- billing from the work itself: everything this client owes that no invoice covers yet (package months, what went past them,
     extras they approved, work outside the package), what is still in progress, and their prepaid credit. Tick, then put it on the invoice:
     the tasks and months it covers can never be billed twice. ---- */
  // how a payment arrived: the site's payment methods, with a bank transfer always among them (no vague «other»); nothing is picked for the
  // studio (26 Dec: the list opened on its first line, so a bank transfer was saved as PayPal)
  function payOpts(sel){ var L=(typeof payList==='function'?payList():[]).map(function(m){ return m.name; }); if(!L.some(function(n){ return /بنك|bank/i.test(n); })) L.push('تحويل بنكي');
    var pick=sel?L.filter(function(n){ return n===sel; })[0]||L.filter(function(n){ return /بنك|bank|تحويل|transfer/i.test(sel)&&/بنك|bank/i.test(n); })[0]:'';   // the method as read, matched to the site's list
    return (pick?'':'<option value="" selected disabled>اختر الطريقة</option>')+L.map(function(n){ return '<option'+(n===pick?' selected':'')+'>'+esc(n)+'</option>'; }).join(''); }
  function noMeth(s){ if(!s||s.value) return false; s.focus(); toast('اختر طريقة الدفع',true); return true; }
  var BPE='';   // the payment being corrected, 'invoice:index'
  function bPayEdit(x,p,i){ return '<div class="bpay bpe"><div class="row"><div class="field"><select data-emeth aria-label="طريقة الدفع">'+payOpts(p.method)+'</select></div><div class="field"><input data-edate type="date" value="'+esc(p.date||'')+'" aria-label="تاريخ الدفعة"></div><div class="field"><input data-enote dir="auto" placeholder="ملاحظة (اختياري)" value="'+esc(p.note||'')+'"></div>'+
    '</div><div class="actions"><button class="btn sm primary" type="button" data-bpes="'+esc(x.id)+'" data-i="'+i+'">حفظ</button><button class="btn sm" type="button" data-bpe="">إلغاء</button></div></div>'; }
  /* ---- past invoices from PDF: upload, read, review beside the original, save with its own number (no message to the client) ---- */
  var IMP=null, IMPST={read:['جارٍ القراءة','n'],ready:['جاهزة للمراجعة','ok'],warn:['حقل يحتاج انتباهك','w'],hand:['لا نص فيها: عبّئها من الأصل','w'],saved:['حُفظت','ok'],err:['تعذّر رفع الملف','w']};
  function impPanel(){ var cl=(BILL.clients||[]);
    return '<div class="order item odetail"><div class="odh"><button class="btn sm oback" type="button" data-bimx>‹ كل الفواتير</button><b>استيراد فواتير سابقة</b></div><div class="body bimpp">'+
      '<p class="hint">فواتير أرسلتها سابقاً بصيغة PDF. تُقرأ كل فاتورة، فتراجعها بجانب أصلها وتحفظها برقمها الأصلي ومدفوعةً بتاريخها. لا يصل العميلَ إشعار، ويجدها في مساحة عمله مع الملف الأصلي.</p>'+
      '<div class="field"><label>العميل</label><select data-impc><option value="">اختر العميل</option>'+cl.map(function(c){ return '<option value="'+esc(c.email)+'"'+(IMP.email===c.email?' selected':'')+'>'+esc(clLabel(c,cl))+'</option>'; }).join('')+'</select></div>'+
      '<label class="bdrop'+(IMP.email?'':' off')+'"><input type="file" accept="application/pdf" multiple data-impf'+(IMP.email?'':' disabled')+'><b>اختر ملفات PDF أو اسحبها هنا</b><small>'+(IMP.email?'أكثر من ملف في آن واحد، حتى 10MB للملف':'اختر العميل أولاً')+'</small></label>'+
      (IMP.files.length?'<div class="bimq">'+IMP.files.map(function(x,i){ var s=IMPST[x.st]||IMPST.read;
        return '<div class="bimi"><span>'+esc(x.name)+'</span><small dir="ltr">'+esc(x.fields&&x.fields.no||'')+'</small><span class="tag '+(s[1]==='ok'?'ok':s[1]==='w'?'warn':'')+'">'+esc(s[0])+'</span>'+
          (x.key&&x.st!=='saved'?'<button class="btn sm primary" type="button" data-bimr="'+i+'">راجِع</button>':'')+'</div>'; }).join('')+'</div>':'')+'</div></div>'; }
  function impRead(files){ [].forEach.call(files,function(fl){ var x={name:fl.name,st:'read'}; IMP.files.push(x); renderBilling();
      if(fl.size>10*1024*1024||!/pdf$/i.test(fl.type||fl.name)){ x.st='err'; renderBilling(); return; }
      var r=new FileReader(); r.onload=function(){ var b64=String(r.result).split(',')[1]||'';
        fetch(API+'/work',{method:'POST',headers:headers({'content-type':'application/json'}),body:JSON.stringify({action:'invoiceImportRead',name:fl.name,data:b64})}).then(function(q){ return q.json(); }).then(function(j){
          if(!j.ok){ x.st='err'; } else { x.key=j.key; x.fields=j.fields||null; x.st=!j.text?'hand':!j.fields?'hand':(j.fields.unsure||[]).length?'warn':'ready'; } if(IMP&&TAB==='billing') renderBilling(); }).catch(function(){ x.st='err'; renderBilling(); }); };
      r.readAsDataURL(fl); }); }
  // the invoice form, filled from what was read
  function impReview(i){ var x=IMP.files[i], F=x.fields||{}, paid=F.paid!==false&&!!F.total;
    BFORM={email:IMP.email,items:(F.items&&F.items.length?F.items:[{desc:'',qty:1,unit:''}]).map(function(t){ return {desc:t.desc,qty:t.qty,unit:t.unit,project:''}; }),title:'',currency:F.currency||'$',
      issue:F.issue_date||'',due:F.issue_date||'',imported:{key:x.key,no:F.no||'',i:i,total:F.total||'',unsure:F.unsure||[],text:x.st!=='hand'},received:paid?{date:F.paid_date||F.issue_date||'',method:F.method||''}:null};
    BOPEN=null; renderBilling(); scrollTo(0,0); }
  function impStrip(f){ var m=f.imported, U=m.unsure||[], w=function(k){ return U.indexOf(k)>=0?' warn':''; };
    return '<div class="bimp"><iframe class="bimpdf" title="الفاتورة الأصلية" src="'+API+'/work?admin=1&importPdf='+encodeURIComponent(m.key)+'"></iframe><div class="bimpf">'+
      (m.text?'':'<p class="hint bwarn">تعذّرت قراءة هذا الملف آلياً (صورة بلا نص). عبّئ الحقول من الأصل بجانبك.</p>')+
      '<div class="row"><div class="field"><label>الرقم الأصلي</label><input name="ino" dir="ltr" class="'+w('no')+'" value="'+esc(m.no)+'" required></div><div class="field"><label>الإجمالي في الأصل</label><input name="itot" type="number" step="any" dir="ltr" class="'+w('total')+'" value="'+esc(m.total)+'"></div></div>'+
      '<p class="hint">تُحفظ بالرقم الأصلي ليطابق ما لدى العميل، ولا يصله إشعار. يجب أن يساوي مجموعُ البنود الإجماليَّ في الأصل.</p></div></div>'; }
  var OWE={};
  var MN=function(m){ return new Date(m+'-15T12:00:00Z').toLocaleDateString('ar-u-nu-latn',{month:'long',year:'numeric'}); };
  function bAgree(f,x){ var box=f.querySelector('.bagree'); if(!box) return; var em=f.elements.email.value; if(x||!em||(BFORM&&(BFORM.dp||BFORM.id))){ box.innerHTML=''; return; }
    if(BFORM&&BFORM.built&&BFORM.email===em){ box.innerHTML='<div class="bag"><div><b>عُبّئت من الشغل غير المفوتر</b><div class="small muted">'+esc(BFORM.built)+'</div></div><button class="btn sm" type="button" data-bowe-redo>اختر من جديد</button></div>'; return; }
    var o=OWE[em]; if(!o){ box.innerHTML='<p class="hint">جارٍ جمع الشغل غير المفوتر…</p>'; wpost({action:'unbilled',email:em}).then(function(j){ if(!j.ok) return; OWE[em]=j; if(f.isConnected&&f.elements.email.value===em) bAgree(f,null); }); return; }
    var c=o.cur||'$', $=function(v){ return pfmt(v,c); }, ck=function(k,on,lab,side){ return '<label class="bow"><input type="checkbox" data-ow="'+esc(k)+'"'+(on?' checked':'')+'><span>'+lab+'</span>'+(side||'')+'</label>'; };
    var any=(o.pkg&&o.price>0)||(o.pkgTasks||[]).length||o.extras.length||o.units.length||o.others.length;
    box.innerHTML='<div class="bowe"><div class="ph"><b>غير مفوتر حتى الآن</b>'+(o.credit>0?'<span class="tag ok">رصيد مقدّم '+esc($(o.credit))+'</span>':'')+'</div>'+
      (o.pkg&&o.price>0?'<div class="bow-g"><span class="small muted">دفعة من الباقة</span><div class="bow-m"><div class="bow"><span>سعر الباقة</span><b dir="ltr">'+esc($(o.price))+'</b></div>'+
        '<div class="bow-a" role="radiogroup" aria-label="المبلغ من الباقة">'+[['half','50% · '+$(o.price/2)],['full','كاملة · '+$(o.price)],['other','مبلغ آخر'],['none','لا شيء']].map(function(x){ return '<label><input type="radio" name="owa0" value="'+x[0]+'"'+(x[0]==='full'?' checked':'')+'><span>'+esc(x[1])+'</span></label>'; }).join('')+
        '<input type="number" min="0" step="any" class="bow-p" data-owx="0" placeholder="المبلغ" dir="ltr" hidden></div></div>'+
        // the units this payment covers: filled from the package by the share chosen above, editable
        ((o.pkgUnits||[]).length?'<div class="bow-cv"><h5>ما تغطيه هذه الدفعة</h5><div class="cv-rows">'+o.pkgUnits.map(function(u){ return '<label class="cv-u"><span>'+esc(u.name)+' <small>· في الباقة '+u.inc+'</small></span><input type="number" min="0" max="999" step="1" data-owu="'+esc(u.id)+'" value="'+u.inc+'" dir="ltr" aria-label="عدد '+esc(u.name)+'"></label>'; }).join('')+'</div>'+
          '<div class="cv-xs" data-owxs></div><button class="cv-add" type="button" data-owxadd>+ بند آخر ضمن الدفعة</button>'+
          '<p class="cv-cap">ما لم يُنفَّذ بعد يظهر في الفاتورة «متبقياً»، ويُحتسب كل عمل عند تسليمه. البند الآخر (كشعار البرنامج، أو حلقة أو برومو منفصل) بلا سعر ولا يغيّر المبلغ، ويُضاف مهمة في مشروعه تتبعها حالته، فيظهر في التقارير.</p></div>':'')+'</div>':'')+
      (o.pkgTasks&&o.pkgTasks.length?'<div class="bow-g"><span class="small muted">الشغل الذي تغطيه هذه الدفعة (ضمن الباقة، لم تذكره فاتورة بعد)</span>'+o.pkgTasks.map(function(x,i){ return ck('p'+i,x.done,esc(x.title)+' <small class="muted">· '+esc(x.pname)+' · '+(x.done?esc(wd(x.date)):'قيد التنفيذ')+'</small>'); }).join('')+'</div>':'')+
      (o.extras.length?'<div class="bow-g"><span class="small muted">إضافات وافق عليها العميل</span>'+o.extras.map(function(e,i){ var sum=e.items.reduce(function(a,x){ return a+x.amount; },0);
          return ck('x'+i,true,esc(e.title)+' <small class="muted">· '+esc(e.pname)+' · '+esc(e.items.map(function(x){ return x.name; }).join('، '))+'</small>','<b dir="ltr">'+esc($(sum))+'</b>'); }).join('')+'</div>':'')+
      (o.units.length?'<div class="bow-g"><span class="small muted">وحدات منجزة بسعرها</span>'+o.units.map(function(u,i){ return ck('u'+i,true,esc(u.title)+' <small class="muted">· '+esc(u.pname)+' · '+esc(u.unit)+'</small>','<b dir="ltr">'+esc($(u.price))+'</b>'); }).join('')+'</div>':'')+
      // other finished work: for a package client each one is either covered by this payment (no price) or billed at its own price
      (o.others.length?'<div class="bow-g"><span class="small muted">'+(o.pkg?'أعمال منجزة أخرى: ضمن الباقة، أو بسعر منفصل':'أعمال منجزة خارج الاتفاق (اكتب السعر)')+'</span>'+o.others.map(function(x,i){ var pr='<input type="number" min="0" step="any" class="bow-p" data-owp="'+i+'" placeholder="السعر" dir="ltr"'+(o.pkg?' hidden':'')+'>';
          return '<div class="bow bow-r"><label class="bow-c"><input type="checkbox" data-ow="r'+i+'"><span>'+esc(x.title)+' <small class="muted">· '+esc((x.type?x.type+' · ':'')+x.pname)+'</small></span></label>'+
            (o.pkg?'<div class="bow-a" role="radiogroup" aria-label="طريقة احتساب '+esc(x.title)+'"><label><input type="radio" name="owr'+i+'" value="pkg" checked><span>ضمن الباقة</span></label><label><input type="radio" name="owr'+i+'" value="price"><span>بسعر</span></label>'+pr+'</div>':pr)+'</div>'; }).join('')+'</div>':'')+
      (o.open.filter(function(x){ return !x.pkg; }).length?'<div class="bow-g"><span class="small muted">قيد التنفيذ (لا تُفوتر الآن، وتظهر في الفاتورة التالية)</span><div class="small">'+esc(o.open.filter(function(x){ return !x.pkg; }).slice(0,12).map(function(x){ return x.title+(x.pname?' · '+x.pname:''); }).join('، '))+(o.open.filter(function(x){ return !x.pkg; }).length>12?'…':'')+'</div></div>':'')+
      (any?'<div class="actions"><button class="btn sm primary" type="button" data-bowe>ضع المحدد في الفاتورة</button></div>':'<p class="hint">لا يوجد شغل غير مفوتر لهذا العميل. يمكنك كتابة بنود حرة كالمعتاد.</p>')+'</div>'; }
  // the units a share of the package covers: all of them, half, or in proportion to another amount
  function bOweUnits(f){ var em=f.elements.email.value, o=OWE[em]; if(!o||!o.pkgUnits) return; var r=f.querySelector('input[name="owa0"]:checked'), w=r?r.value:'none', x=f.querySelector('[data-owx="0"]');
    var k=w==='full'?1:w==='half'?.5:w==='other'?Math.min(1,(+(x&&x.value)||0)/o.price):0;
    o.pkgUnits.forEach(function(u){ var i=f.querySelector('[data-owu="'+u.id+'"]'); if(i) i.value=Math.round(u.inc*k); }); }
  var XST=[['todo','لم يبدأ'],['wip','قيد التنفيذ'],['done','سُلّم']];
  // where an item's task goes (7 Dec: each item is added as a task): the project its name carries, else the client's only package project, else the one-off work
  function xProjects(em){ return ((BILL&&BILL.projects)||[]).filter(function(p){ return p.client_email===em&&!p.single&&p.status!=='archived'; }); }
  function xGuess(em,name){ var P=xProjects(em), core=function(n){ return String(n||'').replace(/^(برنامج|مشروع|مسلسل)\s+/,'').trim(); };
    var m=P.filter(function(p){ return core(p.name).length>1&&String(name||'').indexOf(core(p.name))>=0; }).sort(function(a,b){ return b.name.length-a.name.length; })[0]; if(m) return m.id;
    var k=P.filter(function(p){ return p.in_pkg!==0; }); return k.length===1?k[0].id:'__single'; }
  function bExtraRow(o,e,k,em){ var T=(o.pkgTasks||[]).concat(o.others||[]), guess=e.guess||(!e.task&&!e.project), cur=e.task||'p:'+(guess?xGuess(em,e.name):e.project);
    var opt=function(v,l){ return '<option value="'+esc(v)+'"'+(cur===v?' selected':'')+'>'+esc(l)+'</option>'; };
    return '<div class="cv-x" data-owxi="'+k+'"><div class="cv-xh"><input data-xn dir="auto" placeholder="مثلاً: شعار البرنامج، حلقة أو برومو منفصل" value="'+esc(e.name||'')+'" aria-label="اسم البند"><input data-xc type="number" min="1" max="99" step="1" value="'+(e.n||1)+'" dir="ltr" aria-label="العدد"><button class="cv-del" type="button" data-owxdel="'+k+'" aria-label="احذف البند">×</button></div>'+
      '<div class="bow-a" role="radiogroup" aria-label="حالة البند">'+XST.map(function(s){ return '<label><input type="radio" name="owxs'+k+'" value="'+s[0]+'"'+((e.st||'todo')===s[0]?' checked':'')+'><span>'+s[1]+'</span></label>'; }).join('')+'</div>'+
      '<select data-xt'+(guess?' data-auto':'')+' aria-label="مهمة البند"><optgroup label="يُضاف مهمة في">'+xProjects(em).map(function(p){ return opt('p:'+p.id,'مهمة في: '+p.name); }).join('')+opt('p:__single','مهمة في: أعمال منفردة')+'</optgroup>'+
        (T.length?'<optgroup label="أو هو مهمة موجودة">'+T.map(function(t){ return opt(t.id,'المهمة: '+t.title+' · '+t.pname); }).join('')+'</optgroup>':'')+'</select></div>'; }
  function bExtraRead(f){ return [].map.call(f.querySelectorAll('[data-owxi]'),function(r){ var s=r.querySelector('input[type=radio]:checked'), t=r.querySelector('[data-xt]');
    var v=t?t.value:'', np=/^p:/.test(v);
    return {name:r.querySelector('[data-xn]').value.trim(),n:Math.max(1,Math.round(+r.querySelector('[data-xc]').value)||1),st:s?s.value:'todo',task:!np&&v||undefined,project:np?v.slice(2):undefined,guess:!!(t&&t.hasAttribute('data-auto'))||undefined}; }); }
  function bExtraDraw(f,list){ var o=OWE[f.elements.email.value], box=f.querySelector('[data-owxs]'); if(!o||!box) return;
    box.innerHTML=list.map(function(e,k){ return bExtraRow(o,e,k,f.elements.email.value); }).join(''); }
  function bOweApply(f){ var em=f.elements.email.value, o=OWE[em]; if(!o) return; var on=function(k){ var i=f.querySelector('[data-ow="'+k+'"]'); return i&&i.checked; };
    var items=[], tasks=[], pkg=[], annex={}, miss=false, parts=[];
    if(o.pkg&&o.price>0){ var r=f.querySelector('input[name="owa0"]:checked'), w=r?r.value:'none', x=f.querySelector('[data-owx="0"]');
      var a=Math.round((w==='half'?o.price/2:w==='full'?o.price:w==='other'?+(x&&x.value)||0:0)*100)/100;
      if(w==='other'&&!(a>0)){ miss=true; if(x) x.focus(); }
      else if(a>0){ items.push({desc:a===o.price?'الباقة كاملة':a===o.price/2?'دفعة الباقة · 50%':'دفعة من الباقة',qty:1,unit:a,project:'',group:'pkg'}); pkg.push({month:new Date().toISOString().slice(0,7),amount:a,kind:'pkg'}); } }
    if(miss) return toast('اكتب المبلغ من الباقة',true);
    var extra=bExtraRead(f).filter(function(e){ return e.name; });
    var cover={}; if(pkg.length) [].forEach.call(f.querySelectorAll('[data-owu]'),function(i){ var v=Math.round(+i.value); if(v>0) cover[i.dataset.owu]=Math.min(999,v); });
    (o.pkgTasks||[]).forEach(function(x,i){ if(!on('p'+i)) return; tasks.push(x.id); (annex[x.pname]=annex[x.pname]||[]).push({t:x.title,d:x.done?x.date:''}); });
    if(pkg.length) parts.push('دفعة من الباقة');
    bExtraRead(f).forEach(function(e){ if(e.name&&e.task&&tasks.indexOf(e.task)<0) tasks.push(e.task); });
    o.extras.forEach(function(e,i){ if(!on('x'+i)) return; tasks.push(e.id); e.items.forEach(function(x){ items.push({desc:e.title+' · '+x.name+(x.detail?' ('+x.detail+')':''),qty:1,unit:x.amount,project:e.pid||''}); }); });
    o.units.forEach(function(u,i){ if(!on('u'+i)) return; tasks.push(u.id); items.push({desc:u.title+' · '+u.unit,qty:1,unit:u.price,project:u.pid||''}); });
    o.others.forEach(function(x,i){ if(!on('r'+i)) return; var w=f.querySelector('input[name="owr'+i+'"]:checked');
      if(w&&w.value==='pkg'){ tasks.push(x.id); (annex[x.pname]=annex[x.pname]||[]).push({t:x.title,d:x.date||''}); return; }
      var pr=f.querySelector('[data-owp="'+i+'"]'); if(!pr||pr.value===''){ miss=true; if(pr) pr.focus(); return; } tasks.push(x.id); items.push({desc:x.title,qty:1,unit:+pr.value,project:x.pid||''}); });
    if(miss) return toast('اكتب سعر كل عمل محدد خارج الباقة',true);
    // a past invoice keeps the lines read from its PDF: the picker only names the work it covered
    if(BFORM&&BFORM.imported){ if(!tasks.length) return toast('لم تحدد عملاً',true); var cur=[].map.call(f.querySelectorAll('.bitem'),function(r){ return {desc:r.children[0].value.trim(),qty:nn(r.children[1].value)||1,unit:nn(r.children[2].value),project:r.closest('.bgrp').dataset.proj||''}; }).filter(function(i){ return i.desc; });
      BFORM=Object.assign({},BFORM,{items:cur,links:{tasks:tasks},annex:Object.keys(annex).map(function(k){ return {k:k,items:annex[k]}; }),built:tasks.length+' أعمال مشمولة'}); renderBilling(); return; }
    if(!items.length) return toast('لم تحدد شيئاً',true);
    var n=tasks.length; if(n) parts.push(n===1?'مهمة واحدة':n===2?'مهمتان':n+' مهام');
    var tot=items.reduce(function(a,i){ return a+i.qty*i.unit; },0);
    BFORM={email:em,items:items,title:'',currency:o.cur||'$',links:{tasks:tasks,pkg:pkg,cover:Object.keys(cover).length?cover:undefined,extra:extra.length?extra:undefined},annex:Object.keys(annex).map(function(k){ return {k:k,items:annex[k]}; }),credit:Math.min(o.credit||0,tot),built:parts.join(' · ')};
    renderBilling(); }
  function bGroups(f,first){ var P=bPN(f), sc=f._sc, nm={}; P.forEach(function(p){ nm[p.id]=p.name; });
    var keys=P.filter(function(p){ return sc.all||sc.keys[p.id]; }).map(function(p){ return p.id; }).concat(sc.keys['']?['']:[]); if(!keys.length){ sc.keys['']=1; keys=['']; }
    var chip=function(k,l,on){ return '<button type="button" class="bsc" data-bsc="'+esc(k)+'" aria-pressed="'+!!on+'">'+esc(l)+'</button>'; };
    f.querySelector('.bscope').innerHTML=(P.length>1?chip('*','كل المشاريع',sc.all):'')+P.map(function(p){ return chip(p.id,p.name,sc.all||sc.keys[p.id]); }).join('')+chip('','بنود عامة',!!sc.keys['']);
    var box=f.querySelector('.bgroups'), old={}; box.querySelectorAll('.bgrp').forEach(function(g){ old[g.dataset.proj]=g; });
    keys.forEach(function(k){ var g=old[k]; delete old[k];
      if(!g){ g=document.createElement('div'); g.className='bgrp'; g.dataset.proj=k; g.innerHTML='<div class="bgh"><b>'+esc(k?nm[k]:'بنود أخرى')+'</b><small class="bgs"></small></div><div class="bitems"></div><div class="bsug"></div><button type="button" class="btn sm" data-badd>+ بند</button>';
        var rows=first?f._init.filter(function(i){ return i.project===k; }):[]; (rows.length?rows:[{}]).forEach(function(i){ g.querySelector('.bitems').appendChild(bRow(i)); }); }
      box.appendChild(g); });
    Object.keys(old).forEach(function(k){ old[k].remove(); });
    bSug(f); bformSync(f); }
  // one tap from the work done: the project's tasks completed in the last two months
  function bSug(f){ if(!WORK){ if(LIVE&&!f._wl){ f._wl=1; loadWork(); setTimeout(function(){ if(f.isConnected) bSug(f); },1500); } return; }
    var since=new Date(Date.now()-62*864e5).toISOString();
    f.querySelectorAll('.bgrp').forEach(function(g){ var k=g.dataset.proj; if(!k){ g.querySelector('.bsug').innerHTML=''; return; }
      var have={}; g.querySelectorAll('.bitem input[name=desc]').forEach(function(i){ have[i.value.trim()]=1; });
      var L=((WORK&&WORK.tasks)||[]).filter(function(t){ return t.project_id===k&&t.status==='completed'&&String(t.completed_at||t.updated_at||'')>=since; }).slice(0,8);
      g.querySelector('.bsug').innerHTML=L.length?'<span class="small muted">من المهام المكتملة:</span>'+L.map(function(t){ return '<button type="button" class="bsg" data-bsug="'+esc(t.title)+'"'+(have[t.title]?' disabled':'')+'>'+esc(t.title)+'</button>'; }).join(''):''; }); }
  function bformSync(f){ if(!f._sc) return; noProj(f); var c=f.elements.currency.value.trim()||'$', P=bPN(f), nm={}; P.forEach(function(p){ nm[p.id]=p.name; });
    var G=[].map.call(f.querySelectorAll('.bgrp'),function(g){ var rows=[].map.call(g.querySelectorAll('.bitem'),function(r){ return {d:r.children[0].value.trim(),q:nn(r.children[1].value)||1,u:nn(r.children[2].value)}; }).filter(function(r){ return r.d; });
      var sub=rows.reduce(function(a,r){ return a+r.q*r.u; },0); g.querySelector('.bgs').textContent=rows.length?mny(sub,c):''; return {k:g.dataset.proj,rows:rows,sub:sub}; });
    var sub=G.reduce(function(a,g){ return a+g.sub; },0), disc=nn(f.elements.discount.value), tot=Math.max(0,sub-disc), multi=G.filter(function(g){ return g.rows.length; }).length>1;
    var names=G.filter(function(g){ return g.k; }).map(function(g){ return nm[g.k]; }), covers=f._sc.all&&P.length>1?'كل المشاريع':names.join('، ');
    f.querySelector('.btot').textContent='الإجمالي: '+mny(tot,c);
    f.querySelector('.btk').innerHTML='<div class="btk-s"><span class="btk-lab">INVOICE</span><b>'+esc(mny(tot,c))+'</b>'+(covers?'<small>تشمل: '+esc(covers)+'</small>':'')+'</div><div class="btk-b">'+
      (G.some(function(g){ return g.rows.length; })?G.map(function(g){ return g.rows.length?(multi?'<div class="btk-h">'+esc(g.k?nm[g.k]:noProj(f))+'</div>':'')+g.rows.map(function(r){ return '<div class="btk-l"><span>'+esc(r.d)+(r.q!==1?' × '+r.q:'')+'</span><span dir="ltr">'+esc(mny(r.q*r.u,c))+'</span></div>'; }).join(''):''; }).join(''):'<div class="small muted">لا بنود بعد</div>')+
      (disc?'<div class="btk-l"><span>خصم</span><span dir="ltr">−'+esc(mny(disc,c))+'</span></div>':'')+'<div class="btk-t"><span>الإجمالي</span><span dir="ltr">'+esc(mny(tot,c))+'</span></div></div>'; }
  function bdetail(r){ var x=r.x, c=r.currency;
    if(r.src==='order') return '<div class="bdet"><div class="small muted">طلب من الموقع — تُدار دفعاته وفواتيره من تبويب الطلبات (مسار الدفع الحالي كما هو).</div><div class="actions"><button class="btn sm" type="button" data-bord="'+esc(r.code)+'">افتح الطلب</button></div></div>';
    var closed=x.status==='cancelled'||x.status==='refunded';
    return '<div class="bdet"><div class="bgrid"><div>'+bKindLine(x)+
        '<div class="small muted">البنود</div><table class="btab">'+x.items.map(function(i){ return '<tr><td>'+esc(i.desc)+'</td><td dir="ltr">'+i.qty+' × '+esc(mny(i.unit,c))+'</td><td dir="ltr">'+esc(mny(i.qty*i.unit,c))+'</td></tr>'; }).join('')+(x.discount?'<tr><td>خصم</td><td></td><td dir="ltr">−'+esc(mny(x.discount,c))+'</td></tr>':'')+'<tr class="t"><td>الإجمالي</td><td></td><td dir="ltr">'+esc(mny(x.total,c))+'</td></tr></table>'+bExtras(x)+
        '<div class="small muted" style="margin-top:10px">الدفعات</div>'+(x.payments.length?'<div class="bpays">'+x.payments.map(function(p,i){ return '<div><b dir="ltr">'+esc(mny(p.amount,c))+'</b> · '+esc(p.date)+(p.method?' · '+esc(p.method):'')+(p.note?' · <span class="muted">'+esc(p.note)+'</span>':'')+(x.status!=='refunded'?(p.credit?'':' <button class="linkbtn small" type="button" data-bpe="'+esc(x.id)+':'+i+'">تعديل</button>')+' <button class="linkbtn small" type="button" data-bunpay="'+esc(x.id)+'" data-i="'+i+'">حذف</button>':'')+'</div>'+(BPE===x.id+':'+i?bPayEdit(x,p,i):''); }).join('')+'</div>':'<div class="small muted">لا توجد دفعات بعد.</div>')+
        (x.refunded?'<div class="small">المسترد: <b dir="ltr">'+esc(mny(x.refunded,c))+'</b></div>':'')+
        (!closed&&x.balance>0?'<div class="bpay"><div class="small muted">تسجيل دفعة وصلت</div><div class="row"><div class="field"><input data-pamt type="number" min="0" step="any" value="'+x.balance+'"></div><div class="field"><select data-pmeth aria-label="طريقة الدفع">'+payOpts()+'</select></div><div class="field"><input data-pdate type="date" value="'+esc(BILL.today)+'"></div></div>'+
          '<div class="row"><div class="field"><input data-pnote dir="auto" placeholder="ملاحظة (اختياري)"></div><div class="field"><button class="btn sm primary" type="button" data-bpay="'+esc(x.id)+'">سجّل الدفعة</button></div></div></div>':'')+
      '</div><div><div class="actions bacts">'+
        '<button class="btn sm" type="button" data-bprev="'+esc(x.id)+'">معاينة الفاتورة</button>'+
        (x.status!=='cancelled'?'<button class="btn sm" type="button" data-bsend="'+esc(x.id)+'">'+(x.sent_at?'أعد الإرسال':'أرسل للعميل')+'</button>':'')+
        (x.sent_at&&(x.status==='pending'||x.status==='partial')&&x.balance>0?'<button class="btn sm" type="button" data-bremind="'+esc(x.id)+'"'+(x.reminded_at?' title="آخر تذكير: '+esc(wd(x.reminded_at))+'"':'')+'>تذكير لطيف</button>':'')+
        (!closed?'<button class="btn sm" type="button" data-bedit="'+esc(x.id)+'">تعديل</button>':'')+
        (x.status!=='cancelled'&&!x.dproject_id?'<button class="btn sm'+(BCOV[x.id]?' primary':'')+'" type="button" data-bcov="'+esc(x.id)+'">+ أضف أعمالاً مشمولة</button>':'')+
        (!closed&&!x.paid?'<button class="btn sm danger" type="button" data-bst="cancelled" data-id="'+esc(x.id)+'">إلغاء الفاتورة</button>':'')+
        (x.paid>0&&x.status!=='refunded'?'<span class="brf"><input data-ramt type="number" min="0" step="any" value="'+x.paid+'" hidden aria-label="المبلغ المسترد"><button class="btn sm" type="button" data-bst="refunded" data-id="'+esc(x.id)+'">تسجيل استرداد</button></span>':'')+
        (closed?'<button class="btn sm" type="button" data-bst="reopen" data-id="'+esc(x.id)+'">إعادة فتح</button>':'')+
        (!x.sent_at&&!x.paid?'<button class="btn sm danger" type="button" data-bdel="'+esc(x.id)+'">حذف المسودة</button>':'')+
      '</div>'+bcovPick(x.id)+'<div class="small muted">'+(x.sent_at?'أُرسلت '+esc(new Date(x.sent_at).toLocaleString('ar')):'مسودة — لم تُرسل للعميل ولا تظهر له')+(x.reminded_at?' · أُرسل تذكير الاستحقاق':'')+'</div>'+
      (BPREV[x.id]?'<iframe class="bprev" title="معاينة" srcdoc="'+esc(BPREV[x.id])+'"></iframe>':'')+'</div></div></div>'; }
  // the work an existing invoice covers: tick to link, untick to unlink (the amount stays, nothing is re-sent)
  var BCOV={};
  function workTag(x){ var w=x&&x.work; return w?'<span class="tag '+(w.complete?'ok':'wait')+'">'+(w.complete?'اكتمل الشغل':'الشغل '+w.done+' من '+w.n)+'</span>':''; }
  // the items a payment covers beside the package units (a programme's logo, an episode or a promo on its own): on the invoice card itself,
  // each with its tasks and their state; a tap moves them (7 Dec: the state was only behind «+ add covered work», so a delivered item stayed
  // «not started» on the client's invoice; an older item with no task gets one on that tap)
  function xOf(x){ try{ var L=typeof x.links==='string'?JSON.parse(x.links||'{}'):(x.links||{}); return Array.isArray(L.extra)?L.extra:[]; }catch(_){ return []; } }
  // a delivered item is closed: its state is changed only after «تعديل», so a stray tap never undoes it (26 Dec). BXE: the item opened
  var BXE='';
  function bExtras(x){ var E=xOf(x); if(!E.length||x.status==='cancelled') return '';
    return '<div class="small muted" style="margin-top:10px">بنود أخرى ضمن الدفعة</div><div class="cv-xs bxs">'+E.map(function(e,k){ var w=(x.xs||{})[e.id]||{}, st=w.st||e.st||'todo', refs=w.refs||[];
      return '<div class="cv-x"><div class="cv-xh2"><b>'+esc(e.name)+'</b><small class="muted">· '+e.n+'</small>'+(refs.length?'<small class="muted bx-ref" dir="ltr">'+esc(refs.join(' · '))+'</small>':'')+'</div>'+
        (refs.length?'':'<span class="small muted">يُضاف مهمة عند اختيار حالته</span>')+
        (st==='done'&&BXE!==x.id+'|'+e.id?'<div class="actions"><span class="tag ok">سُلّم</span><button class="linkbtn small" type="button" data-bxe="'+esc(x.id+'|'+e.id)+'" aria-label="تعديل حالة '+esc(e.name)+'">تعديل</button></div></div>':'<div class="bow-a" role="radiogroup" aria-label="حالة '+esc(e.name)+'">'+XST.map(function(s){ return '<label><input type="radio" name="bxs'+esc(x.id)+'-'+k+'" data-bxst="'+esc(x.id)+'" data-x="'+esc(e.id)+'" value="'+s[0]+'"'+(st===s[0]?' checked':'')+'><span>'+s[1]+'</span></label>'; }).join('')+(st==='done'?'<button class="linkbtn small" type="button" data-bxe="">إلغاء</button>':'')+'</div></div>'); }).join('')+'</div>'; }
  function bcovPick(id){ var P=BCOV[id]; if(!P) return ''; if(!P.linked) return '<p class="hint">جارٍ التحميل…</p>';
    var it=function(r){ return '<label class="bow"><input type="checkbox" data-bcv="'+esc(r.id)+'"'+(P.sel[r.id]?' checked':'')+'><span>'+esc(r.title)+' <small class="muted">· '+esc(r.pname)+'</small></span><span class="tag '+(r.done?'ok':'wait')+'">'+(r.done?'سُلّمت':'قيد التنفيذ')+'</span></label>'; };
    return '<div class="bcov" data-bcid="'+esc(id)+'">'+(P.linked.length?'<span class="small muted">مشمولة الآن</span>'+P.linked.map(it).join(''):'')+
      (P.open.length?'<span class="small muted">يمكن إضافتها (لم تربطها أي فاتورة)</span>'+P.open.map(it).join(''):'<p class="hint">لا توجد أعمال أخرى غير مربوطة بفاتورة.</p>')+
      '<div class="actions"><button class="btn sm primary" type="button" data-bcvs="'+esc(id)+'">احفظ الأعمال المشمولة</button><button class="btn sm" type="button" data-bcov="'+esc(id)+'">إلغاء</button></div>'+
      '<span class="small muted">المبلغ لا يتغيّر، والفاتورة لا تُرسل من جديد</span></div>'; }
  // a billing state → its colour family (the panel's colour language)
  var BFAM={pending:'wait',partial:'fix',paid:'ok',overdue:'bad',cancelled:'off',refunded:'off',draft:'off'};
  function billRow(r,td){ var fam=BFAM[r.state]||'off', open=['pending','partial'].indexOf(r.state)>=0, soon=open&&r.due&&r.due>=td&&(new Date(r.due)-new Date(td))/864e5<=3;
    return '<li><button type="button" class="orow st tf-'+fam+(BOPEN===r.src+':'+r.id?' on':'')+'" data-bopen="'+esc(r.src+':'+r.id)+'">'+
      '<span class="orow-m"><b>'+esc(r.name||r.email)+'</b><small dir="ltr">'+esc(r.no)+'</small></span>'+
      '<span class="orow-v" dir="ltr">'+esc(mny(r.total,r.currency))+'</span>'+
      '<span class="orow-p">'+kdTag(r.kind)+' '+esc(r.title||'')+(r.project?' · '+esc(r.project):'')+(r.src==='order'?' · طلب '+esc(r.code):'')+'</span>'+
      '<span class="tag">'+esc(BST[r.state]||r.state)+'</span>'+
      '<span class="orow-x">'+(r.x&&r.x.work?'<span class="'+(r.x.work.complete?'c-ok':'c-soon')+'">'+(r.x.work.complete?'اكتمل الشغل':'الشغل '+r.x.work.done+' من '+r.x.work.n)+'</span>':'')+(r.due&&open?'<span class="'+(soon?'c-soon':'')+'">يستحق '+esc(wd(r.due))+'</span>':r.state==='overdue'&&r.due?'<em class="lt">استحقت '+esc(wd(r.due))+'</em>':'')+(r.balance&&r.balance!==r.total?'<span>متبقٍ <span dir="ltr">'+esc(mny(r.balance,r.currency))+'</span></span>':'')+'</span></button></li>'; }
  function renderBilling(){ var B=BILL;
    if(dpOf(DPN)){ BFORM=dpForm(dpOf(DPN)); DPN=''; }   // the project just written down from the invoice form is picked there
    if(!B){ $('#panel').innerHTML='<section class="sec"><div class="empty">…</div></section>'; loadBilling(); return; }
    if(B.err){ $('#panel').innerHTML='<section class="sec"><h3>الفوترة</h3><div class="empty">'+(B.err==='db'?'قاعدة البيانات غير مربوطة.':B.err==='live'?'يعمل هذا القسم على الموقع المنشور.':'تعذّر التحميل.')+'</div></section>'; return; }
    var rows=billRows(), m=B.today.slice(0,7), out={}, paidM={}, nOver=0, nDraft=0;
    rows.forEach(function(r){ var c=r.currency; if(r.state==='overdue') nOver++; if(r.state==='draft') nDraft++;
      if(['pending','partial','overdue'].indexOf(r.state)>=0) out[c]=(out[c]||0)+r.balance;
      (r.payments||[]).forEach(function(p){ if(String(p.date||'').slice(0,7)===m) paidM[c]=(paidM[c]||0)+nn(p.amount); }); });
    var fmtMap=function(o){ var k=Object.keys(o); return k.length?k.map(function(c){ return '<span dir="ltr">'+esc(mny(o[c],c))+'</span>'; }).join(' · '):'0'; };
    var list=rows.filter(function(r){ return (!BF.status||r.state===BF.status)&&(!BF.source||r.src===BF.source)&&(!BF.client||r.email===BF.client)&&(!BF.kind||(BF.kind==='d')===!!r.kind); });
    var emails={}; rows.forEach(function(r){ emails[r.email]=r.name; });
    var sum=function(o){ return Object.keys(o).reduce(function(s,k){ return s+o[k]; },0); };
    var sel=BOPEN&&rows.filter(function(r){ return r.src+':'+r.id===BOPEN; })[0], isNew=BFORM&&!BFORM.id, td=B.today;
    var panel=isNew?(BFORM.imported?'<div class="order item odetail"><div class="odh"><button class="btn sm oback" type="button" data-bimb>‹ ملفات الاستيراد</button><b>مراجعة فاتورة سابقة</b></div><div class="body">'+bform(null)+'</div></div>':'<div class="order item odetail"><div class="odh"><button class="btn sm oback" type="button" data-bx>‹ كل الفواتير</button><b>فاتورة جديدة</b></div><div class="body">'+bform(null)+'</div></div>')
      :sel?(function(r){ var fam=BFAM[r.state]||'off';
        return '<div class="order item odetail tf-'+fam+'"><div class="odh"><button class="btn sm oback" type="button" data-bback>‹ كل الفواتير</button><span class="code" dir="ltr">'+esc(r.no)+'</span><span class="tag">'+esc(BST[r.state]||r.state)+'</span><b>'+esc(r.name||r.email)+'</b>'+
          '<span class="muted small">'+esc(r.title||'')+(r.project?' · '+esc(r.project):'')+(r.src==='order'?' · طلب '+esc(r.code):'')+' · <span dir="ltr">'+esc(mny(r.total,r.currency))+'</span>'+(r.balance&&r.balance!==r.total?' · متبقٍ <span dir="ltr">'+esc(mny(r.balance,r.currency))+'</span>':'')+'</span></div>'+
          '<div class="body">'+(BFORM&&BFORM.id===r.id?bform(r.x):bdetail(r))+'</div></div>'; })(sel)
      :IMP?impPanel():DPV?dpPane():'<div class="odetail empty-sel">اختر فاتورة من القائمة</div>';
    $('#panel').innerHTML='<section class="sec kcsec"><div class="kcs">'+
        kc(fmtMap(out),'مستحق غير مدفوع','wait','k_wait',sum(out)>0)+kc(fmtMap(paidM),'دفعات هذا الشهر','ok','payments',sum(paidM)>0)+kc(nOver,'فواتير متأخرة','bad','k_late')+
        kc(rows.filter(function(r){return r.state==='paid'}).length,'مدفوعة','ok','k_done')+kc(nDraft,'مسودات','off','services')+'</div></section>'+
      '<div class="wbar"><div class="wfl"><select data-bf="status"><option value="">كل الحالات</option>'+['pending','partial','paid','overdue','cancelled','refunded','draft'].map(function(k){ return '<option value="'+k+'"'+(BF.status===k?' selected':'')+'>'+BST[k]+'</option>'; }).join('')+'</select>'+
        '<select data-bf="kind"><option value="">كل الأنواع</option><option value="c"'+(BF.kind==='c'?' selected':'')+'>المحتوى</option><option value="d"'+(BF.kind==='d'?' selected':'')+'>المواقع والتطبيقات</option></select>'+
        '<select data-bf="source"><option value="">كل المصادر</option><option value="ws"'+(BF.source==='ws'?' selected':'')+'>فواتير العملاء المتعاقدين</option><option value="order"'+(BF.source==='order'?' selected':'')+'>طلبات الموقع</option></select>'+
        '<select data-bf="client"><option value="">كل العملاء</option>'+Object.keys(emails).map(function(e){ return '<option value="'+esc(e)+'"'+(BF.client===e?' selected':'')+'>'+esc(emails[e]||e)+'</option>'; }).join('')+'</select></div>'+
        '<button class="btn sm" type="button" data-dps>المواقع والتطبيقات</button><button class="btn sm" type="button" data-bimp>استيراد فواتير سابقة</button><button class="btn sm primary" type="button" data-bnew>+ فاتورة جديدة</button><button class="btn sm danger" type="button" data-bpurge>حذف كل الفواتير…</button></div>'+
      '<div class="osplit'+(sel||isNew||IMP||DPV?' has-open':'')+'"><ul class="olist">'+(list.length?'<li class="olh">الفواتير · '+list.length+'</li>'+list.map(function(r){ return billRow(r,td); }).join(''):'<li class="olh">لا توجد فواتير هنا</li>')+'</ul>'+panel+'</div>'+
      '<p class="hint bhint">الفوترة يدوية: لا بوابة دفع. تُصدر فاتورة للعميل المتعاقد، وتسجّل كل دفعة عند وصولها، فتتغيّر الحالة تلقائياً: بانتظار الدفع ← مدفوعة جزئياً ← مدفوعة، وتصبح «متأخرة» بعد تاريخ الاستحقاق ويصل العميلَ تذكير واحد. طلبات الموقع تظهر هنا للاطلاع فقط، ودفعاتها من تبويب الطلبات كما هي.</p>';
    var f=$('#panel').querySelector('.bform'); if(f){ if(!f.querySelector('.btk')){ var tk=document.createElement('aside'); tk.className='btk'; tk.setAttribute('aria-live','polite'); f.appendChild(tk); } bInit(f,BFORM&&BFORM.id?BILL.invoices.filter(function(x){return x.id===BFORM.id})[0]:null); }
  }
  document.addEventListener('input',function(e){ if(TAB!=='billing') return; var f=e.target.closest&&e.target.closest('.bform'); if(f&&e.target.hasAttribute('data-owx')) return bOweUnits(f); if(f&&e.target.hasAttribute('data-xn')){ var sx=e.target.closest('[data-owxi]').querySelector('[data-xt][data-auto]'); if(sx) sx.value='p:'+xGuess(f.elements.email.value,e.target.value); return; } if(f&&e.target.closest('[data-owu],[data-owxi]')) return; if(f) bformSync(f); });
  document.addEventListener('change',function(e){ if(TAB!=='billing') return; var s=e.target; if(s.hasAttribute('data-impc')){ IMP.email=s.value; IMP.files=[]; renderBilling(); return; } if(s.hasAttribute('data-impf')){ impRead(s.files); return; } if(s.dataset.bf){ BF[s.dataset.bf]=s.value; renderBilling(); return; }
    if(s.dataset.bcv){ var bp=BCOV[s.closest('.bcov').dataset.bcid]; if(bp) bp.sel[s.dataset.bcv]=s.checked; return; }
    if(s.dataset.bxst){ BXE=''; s.closest('.bxs').querySelectorAll('input').forEach(function(i){ i.disabled=true; }); bpost({action:'invoiceCover',id:s.dataset.bxst,xst:{id:s.dataset.x,st:s.value}},null,'حُدّثت حالة البند ومهمته'); return; }
    if(s.name==='rcv'){ s.closest('.brcv').querySelector('.row').hidden=!s.checked; return; }
    if(/^owr\d+$/.test(s.name)){ var px=s.closest('.bow-a').querySelector('[data-owp]'); px.hidden=s.value!=='price'; var cb=s.closest('.bow-r').querySelector('[data-ow]'); cb.checked=true; if(!px.hidden) px.focus(); return; }
    if(s.hasAttribute('data-xt')) s.removeAttribute('data-auto');
    if(s.closest&&s.closest('[data-owxi]')) return;
    if(/^owa\d+$/.test(s.name)){ var ox=s.closest('.bow-a').querySelector('[data-owx]'); ox.hidden=s.value!=='other'; if(!ox.hidden) ox.focus(); bOweUnits(s.closest('.bform')); return; }
    var f=s.closest&&s.closest('.bform'); if(f){ if(s.name==='email'){ if(BFORM){ BFORM.items=null; if(BFORM.dp){ f.elements.title.value=''; BFORM.dp=BFORM.ds=''; } } f._sc={all:false,keys:{}}; f._init=[]; f.querySelector('.bgroups').innerHTML=''; bInit(f,null); return; } bformSync(f); } });
  document.addEventListener('submit',function(e){ var f=e.target; if(!f.classList||!f.classList.contains('bform')) return; e.preventDefault(); var E=f.elements;
    var items=[].map.call(f.querySelectorAll('.bitem'),function(r){ return {desc:r.children[0].value.trim(),qty:nn(r.children[1].value)||1,unit:nn(r.children[2].value),project:r.closest('.bgrp').dataset.proj||'',group:r.dataset.grp||undefined}; }).filter(function(i){ return i.desc; });
    var IM=!f.dataset.bid&&BFORM&&BFORM.imported; if(IM){ var st=items.reduce(function(a,i){ return a+i.qty*i.unit; },0)-nn(E.discount.value), ot=E.itot.value;
      if(!E.ino.value.trim()){ E.ino.focus(); return toast('اكتب رقم الفاتورة الأصلي',true); }
      if(ot!==''&&Math.abs(st-nn(ot))>0.009){ E.itot.focus(); return toast('مجموع البنود ('+st+') لا يساوي الإجمالي في الأصل ('+ot+'). صحّح البنود أو الإجمالي',true); } }
    if(E.rcv&&E.rcv.checked&&noMeth(E.rmeth)) return;
    bpost({action:'invoice',id:f.dataset.bid||undefined,no:f.dataset.bid&&E.no&&+E.no.value>0?'INV-'+E.no.dataset.yr+'-'+String(Math.round(+E.no.value)).padStart(4,'0'):undefined,imported:IM?{key:IM.key,no:E.ino.value.trim()}:undefined,client_email:E.email.value,scope:f._sc&&f._sc.all&&bPN(f).length>1?'all':undefined,title:E.title.value.trim(),period:E.period.value.trim(),currency:E.currency.value.trim()||'$',items:items,discount:E.discount.value,issue_date:E.issue.value,due_date:E.due.value,note:E.note.value.trim(),send:E.send.checked,
      dproject:!f.dataset.bid&&BFORM&&BFORM.dp||undefined,dstage:!f.dataset.bid&&BFORM&&BFORM.dp&&BFORM.ds!=='extra'?BFORM.ds:undefined,
      links:!f.dataset.bid&&BFORM&&BFORM.links||undefined,annex:!f.dataset.bid&&BFORM&&BFORM.annex||undefined,credit:E.credit?E.credit.value:undefined,received:E.rcv&&E.rcv.checked?{date:E.rdate.value,method:E.rmeth.value}:undefined},
      f.querySelector('button[type=submit]'),IM?'حُفظت الفاتورة السابقة في مساحة العميل':E.send.checked?'حُفظت الفاتورة وأُرسلت إلى العميل':'حُفظت الفاتورة').then(function(j){ if(j.ok){ delete OWE[E.email.value]; BFORM=null;
        if(IM&&IMP){ IMP.files[IM.i].st='saved'; loadBilling(); renderBilling(); return; } BOPEN='ws:'+j.id; route(true); } }).catch(function(e){ if(/no taken/.test(String(e&&e.message))) toast('هذا الرقم مستخدم لفاتورة أخرى',true); }); });
  document.addEventListener('click',function(e){ if(TAB!=='billing') return; var b=e.target.closest('button'); if(!b) return;
    if(b.hasAttribute('data-bowe')){ bOweApply(b.closest('.bform')); return; }
    if(b.hasAttribute('data-owxadd')){ var fx=b.closest('.bform'), lx=bExtraRead(fx); if(lx.length>=10) return; lx.push({}); bExtraDraw(fx,lx); var ins=fx.querySelectorAll('[data-xn]'); ins[ins.length-1].focus(); return; }
    if(b.dataset.owxdel){ var fd=b.closest('.bform'), ld=bExtraRead(fd); ld.splice(+b.dataset.owxdel,1); bExtraDraw(fd,ld); return; }
    if(b.hasAttribute('data-bowe-redo')){ var em2=BFORM&&BFORM.email; BFORM={email:em2}; if(em2) delete OWE[em2]; renderBilling(); return; }
    if(b.dataset.bmb){ wpost({action:'monthBill',email:b.dataset.bmb}).then(function(j){ if(!j.ok) return toast('تعذّر التحميل',true); if(!j.items.length) return toast('لا بنود لهذا الشهر بعد',true);
        BFORM={email:j.email,project:j.project,items:j.items,title:j.title,currency:j.cur}; renderBilling(); toast('عُبّئت فاتورة الشهر من الاتفاق، راجعها قبل الإرسال'); }); return; }
    if(b.hasAttribute('data-bpurge')){ wpost({action:'invoicesPurge'}).then(function(j){ if(!j.ok) return toast('تعذّر التحميل',true);
        purgeWin({title:'حذف كل الفواتير',sub:'لبداية نظيفة بعد الفواتير التجريبية. الطلبات والعملاء والمشاريع تبقى كما هي.',counts:[[j.invoices,' فاتورة للعملاء'],[j.orders,' فاتورة على الطلبات'],['0001',' رقم الفاتورة القادمة (يبدأ الترقيم من جديد)',1]],
          typeLabel:'اكتب «احذف» للتأكيد',typeWord:'احذف',backup:true,run:function(){ return wpost({action:'invoicesPurge',confirm:true}); }}).then(function(m){ if(m!=='d') return;
          toast('حُذفت الفواتير، وعاد الترقيم إلى البداية'); BILL=null; BOPEN=null; loadBilling(); if(typeof loadOrders==='function') loadOrders(); }); }); return; }
    if(b.hasAttribute('data-bimp')){ IMP={email:BF.client||'',files:[]}; BFORM=null; BOPEN=null; renderBilling(); return; }
    if(b.hasAttribute('data-bimx')){ IMP=null; renderBilling(); return; }
    if(b.hasAttribute('data-bimb')){ BFORM=null; renderBilling(); return; }
    if(b.dataset.bimr){ impReview(+b.dataset.bimr); return; }
    if(b.hasAttribute('data-bnew')){ IMP=null; BFORM={}; BOPEN=null; route(); renderBilling(); if(!matchMedia('(min-width:1001px)').matches) scrollTo(0,0); return; }
    if(b.hasAttribute('data-bx')){ if(!BFORM||!BFORM.id) DPV=null; BFORM=null; renderBilling(); return; }
    if(b.hasAttribute('data-bback')){ BOPEN=null; BFORM=null; DPV=null; route(); renderBilling(); return; }
    if(b.hasAttribute('data-badd')){ var d=bRow({}); b.closest('.bgrp').querySelector('.bitems').appendChild(d); d.firstChild.focus(); return; }
    if(b.hasAttribute('data-brm')){ var f=b.closest('.bform'), g=b.closest('.bgrp'); if(g.querySelectorAll('.bitem').length>1) b.closest('.bitem').remove(); else g.querySelectorAll('.bitem input').forEach(function(i){ i.value=i.name==='qty'?1:''; }); bSug(f); bformSync(f); return; }
    if(b.dataset.bsc!==undefined){ var f2=b.closest('.bform'), sc=f2._sc, k=b.dataset.bsc, P=bPN(f2);
      if(k==='*'){ sc.all=!sc.all; if(!sc.all){ sc.keys={'':sc.keys['']}; } }
      else if(sc.all&&k){ sc.all=false; P.forEach(function(p){ sc.keys[p.id]=p.id!==k; }); }
      else sc.keys[k]=!sc.keys[k];
      bGroups(f2); return; }
    if(b.dataset.bsug){ var g2=b.closest('.bgrp'), empty=[].filter.call(g2.querySelectorAll('.bitem'),function(r){ return !r.children[0].value.trim(); })[0], r2=empty||bRow({}); if(!empty) g2.querySelector('.bitems').appendChild(r2);
      r2.children[0].value=b.dataset.bsug; r2.children[2].focus(); bSug(b.closest('.bform')); bformSync(b.closest('.bform')); return; }
    if(b.dataset.bopen){ BOPEN=b.dataset.bopen; BFORM=null; route(); renderBilling(); if(!matchMedia('(min-width:1001px)').matches) scrollTo(0,0); return; }
    if(b.dataset.bord){ var ob=ORDERS.filter(function(o){ return o.code===b.dataset.bord; })[0]; if(ob){ OOPEN=ob.key; OPICK=true; } OFILTER='all'; TAB='orders'; render(); scrollTo(0,0); return; }
    if(b.dataset.bedit){ BFORM={id:b.dataset.bedit}; renderBilling(); return; }
    if(b.dataset.bcov){ var cid=b.dataset.bcov; if(BCOV[cid]){ delete BCOV[cid]; renderBilling(); return; } BCOV[cid]={sel:{}}; renderBilling();
      fetch(API+'/work',{method:'POST',headers:headers({'content-type':'application/json'}),body:JSON.stringify({action:'invoiceCover',id:cid})}).then(function(r){ return r.json(); }).then(function(j){ if(!j.ok||!BCOV[cid]) return; BCOV[cid]={linked:j.linked,open:j.open,sel:{}}; j.linked.forEach(function(r){ BCOV[cid].sel[r.id]=true; }); renderBilling(); }); return; }
    if(b.dataset.bcvs){ var sid=b.dataset.bcvs, P=BCOV[sid]; if(!P||!P.linked) return; var add=[], rem=[];
      P.open.forEach(function(r){ if(P.sel[r.id]) add.push(r.id); }); P.linked.forEach(function(r){ if(!P.sel[r.id]) rem.push(r.id); });
      if(!add.length&&!rem.length){ delete BCOV[sid]; renderBilling(); return; }
      bpost({action:'invoiceCover',id:sid,add:add,remove:rem},b,'حُدّثت الأعمال المشمولة').then(function(j){ if(j.ok) delete BCOV[sid]; }); return; }
    if(b.dataset.bprev){ var id=b.dataset.bprev; if(BPREV[id]){ delete BPREV[id]; renderBilling(); return; }
      fetch(API+'/work?admin=1&invoiceDoc='+encodeURIComponent(id),{headers:headers({}),cache:'no-store'}).then(function(r){ return r.text(); }).then(function(t){ BPREV[id]=t.replace(/src="\/assets\//g,'src="../assets/'); renderBilling(); }); return; }
    if(b.dataset.bsend){ bpost({action:'invoiceSend',id:b.dataset.bsend},b,'أُرسلت الفاتورة إلى العميل'); return; }
    if(b.dataset.bremind){ bpost({action:'invoiceRemind',id:b.dataset.bremind},b,'أُرسل التذكير إلى العميل'); return; }
    if(b.dataset.bpe!==undefined){ BPE=b.dataset.bpe; renderBilling(); return; }
    if(b.dataset.bxe!==undefined){ BXE=b.dataset.bxe; renderBilling(); return; }
    if(b.dataset.bpes){ var be=b.closest('.bpe'); if(noMeth(be.querySelector('[data-emeth]'))) return;
      bpost({action:'invoicePayEdit',id:b.dataset.bpes,index:+b.dataset.i,method:be.querySelector('[data-emeth]').value,date:be.querySelector('[data-edate]').value,note:be.querySelector('[data-enote]').value.trim()},b,'عُدّلت الدفعة على الفاتورة، بلا رسالة للعميل').then(function(j){ if(j.ok) BPE=''; }); return; }
    if(b.dataset.bpay){ var bx=b.closest('.bpay'); if(noMeth(bx.querySelector('[data-pmeth]'))) return; bpost({action:'invoicePay',id:b.dataset.bpay,amount:bx.querySelector('[data-pamt]').value,method:bx.querySelector('[data-pmeth]').value.trim(),date:bx.querySelector('[data-pdate]').value,note:bx.querySelector('[data-pnote]').value.trim()},b,'سُجّلت الدفعة وأُبلغ العميل'); return; }
    if(b.dataset.bunpay){ if(b.dataset.armed!=='1'){ b.dataset.armed='1'; b.textContent='متأكد؟'; return; } bpost({action:'invoiceUnpay',id:b.dataset.bunpay,index:+b.dataset.i},b,'حُذفت الدفعة'); return; }
    if(b.dataset.bst){ var st=b.dataset.bst, body={action:'invoiceStatus',id:b.dataset.id,status:st};
      if(st==='refunded'){ var ri=b.parentNode.querySelector('[data-ramt]'); if(ri.hidden){ ri.hidden=false; ri.focus(); b.textContent='أكّد الاسترداد'; return; } body.amount=ri.value; }
      else if(b.dataset.armed!=='1'){ b.dataset.armed='1'; b.textContent='متأكد؟ اضغط مرة أخرى'; return; }
      bpost(body,b,{cancelled:'أُلغيت الفاتورة',refunded:'سُجّل الاسترداد',reopen:'أُعيد فتح الفاتورة'}[st]); return; }
    if(b.dataset.bdel){ if(b.dataset.armed!=='1'){ b.dataset.armed='1'; b.textContent='متأكد؟'; return; } bpost({action:'invoiceDelete',id:b.dataset.bdel},b,'حُذفت المسودة').then(function(j){ if(j.ok) BOPEN=null; }); return; }
  });
