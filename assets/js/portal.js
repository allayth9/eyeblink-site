/* Eyeblink — the client workspace (Active Clients only; the server checks every request).
   Its own page, workspace:  #w overview · #w/projects · #w/tasks[/filter] · #w/invoices · #w/notifications · #w/settings
   #w/p/ID[/talk|files|report]  project · #w/t/REF  task · #w/new[/ID]  opens the new-task window over the page */
(function(){
  var root=document.documentElement, lang=root.lang==='en'?'en':'ar', AR=lang==='ar';
  var BASE=document.body.getAttribute('data-base')||'', API=BASE+'api/';
  var T={
    ar:{ws:'مساحة العمل',wsP:'مشاريعك ومهامك ومواعيدها في مكان واحد.',projects:'المشاريع',recent:'آخر المهام',activity:'آخر النشاطات',upcoming:'المواعيد القادمة',
      k:{active:'مشاريع نشطة',progress:'قيد التنفيذ',review:'بانتظار مراجعتك',fresh:'طلبات جديدة',done:'مكتملة',dates:'مواعيد قادمة'},
      empty:'لم يفتح الاستوديو مشروعاً لك بعد. سيصلك بريد إلكتروني فور فتح المشروع، وستتمكن من إرسال مهامك إليه من هنا.',noTasks:'لا توجد مهام بعد.',noAct:'لا يوجد نشاط بعد.',noDates:'لا توجد مواعيد مؤكدة قادمة.',
      newTask:'مهمة جديدة',open:'فتح',back:'رجوع',all:'الكل',task:'المهمة',project:'المشروع',status:'الحالة',req:'الموعد المطلوب',conf:'الموعد المؤكد',upd:'آخر تحديث',
      confNone:'يحدّده الاستوديو بعد المراجعة',reqNone:'دون موعد محدد',start:'البداية',end:'النهاية',services:'الخدمات المتفق عليها',openTasks:'مهام مفتوحة',doneTasks:'مكتملة',
      f:{h:'مهمة جديدة',title:'عنوان المهمة',type:'نوع المهمة',desc:'وصف المهمة',details:'تفاصيل المطلوب تنفيذه',date:'الموعد الذي ترغب في الاستلام فيه (Requested Delivery Date)',dateHint:'يراجع الاستوديو الطلب ثم يؤكّد الموعد النهائي.',
        prio:'الأولوية',links:'الملفات والمراجع (روابط)',linkLabel:'وصف الرابط',linkUrl:'الرابط (Google Drive، فيديو، مرجع…)',addLink:'+ رابط آخر',notes:'تعليمات إضافية: ملاحظات، تفاصيل إبداعية، توجيهات، أمثلة',
        preview:'معاينة الطلب',edit:'تعديل',send:'أرسل المهمة',sending:'جارٍ الإرسال…',need:'اكتب عنوان المهمة.',bad:'تحقّق من الموعد (اليوم أو ما بعده).',sent:'وصلت المهمة إلى الاستوديو.'},
      p:{normal:'عادية',high:'عالية',urgent:'عاجلة'},
      types:{program:'برنامج',design:'تصاميم',once:'مشروع لمرة واحدة',monthly:'تعاون شهري',campaign:'حملة إعلانية',content:'إدارة محتوى',editing:'مونتاج فيديوهات',motion:'موشن غرافيك',commercial:'إنتاج تجاري',custom:'مشروع مخصص'},
      pst:{active:'نشط',paused:'متوقف مؤقتاً',completed:'منتهٍ',archived:'مؤرشف'},
      st:{new:'طلب جديد',review:'قيد المراجعة',info:'بانتظار معلوماتك',accepted:'تم القبول',progress:'قيد التنفيذ',feedback:'بانتظار ملاحظاتك',revision:'تعديلات مطلوبة',final:'التسليم النهائي',completed:'مكتملة',rejected:'مرفوضة',cancelled:'ملغاة'},
      infoH:'يحتاج الاستوديو إلى معلومات منك',reply:'ردّك',replyBtn:'أرسل الرد',rejH:'سبب الرفض',noteH:'ملاحظة الاستوديو',
      change:'اطلب تغيير الموعد',changeH:'تغيير موعد التسليم',newDate:'الموعد الجديد الذي تطلبه',why:'السبب',changeSend:'أرسل الطلب',changePend:'طلبتَ تغيير الموعد إلى ',changeWait:' — بانتظار قرار الاستوديو.',
      cancel:'إلغاء المهمة',cancelSure:'هل أنت متأكد؟ اضغط مرة أخرى للإلغاء',desc:'الوصف',details:'التفاصيل',notes:'تعليمات إضافية',links:'الروابط',log:'سجل المهمة',by:{studio:'الاستوديو'},
      a:{task_created:'أرسل مهمة جديدة',status:'غيّر الحالة إلى',date_changed:'غيّر الموعد المؤكد إلى',info_provided:'أرسل المعلومات المطلوبة',date_change_requested:'طلب تغيير الموعد إلى',date_change_decided_ok:'وافق على الموعد الجديد',date_change_decided_no:'أبقى الموعد كما هو',project_created:'فتح المشروع',project_updated:'حدّث المشروع',delivered:'سلّم',approved:'وافق على',changes_requested:'طلب تعديلات على',comment:'علّق',commentP:'كتب في نقاش المشروع',file_added:'أضاف ملفاً',file_removed:'حذف ملفاً',points:'نقاط'},
      err:'حدث خطأ، يُرجى المحاولة مرة أخرى.',saved:'تم.',
      dl:{h:'التسليمات',none:'لا يوجد تسليم بعد. ستظهر النسخة الأولى هنا، وسيصلك بها بريد إلكتروني.',open:'افتح الملف',preview:'شغّل المعاينة',history:'النسخ السابقة',fin:'النهائية',
        st:{sent:'بانتظار ردّك',approved:'تمت الموافقة',changes:'طُلبت تعديلات',superseded:'نسخة أقدم'},approve:'أوافق على هذه النسخة',approveFinal:'أوافق على التسليم النهائي',sure:'هل أنت متأكد؟ اضغط مرة أخرى',
        changes:'أطلب تعديلات',chH:'ما التعديلات المطلوبة؟',chHint:'اكتب كل تعديل في سطر مستقل. وإن كان التعديل على لحظة معيّنة في الفيديو، فأضف التوقيت (مثلاً 00:12).',point:'ما الذي تريد تعديله؟',addPoint:'+ تعديل آخر',
        general:'ملاحظة عامة (اختياري)',send:'أرسل التعديلات',need:'اكتب تعديلاً واحداً على الأقل.',badTc:'اكتب التوقيت بهذا الشكل: 00:12 أو 1:02:30',round:'جولة التعديل',yours:'ملاحظاتك',studio:'من الاستوديو',
        okMsg:'وصلت موافقتك إلى الاستوديو.',chMsg:'وصلت التعديلات إلى الاستوديو.',done:'تم',finalNote:'الموافقة على التسليم النهائي تُغلق المهمة بوصفها مكتملة.',working:'يعمل الاستوديو على النسخة التالية.'},
      cm:{h:'التعليقات',talk:'نقاش المشروع',talkP:'لأي سؤال أو فكرة تخص المشروع ككل. أما التعليقات الخاصة بمهمة معيّنة فمكانها صفحة المهمة.',none:'لا توجد تعليقات بعد.',ph:'اكتب تعليقك…',send:'إرسال',del:'حذف',link:'رابط (اختياري)',you:'أنت'},
      fl:{cats:{all:'الكل',brand:'الهوية البصرية',raw:'مواد خام',reference:'مراجع',document:'مستندات',delivered:'التسليمات',other:'أخرى'},add:'+ أضف رابطاً خارجياً',title:'اسم الملف',url:'الرابط (Google Drive، Dropbox، WeTransfer…)',
        note:'ملاحظة (اختياري)',cat:'التصنيف',save:'أضف الملف',none:'لا توجد ملفات هنا بعد.',hint:'تُحفظ الملفات على شكل روابط: ارفعها على Google Drive (أو غيره) وألصق رابط المشاركة.',badUrl:'يجب أن يبدأ الرابط بـ https://',del:'حذف',studio:'الاستوديو'},
      tabs:{tasks:'المهام',talk:'النقاشات',files:'الملفات'},waiting:'بانتظار ردّك',waitingP:'تحتاج هذه المهام إلى موافقتك أو ملاحظاتك أو معلومات منك.',
      nt:{h:'الإشعارات',all:'تعليم الكل كمقروء',none:'لا توجد إشعارات بعد.',set:'إعدادات الإشعارات',bell:'الإشعارات'},
      pf:{h:'إعدادات الإشعارات',p:'إشعارات الموقع (الجرس) مفعّلة دائماً. اختر ما تريد أن يصلك أيضاً عبر البريد الإلكتروني وواتساب.',inapp:'في الموقع',email:'البريد',wa:'واتساب',save:'حفظ الإعدادات',saved:'حُفظت الإعدادات.',
        cats:{billing:['الفواتير والمدفوعات','فاتورة جديدة، وتأكيد الدفع، وتذكير الاستحقاق'],tasks:['تحديثات المهام','القبول، والمواعيد، وبدء التنفيذ، والإنجاز'],requests:['طلبات المعلومات','عندما يحتاج الاستوديو إلى شيء منك لإكمال المهمة'],deliveries:['التسليمات','نسخة جديدة أو تسليم نهائي جاهز للمراجعة'],comments:['التعليقات','ردود الاستوديو على المهام والنقاشات'],projects:['المشاريع والملفات','مشروع جديد أو ملف أضافه الاستوديو']},
        waH:'إشعارات واتساب',waOff:'لم يُفعّل الاستوديو واتساب بعد. يمكنك إعداد رقمك وموافقتك الآن، وستبدأ الإشعارات التي اخترتها بالوصول فور تفعيله.',
        phone:'رقم واتساب مع رمز الدولة',consent:'أوافق على تلقّي إشعارات عن مشاريعي ومهامي من Eyeblink Studio عبر واتساب على هذا الرقم، ويمكنني إيقافها في أي وقت.',
        on:'فعّل إشعارات واتساب',stop:'أوقف إشعارات واتساب',active:'مفعّلة على الرقم ',since:' منذ ',stopHint:'يمكنك إيقافها من هنا في أي وقت، أو بالرد على أي رسالة منا بكلمة «إيقاف».',
        needPhone:'اكتب الرقم مع رمز الدولة، مثلاً ‎+9665xxxxxxxx',needConsent:'يجب أن توافق أولاً لكي نراسلك عبر واتساب.',onMsg:'فُعّلت إشعارات واتساب.',offMsg:'أُوقفت إشعارات واتساب.',stopped:'أوقفتَها بتاريخ '},
      bl:{h:'الفواتير',p:'فواتير تعاونك مع الاستوديو وحالة كل منها. يمكنك فتح أي فاتورة وحفظها بصيغة PDF.',none:'لا توجد فواتير بعد.',no:'رقم الفاتورة',issued:'تاريخ الإصدار',due:'الاستحقاق',total:'الإجمالي',bal:'المتبقي',view:'عرض',
        open:'مستحقة',overdue:'متأخرة',paidAll:'المدفوع',strip:'لديك فواتير مستحقة',stripP:'افتح صفحة الفواتير لمراجعتها.',save:'حفظ PDF',close:'إغلاق',
        st:{pending:'بانتظار الدفع',partial:'مدفوعة جزئياً',paid:'مدفوعة',overdue:'متأخرة',cancelled:'ملغاة',refunded:'مستردة'}},
      x:{quota:'الحصة الشهرية',quotaOf:' من ',thisMonth:' هذا الشهر',over:'خارج الحصة',overNote:'وصلت مهام هذا الشهر إلى الحصة المتفق عليها. يمكنك إرسال المهمة، وسيتواصل معك الاستوديو بشأن احتسابها.',
        drive:'مجلد المشروع على Google Drive',rec:'الجدول الدوري',recP:'مهام يضيفها الاستوديو تلقائياً وفق الاتفاق.',every:{week:'أسبوعياً',month:'شهرياً'},next:'المرة القادمة',recBadge:'دورية',
        dows:['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'],dom:'يوم ',report:'التقرير الشهري',repP:'ملخّص ما أُنجز في المشروع خلال الشهر.',
        k:{created:'مهام جديدة',completed:'مكتملة',versions:'نسخ مُسلّمة',rounds:'جولات تعديل',ontime:'في الموعد',open:'مفتوحة الآن'},doneList:'المهام المكتملة',none:'لا شيء خلال هذا الشهر.',inv:'الفواتير الصادرة',pdf:'حفظ PDF',
        brief:'الموجز الإبداعي',briefHint:'اختياري، لكنه يختصر وقت المراجعة كثيراً.',
        b:{goal:'الهدف من الفيديو',audience:'الجمهور المستهدف',format:'المقاس',duration:'المدة التقريبية',tone:'الأسلوب والإحساس',message:'الرسالة الأساسية',cta:'الدعوة إلى اتخاذ إجراء',music:'الموسيقى والصوت',brand:'مكتبة الهوية'},
        fmts:['9:16 عمودي (ريلز وستوري)','16:9 أفقي (يوتيوب)','1:1 مربع','4:5 منشور']}},
    en:{ws:'Workspace',wsP:'Your projects, tasks and their dates in one place.',projects:'Projects',recent:'Recent tasks',activity:'Latest activity',upcoming:'Upcoming dates',
      k:{active:'Active projects',progress:'In progress',review:'Awaiting your review',fresh:'New requests',done:'Completed',dates:'Upcoming dates'},
      empty:'The studio has not opened a project for you yet. You will get an e-mail when it does, and you can send tasks to it from here.',noTasks:'No tasks yet.',noAct:'No activity yet.',noDates:'No confirmed dates coming up.',
      newTask:'New task',open:'Open',back:'Back',all:'All',task:'Task',project:'Project',status:'Status',req:'Requested date',conf:'Confirmed date',upd:'Last update',
      confNone:'Set by the studio after review',reqNone:'No specific date',start:'Start',end:'End',services:'Agreed services',openTasks:'Open tasks',doneTasks:'Completed',
      f:{h:'New task',title:'Task title',type:'Task type',desc:'Task description',details:'What needs to be done',date:'When you would like to receive it (Requested Delivery Date)',dateHint:'The studio reviews the request and confirms the final date.',
        prio:'Priority',links:'Files and references (links)',linkLabel:'Link label',linkUrl:'Link (Google Drive, video, reference…)',addLink:'+ Another link',notes:'Extra instructions: notes, creative direction, guidance, examples',
        preview:'Preview request',edit:'Edit',send:'Send task',sending:'Sending…',need:'Write a task title.',bad:'Check the date (today or later).',sent:'Your task reached the studio.'},
      p:{normal:'Normal',high:'High',urgent:'Urgent'},
      types:{program:'Program',design:'Design',once:'One-off project',monthly:'Monthly collaboration',campaign:'Ad campaign',content:'Content management',editing:'Video editing',motion:'Motion graphics',commercial:'Commercial production',custom:'Custom project'},
      pst:{active:'Active',paused:'Paused',completed:'Finished',archived:'Archived'},
      st:{new:'New request',review:'Under review',info:'Awaiting your information',accepted:'Accepted',progress:'In progress',feedback:'Awaiting your feedback',revision:'Revision requested',final:'Final delivery',completed:'Completed',rejected:'Rejected',cancelled:'Cancelled'},
      infoH:'The studio needs some information',reply:'Your reply',replyBtn:'Send reply',rejH:'Reason',noteH:'Note from the studio',
      change:'Ask to change the date',changeH:'Change the delivery date',newDate:'The date you are asking for',why:'Reason',changeSend:'Send request',changePend:'You asked to move the date to ',changeWait:' — waiting for the studio.',
      cancel:'Cancel task',cancelSure:'Sure? Click again to cancel',desc:'Description',details:'Details',notes:'Extra instructions',links:'Links',log:'Task history',by:{studio:'Studio'},
      a:{task_created:'sent a new task',status:'changed the status to',date_changed:'changed the confirmed date to',info_provided:'sent the requested information',date_change_requested:'asked to move the date to',date_change_decided_ok:'approved the new date',date_change_decided_no:'kept the date',project_created:'opened the project',project_updated:'updated the project',delivered:'delivered',approved:'approved',changes_requested:'asked for changes on',comment:'commented',commentP:'wrote in the project discussion',file_added:'added a file',file_removed:'removed a file',points:'points'},
      err:'Something went wrong. Try again.',saved:'Done.',
      dl:{h:'Deliveries',none:'Nothing delivered yet. The first version will appear here and you will get an e-mail.',open:'Open file',preview:'Play preview',history:'Earlier versions',fin:'Final',
        st:{sent:'Awaiting your reply',approved:'Approved',changes:'Changes requested',superseded:'Older version'},approve:'Approve this version',approveFinal:'Approve the final delivery',sure:'Sure? Click again',
        changes:'Request changes',chH:'What should change?',chHint:'One change per line. If it is about a moment in the video, add the timecode (e.g. 00:12).',point:'What should change?',addPoint:'+ Another change',
        general:'General note (optional)',send:'Send changes',need:'Write at least one change.',badTc:'Write the timecode like 00:12 or 1:02:30',round:'Revision round',yours:'Your notes',studio:'From the studio',
        okMsg:'Your approval reached the studio.',chMsg:'Your changes reached the studio.',done:'Done',finalNote:'Approving the final delivery closes the task as completed.',working:'The studio is working on the next version.'},
      cm:{h:'Comments',talk:'Project discussion',talkP:'For questions and ideas about the project as a whole. Comments about one task go on that task.',none:'No comments yet.',ph:'Write a comment…',send:'Send',del:'Delete',link:'Link (optional)',you:'You'},
      fl:{cats:{all:'All',brand:'Brand identity',raw:'Raw footage',reference:'References',document:'Documents',delivered:'Deliveries',other:'Other'},add:'+ Add an external link',title:'File name',url:'Link (Google Drive, Dropbox, WeTransfer…)',
        note:'Note (optional)',cat:'Category',save:'Add file',none:'No files here yet.',hint:'Files are kept as links: upload to Google Drive (or similar) and paste the share link.',badUrl:'The link must start with https://',del:'Delete',studio:'Studio'},
      tabs:{tasks:'Tasks',talk:'Discussion',files:'Files'},waiting:'Waiting for you',waitingP:'These tasks need your approval, notes or information.',
      nt:{h:'Notifications',all:'Mark all as read',none:'No notifications yet.',set:'Notification settings',bell:'Notifications'},
      pf:{h:'Notification settings',p:'Site notifications (the bell) are always on. Choose what should also reach you by e-mail and WhatsApp.',inapp:'On site',email:'E-mail',wa:'WhatsApp',save:'Save settings',saved:'Settings saved.',
        cats:{billing:['Invoices & payments','A new invoice, payment confirmations, due-date reminders'],tasks:['Task updates','Acceptance, dates, work started, completion'],requests:['Information requests','When the studio needs something from you'],deliveries:['Deliveries','A new version or the final delivery is ready'],comments:['Comments','Studio replies on tasks and discussions'],projects:['Projects & files','A new project or a file the studio added']},
        waH:'WhatsApp notifications',waOff:'The studio has not switched WhatsApp on yet. You can set up your number and consent now; notifications you choose start as soon as it is on.',
        phone:'WhatsApp number with country code',consent:'I agree to receive notifications about my projects and tasks from Eyeblink Studio on WhatsApp at this number. I can stop them at any time.',
        on:'Turn on WhatsApp notifications',stop:'Stop WhatsApp notifications',active:'On for ',since:' since ',stopHint:'Stop them here at any time, or reply STOP to any of our messages.',
        needPhone:'Write the number with its country code, e.g. +44 7xxx xxxxxx',needConsent:'Please agree first so we can message you on WhatsApp.',onMsg:'WhatsApp notifications are on.',offMsg:'WhatsApp notifications are off.',stopped:'Stopped on '},
      bl:{h:'Invoices',p:'Invoices for your work with the studio and where each one stands. Open any invoice and save it as PDF.',none:'No invoices yet.',no:'Invoice no.',issued:'Issued',due:'Due',total:'Total',bal:'Balance',view:'View',
        open:'Due',overdue:'Overdue',paidAll:'Paid',strip:'You have invoices due',stripP:'Open the invoices page to review them.',save:'Save PDF',close:'Close',
        st:{pending:'Awaiting payment',partial:'Partially paid',paid:'Paid',overdue:'Overdue',cancelled:'Cancelled',refunded:'Refunded'}},
      x:{quota:'Monthly quota',quotaOf:' of ',thisMonth:' this month',over:'Over quota',overNote:'This month’s tasks have reached the agreed quota. You can still send it; the studio will talk to you about how it is counted.',
        drive:'Project folder on Google Drive',rec:'Recurring schedule',recP:'Tasks the studio adds automatically, as agreed.',every:{week:'Weekly',month:'Monthly'},next:'Next',recBadge:'Recurring',
        dows:['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],dom:'Day ',report:'Monthly report',repP:'A summary of what was done in the project during the month.',
        k:{created:'New tasks',completed:'Completed',versions:'Versions delivered',rounds:'Revision rounds',ontime:'On time',open:'Open now'},doneList:'Completed tasks',none:'Nothing this month.',inv:'Invoices issued',pdf:'Save PDF',
        brief:'Creative brief',briefHint:'Optional, but it saves a lot of review time.',
        b:{goal:'Goal of the video',audience:'Target audience',format:'Format',duration:'Approximate length',tone:'Style and feel',message:'Key message',cta:'Call to action',music:'Music and sound',brand:'Brand library'},
        fmts:['9:16 vertical (Reels, Stories)','16:9 horizontal (YouTube)','1:1 square','4:5 feed post']}}
  }[lang];
  var OPEN=['new','review','info','accepted','progress','feedback','revision','final'];
  function esc(t){ return String(t==null?'':t).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]}); }
  function L(v){ return v==null?'':(typeof v==='object'&&!Array.isArray(v))?(v[lang]||v.ar||v.en||''):v; }
  function C(){ return window.EBC||{}; }
  function api(q,body){ var o={credentials:'same-origin',cache:'no-store',headers:{}}; if(body){ o.method='POST'; o.headers['content-type']='application/json'; o.body=JSON.stringify(body); }
    return fetch(API+'work'+(q||''),o).then(function(r){ return r.json().catch(function(){return {ok:false};}).then(function(j){ j._s=r.status; return j; }); }).catch(function(){ return {ok:false,_net:true}; }); }
  function mo8(at,d){ return at&&window.EBTime? EBTime.fmt(at) : d8(d); }   // a moment in the client's own time (with the zone's name), else the day
  function d8(s){ if(!s) return ''; try{ return new Date(s.length===10?s+'T12:00:00Z':s).toLocaleDateString(AR?'ar-u-nu-latn':'en-GB',{day:'numeric',month:'short',year:'numeric'}); }catch(_){ return s; } }
  function ago(s){ try{ return new Date(s).toLocaleString(AR?'ar-u-nu-latn':'en-GB',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}); }catch(_){ return s; } }
  function pill(st){ return '<span class="tpill s-'+esc(st)+'">'+esc(T.st[st]||st)+'</span>'; }
  function prio(p){ var lab=L(((C().workspace||{}).priorities||{})[p])||T.p[p]||p; return p&&p!=='normal'?'<span class="tprio p-'+esc(p)+'">'+esc(lab)+'</span>':''; }
  function linksHTML(ls){ return (ls||[]).map(function(l){ return '<a class="wlink" href="'+esc(l.url)+'" target="_blank" rel="noopener noreferrer"><span>'+esc(l.label||l.url.replace(/^https?:\/\//,'').slice(0,48))+'</span></a>'; }).join(''); }
  function para(t){ return esc(t).replace(/(https?:\/\/[^\s<]+)/g,'<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>').replace(/\n/g,'<br>'); }
  function paraTc(t){ return para(t).replace(/(^|[\s(>])((?:\d{1,2}:)?\d{1,2}:\d{2})(?=$|[\s.,،)<])/g,'$1<span class="wtc">$2</span>'); }   // timecodes in comments
  function actText(a){ var d=a.data||{}, who=a.actor==='studio'?T.by.studio:(a.actor_name||a.actor), k=a.kind, w='';
    if(k==='status') w=T.a.status+' «'+(T.st[d.to]||d.to)+'»'+(d.confirmed_date?' · '+T.conf+': '+d8(d.confirmed_date):'');
    else if(k==='date_changed') w=T.a.date_changed+' '+d8(d.to);
    else if(k==='date_change_requested') w=T.a.date_change_requested+' '+d8(d.date);
    else if(k==='date_change_decided') w=d.approved?T.a.date_change_decided_ok+' ('+d8(d.to)+')':T.a.date_change_decided_no;
    else if(k==='task_created') w=T.a.task_created+(d.title?' «'+d.title+'»':'');
    else if(k==='project_created'||k==='project_updated') w=T.a[k]+(d.name?' «'+d.name+'»':'');
    else if(k==='delivered'||k==='approved') w=T.a[k]+' '+(d.final?T.dl.fin:d.label);
    else if(k==='changes_requested') w=T.a[k]+' '+d.label+(d.points?' ('+d.points+' '+T.a.points+')':'');
    else if(k==='point_status') w=RV.stAct+(d.t?' ['+d.t+']':'')+' '+d.label+': «'+(RV.st[d.to]||d.to)+'»';
    else if(k==='point_added') w=RV.addAct+' '+d.label+(d.t?' ['+d.t+']':'');
    else if(k==='comment') w=(d.scope==='project'?T.a.commentP:T.a.comment)+(d.text?': '+d.text:'');
    else if(k==='file_added'||k==='file_removed') w=T.a[k]+(d.title?' «'+d.title+'»':'');
    else w=T.a[k]||k;
    return '<li><i class="'+(a.actor==='studio'?'s':'c')+'"></i><div><b>'+esc(who)+'</b> '+esc(w)+(a.task_ref?' · <a href="#w/t/'+esc(a.task_ref)+'"><bdi dir="ltr">'+esc(a.task_ref)+'</bdi></a>':'')+
      (d.note?'<p class="muted small">'+para(d.note)+'</p>':'')+(k==='info_provided'&&d.text?'<p class="muted small">'+para(d.text)+'</p>':'')+'<small>'+esc(ago(a.at))+'</small></div></li>'; }
  var NT={ar:{accept:function(d,t){return 'قُبلت مهمة '+t+(d.date?' · موعد التسليم المؤكد '+d8(d.date):'');},info:function(d,t){return 'يحتاج الاستوديو إلى معلومات منك لمهمة '+t;},reject:function(d,t){return 'بخصوص مهمة '+t+': تعذّر تنفيذها كما طُلبت';},
      progress:function(d,t){return 'بدأ تنفيذ '+t;},status:function(d,t){return 'أصبحت حالة '+t+' «'+(T.st[d.status]||d.status)+'»';},date:function(d,t){return 'أصبح موعد تسليم '+t+' '+d8(d.date);},dateNo:function(d,t){return 'بقي موعد تسليم '+t+' '+d8(d.date);},
      completed:function(d,t){return 'اكتملت مهمة '+t;},deliver:function(d,t){return d.final?'التسليم النهائي لـ'+t+' جاهز للمراجعة':'النسخة '+d.label+' من '+t+' جاهزة للمراجعة';},comment:function(d,t){return 'تعليق جديد من الاستوديو على '+t;},
      project:function(d){return 'فتح الاستوديو لك مشروع «'+d.name+'»';},file:function(d){return 'أضاف الاستوديو ملف «'+d.file+'» إلى مشروع «'+d.name+'»';},
      invoice:function(d){return 'فاتورة جديدة '+d.no;},invoicePaid:function(d){return 'وصلت دفعتك للفاتورة '+d.no;},invoiceDue:function(d){return 'الفاتورة '+d.no+' متأخرة';},invoiceSoon:function(d){return 'تذكير ودّي: يحلّ موعد استحقاق الفاتورة '+d.no+(d.due?' في '+d8(d.due):' قريباً');},invoiceFollow:function(d){return 'نتابع معك بخصوص الفاتورة '+d.no;},
      recurring:function(d,t){return 'مهمة دورية جديدة '+t+(d.date?' · التسليم '+d8(d.date):'');},added:function(d,t){return 'أضاف الاستوديو '+(!(d.count>1)?'مهمة ':d.count===2?'مهمتين ':d.count<=10?d.count+' مهام ':d.count+' مهمة ')+t+' إلى '+(d.to||'مشروعك')+(d.date?' · موعد التسليم المبدئي '+d8(d.date):'');},extras:function(d,t){return 'إضافة على '+t+' بانتظار موافقتك';},reviewWaiting:function(d,t){return (d.final?'التسليم النهائي لـ'+t:'النسخة '+d.label+' من '+t)+' بانتظار رأيك متى سنح وقتك';},infoWaiting:function(d,t){return 'ما زلنا بانتظار بعض التفاصيل لبدء '+t;},periodReport:function(d){return 'تقريرك جاهز: ما أنجزناه '+(d.name||'');},report:function(d){return 'التقرير الشهري لمشروع «'+d.name+'» جاهز';}},
    en:{accept:function(d,t){return 'Task '+t+' accepted'+(d.date?' · confirmed for '+d8(d.date):'');},info:function(d,t){return 'The studio needs information for '+t;},reject:function(d,t){return 'About '+t+': we can\'t take it as requested';},
      progress:function(d,t){return 'Work started on '+t;},status:function(d,t){return t+' is now “'+(T.st[d.status]||d.status)+'”';},date:function(d,t){return 'Delivery date of '+t+' is now '+d8(d.date);},dateNo:function(d,t){return 'Delivery date of '+t+' stays '+d8(d.date);},
      completed:function(d,t){return t+' is complete';},deliver:function(d,t){return d.final?'Final delivery of '+t+' is ready for review':'Version '+d.label+' of '+t+' is ready for review';},comment:function(d,t){return 'New comment from the studio on '+t;},
      project:function(d){return 'The studio opened the project “'+d.name+'”';},file:function(d){return 'The studio added “'+d.file+'” to “'+d.name+'”';},
      invoice:function(d){return 'New invoice '+d.no;},invoicePaid:function(d){return 'Payment received for invoice '+d.no;},invoiceDue:function(d){return 'Invoice '+d.no+' is overdue';},invoiceSoon:function(d){return 'A gentle reminder: invoice '+d.no+' is due '+(d.due?'on '+d8(d.due):'soon');},invoiceFollow:function(d){return 'Following up on invoice '+d.no;},
      recurring:function(d,t){return 'Recurring task '+t+' added'+(d.date?' · due '+d8(d.date):'');},added:function(d,t){return 'The studio added '+(d.count>1?d.count+' tasks ':'a task ')+t+' to '+(d.to||'your project')+(d.date?' · provisional delivery '+d8(d.date):'');},extras:function(d,t){return 'An addition on '+t+' awaits your approval';},reviewWaiting:function(d,t){return (d.final?'The final delivery of '+t:'Version '+d.label+' of '+t)+' is waiting for your review whenever you have a moment';},infoWaiting:function(d,t){return 'We are still waiting for a few details to start '+t;},periodReport:function(d){return 'Your report is ready: what we did '+(d.name||'');},report:function(d){return 'The monthly report for “'+d.name+'” is ready';}}}[lang];
  // every message about a task names its project: «حلقة 4» ضمن برنامج «محراب»
  function nText(n){ var d=n.data||{}, f=NT[n.kind]; return f?f(d,(AR?'«'+(d.title||'')+'»':'“'+(d.title||'')+'”')+(d.w&&n.kind!=='added'?d.w:'')):(AR?'تحديث جديد':'A new update'); }
  function toast(t){ document.querySelectorAll('body>.toast').forEach(function(x){ x.remove(); });   // a new word replaces the last, never on top of it
    var d=document.createElement('div'); d.className='toast'; d.textContent=t; document.body.appendChild(d); setTimeout(function(){ d.remove(); },2600); }

  /* ======== the workspace page (workspace): its own bar, colour per section ======== */
  var host=null, shell=null, DASH=null, CUR='overview';
  var U2=AR?{more:'المزيد',nav:{overview:'الرئيسية',projects:'المشاريع',tasks:'المهام',invoices:'الفواتير',notifications:'الإشعارات',settings:'الإعدادات'},hi:'أهلاً',hiP:'هذه مساحة عملك مع Eyeblink Studio: مشاريعك ومهامك ومواعيدها وتسليماتها في مكان واحد.',
      g:{login:'سجّل دخولك لفتح مساحة العمل.',client:'مساحة العمل متاحة للعملاء المتعاقدين مع الاستوديو. إن كان لديك تعاون مستمر معنا، فاطلب الوصول من صفحة حسابك.',in:'تسجيل الدخول',acct:'صفحة حسابي'},
      allTasks:'كل المهام',allTasksP:'جميع مهامك في كل المشاريع، مع حالتها ومواعيدها.',search:'ابحث في المهام…',allProj:'كل المشاريع',
      f:{all:'الكل',fresh:'جديدة',progress:'قيد التنفيذ',waiting:'بانتظار ردّك',done:'مكتملة',closed:'ملغاة ومرفوضة',upcoming:'مواعيد قادمة'},none:'لا توجد مهام تطابق هذا الاختيار.',
      projectsP:'كل مشاريعك مع الاستوديو، وحصة كل منها هذا الشهر.',showAll:'عرض المنتهية أيضاً',
      ntP:'كل ما وصلك من الاستوديو، مرتّباً حسب الوقت.',today:'اليوم',yesterday:'أمس',earlier:'أقدم',ntAll:'الكل',
      nt:{tasks:'المهام',requests:'طلبات المعلومات',deliveries:'التسليمات',comments:'التعليقات',projects:'المشاريع',billing:'الفواتير'},
      nw:{h:'مهام جديدة',p:'أضف مهمة واحدة أو عدة مهام دفعة واحدة، وكلها تصل إلى الاستوديو معاً.',card:'المهمة',add:'+ أضف مهمة أخرى',copy:'تبدأ المهمة الجديدة بنوع المهمة السابقة وموعدها وأولويتها.',
        rm:'إزالة',more:'تفاصيل وروابط وموجز إبداعي',review:'معاينة وإرسال',count:function(n){ return n===1?'مهمة واحدة':n===2?'مهمتان':n+' مهام'; },max:'الحد الأقصى 10 مهام في الإرسال الواحد.',
        sendAll:function(n){ return n===1?'أرسل المهمة':'أرسل '+(n===2?'المهمتين':n+' مهام'); },sentAll:function(n){ return n===1?'وصلت المهمة إلى الاستوديو.':'وصلت '+(n===2?'المهمتان':n+' مهام')+' إلى الاستوديو.'; },noProj:'لا يوجد مشروع نشط بعد لإرسال المهام إليه.'}}
    :{more:'More',nav:{overview:'Home',projects:'Projects',tasks:'Tasks',invoices:'Invoices',notifications:'Notifications',settings:'Settings'},hi:'Hi',hiP:'Your workspace with Eyeblink Studio: projects, tasks, dates and deliveries in one place.',
      g:{login:'Sign in to open your workspace.',client:'The workspace is for clients with an ongoing agreement with the studio. If that is you, request access from your account page.',in:'Sign in',acct:'My account'},
      allTasks:'All tasks',allTasksP:'Every task across your projects, with status and dates.',search:'Search tasks…',allProj:'All projects',
      f:{all:'All',fresh:'New',progress:'In progress',waiting:'Waiting for you',done:'Completed',closed:'Cancelled & rejected',upcoming:'Upcoming dates'},none:'No tasks match this view.',
      projectsP:'All your projects with the studio, and this month’s quota for each.',showAll:'Show finished too',
      ntP:'Everything the studio sent you, newest first.',today:'Today',yesterday:'Yesterday',earlier:'Earlier',ntAll:'All',
      nt:{tasks:'Tasks',requests:'Information requests',deliveries:'Deliveries',comments:'Comments',projects:'Projects',billing:'Invoices'},
      nw:{h:'New tasks',p:'Add one task or several at once — they all reach the studio together.',card:'Task',add:'+ Add another task',copy:'A new task starts with the previous task’s type, date and priority.',
        rm:'Remove',more:'Details, links and creative brief',review:'Review and send',count:function(n){ return n===1?'1 task':n+' tasks'; },max:'Up to 10 tasks in one go.',
        sendAll:function(n){ return n===1?'Send task':'Send '+n+' tasks'; },sentAll:function(n){ return n===1?'Your task reached the studio.':n+' tasks reached the studio.'; },noProj:'There is no active project to send tasks to yet.'}};
  var SVG=function(d){ return '<svg viewBox="0 0 24 24" aria-hidden="true">'+d+'</svg>'; };
  var ICO={overview:SVG('<path d="M4 13.5 12 5l8 8.5"/><path d="M6.5 11.5V19h11v-7.5"/>'),projects:SVG('<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>'),
    tasks:SVG('<path d="M9 6.5h11M9 12h11M9 17.5h11"/><path d="m3.8 6.5 1.3 1.3 2.2-2.6M3.8 12l1.3 1.3 2.2-2.6M3.8 17.5l1.3 1.3 2.2-2.6"/>'),invoices:SVG('<path d="M6 3.5h9l3 3v14l-2-1.2-2 1.2-2-1.2-2 1.2-2-1.2-2 1.2z"/><path d="M9 9h6M9 12.5h6M9 16h3.5"/>'),
    notifications:SVG('<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>'),settings:SVG('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>'),
    plus:SVG('<path d="M12 5v14M5 12h14"/>'),fresh:SVG('<path d="M12 4.5v15M4.5 12h15"/>'),progress:SVG('<path d="M12 4a8 8 0 1 0 8 8"/><path d="M12 8v4l2.5 2.5"/>'),waiting:SVG('<path d="M5 12.5 9.5 17 19 7.5"/>'),
    done:SVG('<circle cx="12" cy="12" r="8"/><path d="m8.5 12.3 2.4 2.4 4.6-5"/>'),dates:SVG('<rect x="4" y="5.5" width="16" height="14" rx="3"/><path d="M8 3.5v4M16 3.5v4M4 10h16"/>'),arrow:SVG('<path d="M15 6l-6 6 6 6"/>'),more:SVG('<circle cx="5.5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18.5" cy="12" r="1.6"/>'),chev:'<svg class="wm-c" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>'};
  var TYPEC={program:'#3FE0E8',design:'#B39BFF',monthly:'#A78BFA',campaign:'#F5C66B',content:'#5EF0B0',editing:'#6E8BFF',motion:'#E07BE0',commercial:'#FFC56B',once:'#3FE0E8',custom:'#7DD3FC'};
  var PAL=['#6E8BFF','#E07BE0','#3FE0E8','#F5C66B','#5EF0B0','#A78BFA','#FF7AB6','#7DD3FC','#FFC56B','#8FA2FF'];
  // four sections in order of use; notifications live in the bell, settings in the account menu, «new task» is the main button
  var NAV=[['overview','#w'],['tasks','#w/tasks'],['projects','#w/projects'],['invoices','#w/invoices']];
  // the bar: three main sections always in view; invoices, notifications and settings sit inline on wide screens
  // and behind «More» on narrow ones (one set of links, never duplicated)
  var MAIN=NAV, MORE=[];
  function navA(n){ return '<a class="c-'+n[0]+'" data-s="'+n[0]+'" href="'+n[1]+'">'+ICO[n[0]]+'<span>'+U2.nav[n[0]]+'</span>'+(n[0]==='notifications'?'<b class="wn-n" hidden></b>':'')+'</a>'; }
  function mount(el){ shell=el;
    // the phone's bar: two sections, the round «+», two sections (the «+» is the top bar's main button on a computer)
    el.innerHTML='<nav class="wnav glass" aria-label="'+T.ws+'"><div class="wnav-in">'+MAIN.map(navA).join('')+'</div>'+
      '<a class="wnav-new eb-metal round" href="#w/new" aria-label="'+T.newTask+'">'+ICO.plus+'<span>'+T.newTask+'</span></a></nav><div class="wview" aria-live="polite"></div>';
    host=el.querySelector('.wview');
    // a picture whose file is gone gives way to its kind (the logo, to its name), never to a broken image
    host.addEventListener('error',function(e){ var i=e.target, x=i.dataset&&i.dataset.x; if(i.tagName!=='IMG'||x==null) return; var p=i.parentNode;
      if(p.classList.contains('xb-logo')){ var s=document.createElement('span'); s.className='xb-nol'; s.textContent=x; i.replaceWith(s); var t=p.querySelector('.xb-tog'); if(t) t.remove(); }
      else { p.className='xf-ic'; p.dir='ltr'; p.textContent=x; } },true);
    shellBar();
    // phones: the bar lives directly under <body>, so no parent can turn its fixed position into a scrolling one
    // shortcut: decided once per load; turning a tablet across 860px keeps the first layout until reload
    // a computer: the four places sit inside the site's own bar, so there is one bar (30 Nov)
    [].forEach.call(document.querySelectorAll('body>.wnav,.nav .bar>.wnav'),function(o){ o.remove(); }); var nv=el.querySelector('.wnav'), bar=document.querySelector('.nav .bar');
    if(matchMedia('(max-width:860px)').matches||!bar) document.body.appendChild(nv); else { nv.classList.remove('glass'); bar.insertBefore(nv,bar.querySelector('.links')); bar.classList.add('one'); }
    route(); }
  function setSec(sec){ if(sec!=='tasks') TC=null; CUR=sec; shell.dataset.sec=sec; var nv=document.querySelector('.wnav'); if(nv) nv.dataset.sec=sec;
    document.body.dataset.wsec=sec;   // the phone hides its bottom bar while a new task is being written
    [].forEach.call(document.querySelectorAll('.wnav a[data-s]'),function(a){ var on=a.dataset.s===sec; a.classList.toggle('on',on); if(on) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current'); });
    [].forEach.call(document.querySelectorAll('.wnav-new,.ws-new'),function(b){ b.classList.toggle('on',sec==='new'); }); paintN(LASTN); }

  /* ---------- the workspace's own top bar: the main «new task» button and help (the site's menu is not shown here) ---------- */
  var HELP=AR?{h:'المساعدة',wa:'تواصل معنا عبر واتساب',waP:'رد سريع من الاستوديو',bug:'إبلاغ عن مشكلة تقنية',bugP:'يُرفق رابط الصفحة الحالية تلقائياً',x:'إغلاق'}
    :{h:'Help',wa:'Message us on WhatsApp',waP:'A quick reply from the studio',bug:'Report a technical issue',bugP:'The current page link is attached for you',x:'Close'};
  function shellBar(){ var bar=document.querySelector('.nav .bar'); if(!bar) return;
    // the language switch keeps the client on the same view, and their e-mails follow the language they chose
    var lg=bar.querySelector('.lang'); if(lg&&!lg.dataset.ws){ lg.dataset.ws='1'; var base=lg.getAttribute('href').split('#')[0];
      lg.addEventListener('click',function(){ lg.setAttribute('href',base+location.hash);
        try{ navigator.sendBeacon(BASE+'api/account',new Blob([JSON.stringify({action:'lang',lang:AR?'en':'ar'})],{type:'application/json'})); }catch(_){} },true); }
    var cta=bar.querySelector('.btn-primary'); if(cta&&!cta.classList.contains('ws-new')){ cta.classList.add('ws-new','eb-metal'); cta.setAttribute('href','#w/new'); cta.innerHTML=ICO.plus+'<span>'+T.newTask+'</span>'; }
    if(!bar.querySelector('.ws-help')){ var hb=document.createElement('button'); hb.type='button'; hb.className='hbell ws-help'; hb.setAttribute('aria-label',HELP.h); hb.setAttribute('aria-haspopup','dialog');
      hb.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.4a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.1-2.4 3.6"/><path d="M12 16.8v.2"/></svg>';
      var acct=bar.querySelector('.acct-link'); bar.insertBefore(hb,acct); hb.onclick=helpSheet; } }
  // a bottom sheet (help, the steps of a task); the phone's back button closes it (back.js)
  function sheet(title,html){ closeSheet(); var o=document.createElement('div'); o.className='wsheet-ov';
    o.innerHTML='<div class="wsheet" role="dialog" aria-modal="true" aria-label="'+esc(title)+'"><div class="wsheet-h"><b>'+esc(title)+'</b><button type="button" class="wsheet-x" aria-label="'+HELP.x+'">×</button></div>'+html+'</div>';
    document.body.appendChild(o); o._back=document.activeElement; requestAnimationFrame(function(){ o.classList.add('show'); });
    o.addEventListener('click',function(e){ if(e.target===o||e.target.closest('.wsheet-x')) closeSheet(); });
    var f=o.querySelector('.wsheet-x'); if(f) f.focus({preventScroll:true}); return o; }
  function closeSheet(){ var o=document.querySelector('.wsheet-ov'); if(!o) return; o.classList.remove('show'); var b=o._back; setTimeout(function(){ o.remove(); },260); if(b&&b.focus) b.focus({preventScroll:true}); }
  document.addEventListener('keydown',function(e){ if(e.key==='Escape'&&document.querySelector('.wsheet-ov.show')) closeSheet(); });
  function helpSheet(){ var S=C().settings||{}, wa=String(S.whatsapp||(C().site||{}).whatsapp||'').replace(/[^0-9]/g,'');
    var o=sheet(HELP.h,'<div class="wsheet-l">'+
      (wa?'<a class="wsheet-i" href="https://wa.me/'+wa+'" target="_blank" rel="noopener noreferrer"><b>'+HELP.wa+'</b><small>'+HELP.waP+'</small></a>':'')+
      '<button type="button" class="wsheet-i" data-bug><b>'+HELP.bug+'</b><small>'+HELP.bugP+'</small></button></div>');
    o.querySelector('[data-bug]').onclick=function(){ closeSheet(); if(window.EBSupOpen) EBSupOpen(); }; }
  var LASTN=0;
  function paintN(n){ LASTN=n; var b=shell&&document.querySelector('.wnav .wn-n'), d=shell&&document.querySelector('.wnav .wn-dot'); if(b){ b.hidden=!n; b.textContent=n>9?'9+':n; } if(d){ d.hidden=!n||CUR==='notifications'; d.textContent=n>9?'9+':n; } }
  function setUnread(n){ n=+n||0; paintN(n); if(window.EBHdr) EBHdr.setUnread(n); }
  addEventListener('eb:unread',function(e){ paintN(+e.detail||0); });
  function route(){ if(!shell) return; var h=(location.hash||'').slice(1), m;
    [].forEach.call(document.querySelectorAll('.nav .bar>.btn.ws-new,.wnav a.wnav-new'),function(b){ b.setAttribute('href','#w/new'); });
    if(h==='w/settings'){ setSec('settings'); return settings(); }
    if(h==='w/notifications'){ setSec('notifications'); return notifications(); }
    if((m=/^w\/invoices(?:\/(i_[a-f0-9]+))?$/.exec(h))){ setSec('invoices'); return invoices(m[1]); }
    if((m=/^w\/tasks\/cal(?:\/(\d{4}-\d{2}))?$/.exec(h))){ setSec('tasks'); return calView(m[1]); }
    if((m=/^w\/tasks(?:\/(all|fresh|progress|waiting|done|closed|upcoming))?$/.exec(h))){ setSec('tasks'); return allTasks(m[1]||'all'); }
    if(h==='w/projects'){ setSec('projects'); return projectsView(); }
    if(h==='w/brand'){ setSec('projects'); return brandView(); }
    if((m=/^w\/reports(?:\/(r_[a-f0-9]+))?$/.exec(h))){ setSec('projects'); return reportsView(m[1]); }
    if((m=/^w\/t\/(T-[A-Z0-9]+)$/.exec(h))){ setSec('tasks'); return task(m[1]); }
    if((m=/^w\/p\/(p_[a-f0-9]+)(?:\/(talk|files|report)(?:\/(\d{4}-\d{2}))?)?$/.exec(h))){ setSec('projects'); return project(m[1],m[2]||'tasks',false,m[3]); }
    // an old link to the new-task page: the home under the window that took its place
    if((m=/^w\/new(?:\/(p_[a-f0-9]+))?$/.exec(h))){ try{ history.replaceState(null,'','#w'); }catch(_){} setSec('overview'); dash(); ntOpen(m[1]); return; }
    setSec('overview'); return dash(); }
  var lastRoute='';
  addEventListener('hashchange',function(){ if(!shell) return; if(!/^#w/.test(location.hash)&&location.hash) return; var k=location.hash.split('/').slice(0,2).join('/');
    route(); if(k!==lastRoute){ var top=shell.getBoundingClientRect().top+scrollY-110; if(scrollY>top) scrollTo(0,Math.max(0,top)); } lastRoute=k; });
  function loading(){ host.innerHTML='<div class="wskel"><i></i><i></i><i></i><i></i></div>'; }
  function fail(j){ host.innerHTML='<div class="wcard glass"><p class="muted">'+(j&&j.error==='db'?(AR?'مساحة العمل قيد التجهيز. يُرجى المحاولة بعد قليل.':'The workspace is being set up. Try again shortly.'):T.err)+'</p></div>'; }
  // a short rise for each block of a view (respects reduced motion in CSS)
  var RK='';
  function rise(){ var k=(location.hash||'#w').replace(/^(#w\/p\/p_[a-f0-9]+).*$/,'$1').replace(/^#w\/tasks.*$/,'#w/tasks'); if(k===RK) return; RK=k;
    [].forEach.call(host.children,function(c,i){ c.style.setProperty('--i',Math.min(i,8)); c.classList.add('wrise'); }); }
  function head(sec,eyebrow,title,p,actions){ return '<header class="whd"><div><span class="eyebrow">'+eyebrow+'</span><h2>'+title+'</h2>'+(p?'<p class="muted">'+p+'</p>':'')+'</div>'+(actions||'')+'</header>'; }
  function wh(text,k,extra){ return '<h3 class="wh" style="--k:'+k+'">'+text+(extra||'')+'</h3>'; }
  // boot on the workspace page: signed in + Active Client → mount; otherwise a clear gate
  (function(){ var el=document.getElementById('ws'); if(!el) return;
    api('?view=dash').then(function(j){
      if(j._s===403&&j.error==='password'){ location.replace('account?next=workspace'+location.hash); return; }   // temporary password: choose your own first
      if(j._s===401||j._s===403){ var lg=j._s===401; el.innerHTML='<div class="wgate glass"><span class="wg-ic">'+ICO.overview+'</span><span class="eyebrow">WORKSPACE</span><h1>'+T.ws+'</h1><p class="muted">'+(lg?U2.g.login:U2.g.client)+'</p>'+
        '<div class="actions"><a class="btn btn-primary" href="account'+(lg?'?next=workspace'+esc(location.hash):'')+'">'+(lg?U2.g.in:U2.g.acct)+'</a></div></div>'; return; }
      if(!j.ok){ el.innerHTML='<div class="wcard glass"><p class="muted">'+(j.error==='db'?(AR?'مساحة العمل قيد التجهيز. يُرجى المحاولة بعد قليل.':'The workspace is being set up. Try again shortly.'):T.err)+'</p></div>'; return; }
      j._at=Date.now(); DASH=j; mount(el); setUnread(j.unread);
    }); })();

  /* ---- overview ---- */
  function firstName(u){ return u&&u.name?String(u.name).trim().split(/\s+/)[0]:''; }
  function greet(first){ return U2.hi+(first?(AR?' ':', ')+first:''); }
  addEventListener('eb:who',function(e){ var g=host&&host.querySelector('.wgreet'); if(g) g.textContent=greet(firstName(e.detail)); });
  function dash(){
    if(DASH&&DASH._at&&Date.now()-DASH._at<5000) return drawDash(DASH);
    loading(); api('?view=dash').then(function(j){ if(!j.ok) return fail(j); j._at=Date.now(); DASH=j; if('unread' in j) setUnread(j.unread); drawDash(j); });
  }
  var HM=AR?{calm:'لا يوجد ما يحتاج إلى إجراء منك الآن',calmP:'يتابع الاستوديو العمل على مهامك وفق المواعيد المؤكدة، وسيظهر هنا كل ما يحتاج إلى ردّك.',
      act:{feedback:'راجع النسخة',final:'راجع التسليم النهائي',info:'أرسل المعلومات',bill:'اعرض الفاتورة',review:'مراجعة'},
      bill:{pending:'بانتظار الدفع',partial:'مدفوعة جزئياً',overdue:'متأخرة'},inv:'فاتورة',left:'المتبقي',dueOn:'تستحق',
      next:'أقرب تسليم مؤكد',
      w:{h:'أهلاً بك في مساحة عملك',review:function(x){ return 'أهم خطوة الآن: مراجعة «'+x+'».'; },first:'أهم خطوة الآن: أرسل أول مهمة إلى الاستوديو.',info:function(x){ return 'أهم خطوة الآن: إرسال المعلومات التي تحتاجها مهمة «'+x+'».'; },bill:function(x){ return 'أهم خطوة الآن: مراجعة الفاتورة '+x+'.'; },calm:'كل ما يحتاج إلى إجراء منك يظهر أولاً في هذه الصفحة.',
        new:'أنشئ أول مهمة',x:'إغلاق'}}
    :{calm:'Nothing needs your action right now',calmP:'The studio is working on your tasks to the confirmed dates. Anything that needs your reply will show up here.',
      act:{feedback:'Review version',final:'Review final delivery',info:'Send the information',bill:'View invoice',review:'Review'},
      bill:{pending:'Awaiting payment',partial:'Partially paid',overdue:'Overdue'},inv:'Invoice',left:'Balance',dueOn:'Due',
      next:'Next confirmed delivery',
      w:{h:'Welcome to your workspace',review:function(x){ return 'The one thing to do now: review “'+x+'”.'; },first:'The one thing to do now: send your first task to the studio.',info:function(x){ return 'The one thing to do now: send the information “'+x+'” needs.'; },bill:function(x){ return 'The one thing to do now: review invoice '+x+'.'; },calm:'Anything that needs your action appears first on this page.',
        new:'Create your first task',x:'Close'}};
  // first-visit hints: D1 keeps them per client; localStorage answers at once and stops a repeat before the server replies
  function seen(k){ try{ if(localStorage.getItem('eb-tip-'+k)) return true; }catch(_){} return !!(DASH&&(DASH.tips||[]).indexOf(k)>=0); }
  function markSeen(k){ try{ localStorage.setItem('eb-tip-'+k,'1'); }catch(_){} if(DASH) (DASH.tips=DASH.tips||[]).push(k); api('',{action:'tip',k:k}); }
  // the home, «the calm page» (30 Nov): what waits on you in the screen's one glass panel, then where your work stands, as rows with their road
  var HX=AR?{wait:'بانتظارك',live:'قيد العمل',all:'كل المهام',pkg:'باقتك هذا الشهر',lib:'مكتبة الهوية',rep:'التقارير',noDate:'دون موعد',due:'الاستحقاق',late:'تجاوزت موعدها',was:'كان الاستحقاق',more:'اختصارات',
      say:{feedback:function(v){ return v?'النسخة '+v+' جاهزة للمراجعة':'نسخة جاهزة للمراجعة'; },final:function(){ return 'التسليم النهائي جاهز للمراجعة'; },info:function(){ return 'نحتاج منك معلومات لنكمل'; }},
      sub:function(w,l){ var a=w===0?'لا شيء بانتظارك':w===1?'لديك أمر واحد بانتظارك':w===2?'لديك أمران بانتظارك':w<=10?'لديك '+w+' أمور بانتظارك':'لديك '+w+' أمراً بانتظارك',
        b=l===0?'':l===1?'نعمل الآن على مهمة واحدة':l===2?'نعمل الآن على مهمتين':l<=10?'نعمل الآن على '+l+' مهام':'نعمل الآن على '+l+' مهمة'; return b?a+'، و'+b:a; }}
    :{wait:'Waiting on you',live:'In progress',all:'All tasks',pkg:'Your package this month',lib:'Brand library',rep:'Reports',noDate:'No date',due:'Due',late:'Past its due date',was:'Was due',more:'Shortcuts',
      say:{feedback:function(v){ return v?'Version '+v+' is ready for review':'A version is ready for review'; },final:function(){ return 'The final delivery is ready for review'; },info:function(){ return 'We need information from you to continue'; }},
      sub:function(w,l){ var a=w===0?'Nothing is waiting on you':w===1?'One thing is waiting on you':w+' things are waiting on you',
        b=l===0?'':l===1?'we are working on one task':'we are working on '+l+' tasks'; return b?a+', and '+b:a; }};
  // «open»: the homepage's small glass pill («اقرأ رؤيتنا») with its fine chevron and no word; the chevron points the way the page reads.
  // The word it replaces stays for screen readers
  function openPill(word){ return '<span class="x-pill" aria-hidden="true"><svg viewBox="0 0 10 10"><path d="'+(AR?'M6.5 2 3.5 5l3 3':'M3.5 2l3 3-3 3')+'"/></svg></span>'+(word?'<span class="sr-only">'+esc(word)+'</span>':''); }
  var XI={lib:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h4v14H4zM10 5h4v14h-4zM16.5 6l3.5 1-3 12-3.5-1z"/></svg>',rep:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20V10M12 20V4M19 20v-7"/></svg>'};
  function d6(s){ try{ return new Date(s.length===10?s+'T12:00:00Z':s).toLocaleDateString(AR?'ar-u-nu-latn':'en-GB',{day:'numeric',month:'long'}); }catch(_){ return s; } }
  // a task's seven steps, small: the steps behind it are done, the one it is on is «now» (the same reading as the task page's timeline)
  function road(st){ var at=Math.max(0,PATH.indexOf(st==='info'?'review':st==='revision'?'feedback':st)), fin=st==='completed', h='';
    for(var i=0;i<PATH.length;i++) h+='<i'+((i<at||fin)?' class="done"':i===at?' class="now"':'')+'></i>';
    return '<span class="x-trk" style="--p:'+(at/(PATH.length-1)).toFixed(4)+'" aria-hidden="true">'+h+'</span>'; }
  /* ---- phase 2 (30 Nov): the lists and the pages in the calm page's language: rows on hairlines, one glass panel for the
     thing that matters most on a screen, one metal button, and the small glass pill for anything that opens or folds ---- */
  var WAITS=['info','feedback','final'], LIVES=['new','review','accepted','progress','revision'], SHUT=['rejected','cancelled'];
  var XT=AR?{act:'النشطة',done:'المكتملة',closed:'ملغاة ومرفوضة',find:'ابحث في المهام',cal:'التقويم',list:'القائمة',
      none:'لا توجد مهام نشطة الآن',noneP:'أرسل مهمة جديدة من زر «مهمة جديدة»، وتظهر هنا مع موعدها ومرحلتها.',noDone:'لم تكتمل أي مهمة بعد',noShut:'لا توجد مهام ملغاة أو مرفوضة',noFind:'لا توجد مهام تطابق البحث',
      back:'المهام',conf:'الموعد المؤكَّد',req:'الموعد المطلوب',when:'الموعد',type:'النوع',upd:'آخر تحديث',ref:'رقم المهمة',chg:'طلب تغيير',
      vers:'النسخ',cur:'النسخة الحالية',fin:'النسخة النهائية',old:'نسخة أقدم',more:function(n){ return n===1?'نسخة أقدم':n===2?'نسختان أقدم':n<=10?n+' نسخ أقدم':n+' نسخة أقدم'; },
      brief:'تفاصيل الطلب',open:'افتح الملف',
      say:{'new':'وصلنا طلبك وهو بانتظار المراجعة',review:'نراجع الطلب لتأكيد الموعد',accepted:'قُبلت المهمة وهي في قائمة التنفيذ',progress:'نعمل عليها الآن',revision:'نعمل على التعديلات التي طلبتها',completed:'اكتملت المهمة',rejected:'لم يُقبل الطلب',cancelled:'أُلغيت المهمة'},
      hint:{feedback:'شاهد النسخة، واكتب ملاحظاتك على اللحظة نفسها، أو وافق عليها',final:'شاهد التسليم النهائي، ثم وافق عليه أو اطلب تعديلاً أخيراً'}}
    :{act:'Active',done:'Completed',closed:'Cancelled and declined',find:'Search tasks',cal:'Calendar',list:'List',
      none:'No active tasks right now',noneP:'Send a new task from «New task», and it shows here with its date and its step.',noDone:'No task has been completed yet',noShut:'No cancelled or declined tasks',noFind:'No task matches the search',
      back:'Tasks',conf:'Confirmed date',req:'Requested date',when:'Date',type:'Type',upd:'Last update',ref:'Task number',chg:'Change',
      vers:'Versions',cur:'Current version',fin:'Final version',old:'Earlier version',more:function(n){ return n===1?'1 earlier version':n+' earlier versions'; },
      brief:'Request details',open:'Open the file',
      say:{'new':'We have your request; it is waiting for review',review:'We are reviewing the request to confirm the date',accepted:'The task is accepted and in the queue',progress:'We are working on it now',revision:'We are working on the changes you asked for',completed:'The task is complete',rejected:'The request was not accepted',cancelled:'The task was cancelled'},
      hint:{feedback:'Watch the version, write your notes on the moment itself, or approve it',final:'Watch the final delivery, then approve it or ask for one last change'}};
  var XIC={set:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5"/></svg>',find:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM20 20l-3.5-3.5"/></svg>',
    cal:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM4 10.5h16M8 3.5v4M16 3.5v4"/></svg>'};
  // the pill that folds a part of the page open: the same chevron as «اقرأ رؤيتنا», turning over when open
  function foldPill(){ return '<span class="x-pill x-pd" aria-hidden="true"><svg viewBox="0 0 10 10"><path d="M2 3.5l3 3 3-3"/></svg></span>'; }
  // a pill that does something other than open a page: a glyph of its own in the same material (play, download, a link out)
  function iconPill(k){ var d={play:'M3.5 2.2v5.6L8 5z',down:'M5 2v5.5M2.8 5.3 5 7.5l2.2-2.2M2.5 8.6h5',out:'M3.5 2.5h4v4M7.5 2.5 2.5 7.5',doc:'M3 1.5h2.8L7.5 3.2V8.5H3zM5.6 1.6v1.8h1.8',copy:'M3.6 3.6h4.4v4.4H3.6zM2 6.4V2h4.4'}[k];
    return '<span class="x-pill'+(k==='play'?' x-pf':'')+'" aria-hidden="true"><svg viewBox="0 0 10 10"><path d="'+d+'"/></svg></span>'; }
  function fold(name,inner,open){ return '<button type="button" class="x-fold" aria-expanded="'+(open?'true':'false')+'" data-fold>'+name+foldPill()+'</button><div class="x-fb"'+(open?'':' hidden')+'>'+inner+'</div>'; }
  function calmPanel(b,p){ return '<section class="wcard glass x-sum"><i class="x-ok" aria-hidden="true"></i><div class="x-say"><b>'+b+'</b><span>'+p+'</span></div></section>'; }
  // a task as a row on a hairline: its title, its project (or its type), the road and its step, and its date. Waiting on the
  // client: the amber dot. Cancelled or declined: no road
  function xTask(t,kind){ var d=t.confirmed_date||t.requested_date, off=SHUT.indexOf(t.status)>=0;
    var tags=[kind?(T.types[t.type]||t.type):t.project_name].concat(t.recurring?[T.x.recBadge]:[],t.over_quota?[T.x.over]:[],t.priority&&t.priority!=='normal'?[L(((C().workspace||{}).priorities||{})[t.priority])||T.p[t.priority]||t.priority]:[]).filter(Boolean);
    return '<a class="x-row'+(off?' off':'')+'" href="#w/t/'+esc(t.ref)+'"><span><span class="t">'+(WAITS.indexOf(t.status)>=0?'<i class="x-dot" aria-hidden="true"></i>':'')+'<span><bdi>'+esc(t.title)+'</bdi></span></span>'+
      '<span class="p">'+tags.map(function(x){ return '<bdi>'+esc(x)+'</bdi>'; }).join(' · ')+'</span></span>'+
      '<span class="x-rd">'+(off?'':road(t.status))+'<span class="x-st">'+esc(T.st[t.status]||t.status)+'</span></span><span class="dt">'+(d?esc(d6(d)):HX.noDate)+'</span></a>'; }
  // the head of the tasks pages: the title, the three lists in a glass capsule, the search, and the calendar
  function xTasksHead(j,on,q){ var n=function(st){ return j.tasks.filter(function(t){ return st.indexOf(t.status)>=0; }).length; };
    return '<header class="x-hd"><h2 class="x-h">'+U2.nav.tasks+'</h2><nav class="x-seg glass" aria-label="'+esc(U2.nav.tasks)+'">'+[['all',XT.act,n(WAITS)+n(LIVES)],['waiting',HX.wait,n(WAITS)],['done',XT.done,n(['completed'])]].map(function(s){ var a=s[0]===on;
        return '<a href="#w/tasks'+(s[0]==='all'?'':'/'+s[0])+'"'+(a?' class="on" aria-current="page"':'')+'>'+s[1]+'<b>'+s[2]+'</b></a>'; }).join('')+'</nav>'+
      '<span class="x-ht">'+(on==='cal'?'':'<label class="x-find'+(q?' has':'')+'">'+XIC.find+'<input type="search" dir="auto" placeholder="'+XT.find+'" aria-label="'+XT.find+'" value="'+esc(q||'')+'"></label>')+
      '<a class="x-icb'+(on==='cal'?' on':'')+'" href="'+(on==='cal'?'#w/tasks':'#w/tasks/cal')+'" aria-label="'+(on==='cal'?XT.list:XT.cal)+'" title="'+(on==='cal'?XT.list:XT.cal)+'">'+XIC.cal+'</a></span></header>'; }
  // folds open and closed; older versions come out; a version row opens its card under it
  document.addEventListener('click',function(e){ var b=e.target.closest('.x [data-fold],.x .x-ver[aria-expanded]'); if(b){ var p=b.nextElementSibling, o=p.hidden; p.hidden=!o; b.setAttribute('aria-expanded',String(o)); return; }
    var m=e.target.closest('.x [data-older]'); if(m){ [].forEach.call(m.parentNode.querySelectorAll('.x-v[hidden]'),function(x){ x.hidden=false; }); m.remove(); } });
  function drawDash(j){
    var act=j.projects.filter(function(p){return p.status==='active'}), c=j.counts||{}, today=new Date().toISOString().slice(0,10);
    var first=firstName(window.EBHdr&&EBHdr.user()), ar=AR?'←':'→', now=new Date();
    var eb=now.toLocaleDateString('en-GB',{weekday:'long'}).toUpperCase()+' · '+now.getDate()+' '+now.toLocaleDateString('en-GB',{month:'short'}).toUpperCase();
    // what waits on the client: tasks, then invoices (their amount stays on the invoice itself). Only the first row carries the metal button
    var W=(j.waiting||[]).map(function(w){ var v=w.status==='feedback'?((j.delivered||[]).filter(function(d){ return d.ref===w.ref&&!d.is_final; })[0]||{}).label:'';
        return {href:'#w/t/'+esc(w.ref),t:'<bdi>'+esc(w.title)+'</bdi>',p:'<bdi>'+esc(w.project_name)+'</bdi> · ',say:(HX.say[w.status]||HX.say.feedback)(v?'<bdi dir="ltr">'+esc(v)+'</bdi>':''),a:HM.act[w.status]||HM.act.review}; })
      .concat((j.due||[]).map(function(b){ var late=b.due_date&&b.due_date<today;
        return {href:'#w/invoices/'+esc(b.id),t:esc(HM.inv)+' <bdi dir="ltr">'+esc(b.no)+'</bdi>',p:'',say:esc(late?HX.late:HM.bill[b.status]||b.status)+(b.due_date?' · '+(late?HX.was:HX.due)+' '+esc(d6(b.due_date)):''),a:HM.act.bill}; }));
    // in progress: everything open that is the studio's move, the nearest dates first (the 12 latest tasks fill in those with no date yet)
    var LIVE=['new','review','accepted','progress','revision'], n=LIVE.reduce(function(s,k){ return s+(c[k]||0); },0), got={};
    var L=(j.upcoming||[]).concat(j.tasks||[]).filter(function(t){ if(LIVE.indexOf(t.status)<0||got[t.ref]) return false; got[t.ref]=1; return true; }).slice(0,matchMedia('(max-width:860px)').matches?3:4);
    var rowW=function(w,i){ return '<a class="x-row" href="'+w.href+'"><span><span class="t"><i class="x-dot" aria-hidden="true"></i><span>'+w.t+'</span></span><span class="p">'+w.p+'<em>'+w.say+'</em></span></span>'+
      (i?openPill(w.a):'<span class="eb-metal x-cta">'+esc(w.a)+'</span>')+'</a>'; };
    var a=j.agreement, U=a&&a.mode==='package'?a.units.filter(function(u){ return u.inc; }):[];
    host.innerHTML='<div class="x x-col"><span class="x-eb">'+eb+'</span><h2 class="x-h wgreet">'+esc(greet(first))+'</h2>'+
      (j.projects.length?'<p class="x-sub">'+HX.sub(W.length,n)+'</p>'+welcome(j,c,act)+
        (W.length?'<section class="wcard glass x-wait" aria-labelledby="xwh"><h3 class="x-sec" id="xwh">'+HX.wait+'<b>'+W.length+'</b></h3>'+W.map(rowW).join('')+'</section>'
          :'<section class="wcard glass x-sum"><i class="x-ok" aria-hidden="true"></i><div class="x-say"><b>'+HM.calm+'</b><span>'+HM.calmP+'</span></div></section>')+
        (n||L.length?'<h3 class="x-sec">'+HX.live+'<b>'+(n||L.length)+'</b><a href="#w/tasks">'+HX.all+' '+ar+'</a></h3>'+L.map(function(t){ return xTask(t); }).join(''):'')+
        (U.length?'<h3 class="x-sec">'+HX.pkg+'</h3><div class="x-q">'+qBars(a,U)+'</div>':'')+
        '<nav class="x-qk" aria-label="'+HX.more+'"><a href="#w/brand">'+XI.lib+HX.lib+'</a><a href="#w/reports">'+XI.rep+HX.rep+'</a></nav>'
        :'<p class="x-sub">'+U2.hiP+'</p><div class="wcard glass wempty" style="margin-top:24px"><p>'+T.empty+'</p></div>')+'</div>';
    var wb=host.querySelector('.wwel'); if(wb) wb.addEventListener('click',function(e){ if(e.target.closest('.wwel-x,.wwel a')){ markSeen('welcome'); wb.remove(); } });
    rise();
  }
  // layer 1 of the tour: one short, closable strip that points at the single most useful action now
  function welcome(j,c,act){ if(seen('welcome')||!j.projects.length) return '';
    var rv=(j.waiting||[]).filter(function(w){ return w.status==='feedback'||w.status==='final'; })[0], none=!Object.keys(c).some(function(k){ return c[k]; });
    var inf=(j.waiting||[]).filter(function(w){ return w.status==='info'; })[0], bill=(j.due||[])[0];
    var line=rv?HM.w.review(rv.title):inf?HM.w.info(inf.title):bill?HM.w.bill(bill.no):none&&act.length?HM.w.first:HM.w.calm,
      btn=rv||inf||bill?'':none&&act.length?'<a class="btn btn-primary" href="#w/new">'+HM.w.new+'</a>':'';
    return '<aside class="wwel glass" role="note"><div><b>'+HM.w.h+'</b><p>'+esc(line)+'</p></div>'+btn+'<button type="button" class="wwel-x" aria-label="'+HM.w.x+'">'+SVG('<path d="M6 6l12 12M18 6 6 18"/>')+'</button></aside>'; }
  /* ---- the projects (30 Nov), the calm page's way: the month's package in the one glass panel, then a row for each project ---- */
  var XP=AR?{all:'كل المشاريع',past:'المشاريع المنتهية والمؤرشفة',next:'أقرب تسليم',none:'لا مهام بعد',back:'المشاريع',pull:'من باقتك هذا الشهر',
      oc:function(o,d){ return o+' مفتوحة · '+d+' مكتملة'; }}
    :{all:'All projects',past:'Finished and archived projects',next:'Next delivery',none:'No tasks yet',back:'Projects',pull:'From your package this month',
      oc:function(o,d){ return o+' open · '+d+' completed'; }};
  // the head of the projects pages: the title, its three places in a glass capsule (projects, brand library, reports), its tools
  function xProjHead(on,n,tools){ return '<header class="x-hd"><h2 class="x-h">'+U2.nav.projects+'</h2><nav class="x-seg glass" aria-label="'+esc(U2.nav.projects)+'">'+['projects','brand','reports'].map(function(k){ var a=k===on;
      return '<a href="#w/'+k+'"'+(a?' class="on" aria-current="page"':'')+'>'+BR.seg[k]+(a&&n!=null?'<b>'+n+'</b>':'')+'</a>'; }).join('')+'</nav>'+(tools?'<span class="x-ht">'+tools+'</span>':'')+'</header>'; }
  // the month's package as thin bars (the home and the projects): what each unit used of what it holds; past it, the count turns amber
  function qBars(a,U){ return U.map(function(u){ var used=(a.used||{})[u.id]||0, cy=+((a.carried||{})[u.id])||0, have=u.inc+cy;
    return '<div><span>'+esc(u.name)+(cy?' <small>'+esc(AGT.cy(cy))+'</small>':'')+'<b dir="ltr"'+(used>have?' class="over"':'')+'>'+used+' / '+have+'</b></span><i style="--v:'+Math.min(100,Math.round(used*100/have))+'%"></i></div>'; }).join(''); }
  // a project as a row: its name, its kind (and its rhythm), how far its tasks are, and its next delivery
  function xProj(p){ var o=p.open_tasks||0, d=p.done_tasks||0, n=o+d, sub=[p.single?SGK:(T.types[p.type]||p.type)+cadOf(p)].concat(p.status!=='active'?[T.pst[p.status]||p.status]:[]);
    return '<a class="x-row x-prow" href="#w/p/'+esc(p.id)+'"><span><span class="t"><span><bdi>'+esc(p.name)+'</bdi></span></span><span class="p">'+sub.map(esc).join(' · ')+'</span></span>'+
      '<span class="x-rd"><span class="x-bar" aria-hidden="true"><i style="--v:'+(n?Math.round(d*100/n):0)+'%"></i></span><span class="x-st'+(n?'':' off')+'">'+(n?XP.oc(o,d):XP.none)+'</span></span>'+
      '<span class="dt">'+(p.next_date?'<small>'+XP.next+'</small>'+esc(d6(p.next_date)):'')+'</span></a>'; }
  function projectsView(){ loading();
    api('?view=dash').then(function(j){ if(!j.ok) return fail(j); j._at=Date.now(); DASH=j;
      var on=j.projects.filter(function(p){ return (p.status==='active'||p.status==='paused')&&!(p.single&&!(p.open_tasks||p.done_tasks)); }), past=j.projects.filter(function(p){ return p.status==='completed'||p.status==='archived'; });
      var a=j.agreement, U=a&&a.mode==='package'?a.units.filter(function(u){ return u.inc; }):[];
      host.innerHTML='<div class="x x-col">'+xProjHead('projects',on.length,'<button type="button" class="btn btn-glass glass x-sm wnp-btn">'+NP.btn+'</button>')+npForm()+
        (U.length?'<section class="wcard glass x-quota"><h3 class="x-sec">'+AGT.h+'</h3><div class="x-q r3">'+qBars(a,U)+'</div></section>':'')+
        '<h3 class="x-sec">'+XP.all+'<b>'+on.length+'</b></h3>'+(on.length?on.map(xProj).join(''):'<p class="x-empty">'+T.empty+'</p>')+
        (past.length?'<button type="button" class="x-more" data-fold aria-expanded="false">'+XP.past+'<b>'+past.length+'</b>'+foldPill()+'</button><div class="x-fb" hidden>'+past.map(xProj).join('')+'</div>':'')+'</div>';
      bindNP(host,function(){ projectsView(); }); rise(); }); }

  /* ---- all tasks, filtered ---- */
  var TC=null;
  /* ---- the calendar: confirmed dates, requested dates not confirmed yet,, and the recurring schedule ---- */
  var CAL=AR?{seg:{list:'القائمة',cal:'التقويم'},month:'شهر',week:'أسبوع',today:'اليوم',prev:'السابق',next:'التالي',
      k:{conf:'موعد مؤكد',req:'موعد مطلوب، بانتظار التأكيد',rec:'مهمة دورية مجدولة',done:'سُلّمت'},none:'لا مواعيد في هذا اليوم.',more:function(n){ return '+'+n; },
      days:['السبت','الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة'],sd:['س','ح','ن','ث','ر','خ','ج']}
    :{seg:{list:'List',cal:'Calendar'},month:'Month',week:'Week',today:'Today',prev:'Previous',next:'Next',
      k:{conf:'Confirmed date',req:'Requested, awaiting confirmation',rec:'Scheduled recurring task',done:'Delivered'},none:'Nothing on this day.',more:function(n){ return '+'+n; },
      days:['Saturday','Sunday','Monday','Tuesday','Wednesday','Thursday','Friday'],sd:['Sa','Su','Mo','Tu','We','Th','Fr']};
  var CMODE='month', CSEL='';
  function ymd(d){ return d.toISOString().slice(0,10); }
  function dAdd(s,n){ var d=new Date(s+'T12:00:00Z'); d.setUTCDate(d.getUTCDate()+n); return ymd(d); }
  // every dated thing between two days, each with its kind (text and shape, never colour alone)
  function calEvents(j,from,to){ var out=[], shut=['cancelled','rejected'];
    j.tasks.forEach(function(t){ if(shut.indexOf(t.status)>=0) return;
      var k=t.status==='completed'?'done':t.confirmed_date?'conf':t.requested_date?'req':'', d=t.confirmed_date||t.requested_date;
      if(k&&d>=from&&d<=to) out.push({d:d,k:k,title:t.title,ref:t.ref,proj:t.project_name}); });
    (j.recurring||[]).forEach(function(r){ var run=r.next_run, guard=0;   // the same steps as the server's schedule (weekly on a day, monthly on a date ≤ 28)
      while(run&&guard++<80){ var due=dAdd(run,+r.due_days||0); if(due>to) break; if(due>=from) out.push({d:due,k:'rec',title:r.title,proj:r.project_name});
        if(r.every==='week') run=dAdd(run,7); else { var x=new Date(run+'T12:00:00Z'); x.setUTCDate(1); x.setUTCMonth(x.getUTCMonth()+1); x.setUTCDate(Math.min(28,Math.max(1,+r.dom||1))); run=ymd(x); } } });
    return out.sort(function(a,b){ return a.d<b.d?-1:a.d>b.d?1:0; }); }
  function calView(month){ if(TC&&Date.now()-TC.at<20000) return drawCal(TC.j,month); loading();
    api('?view=tasks').then(function(j){ if(!j.ok) return fail(j); TC={j:j,at:Date.now()}; drawCal(j,month); }); }
  function drawCal(j,month){ var td=ymd(new Date()); month=month||(CSEL||td).slice(0,7); if(!CSEL||CSEL.slice(0,7)!==month) CSEL=month===td.slice(0,7)?td:month+'-01';
    // weeks start on Saturday; the grid runs right to left in Arabic by itself (dir="rtl")
    var first=new Date(month+'-01T12:00:00Z'), lead=(first.getUTCDay()+1)%7, start=dAdd(month+'-01',-lead);
    var wk=dAdd(CSEL,-((new Date(CSEL+'T12:00:00Z').getUTCDay()+1)%7)), from=CMODE==='week'?wk:start, n=CMODE==='week'?7:42, to=dAdd(from,n-1);
    var ev=calEvents(j,from,to), by={}; ev.forEach(function(e){ (by[e.d]=by[e.d]||[]).push(e); });
    var mName=new Date(month+'-01T12:00:00Z').toLocaleDateString(AR?'ar':'en-GB',{month:'long',timeZone:'UTC'})+' '+month.slice(0,4);   // the year in Latin digits, as everywhere on the site
    var pill=function(e){ var inner='<i class="ck-'+e.k+'" aria-hidden="true"></i><span><bdi>'+esc(e.title)+'</bdi></span>';
      return e.ref?'<a class="wcal-e k-'+e.k+'" href="#w/t/'+esc(e.ref)+'" title="'+esc(CAL.k[e.k]+' · '+e.title)+'">'+inner+'</a>':'<span class="wcal-e k-'+e.k+'" title="'+esc(CAL.k[e.k]+' · '+e.title)+'">'+inner+'</span>'; };
    var cells=''; for(var i=0;i<n;i++){ var d=dAdd(from,i), L3=by[d]||[], out=d.slice(0,7)!==month&&CMODE==='month';
      cells+='<div class="wcal-d'+(out?' out':'')+(d===td?' now':'')+(d===CSEL?' sel':'')+'" data-d="'+d+'" role="gridcell" tabindex="'+(d===CSEL?0:-1)+'" aria-label="'+esc(d8(d)+(L3.length?' · '+L3.length:''))+'">'+
        '<b class="wcal-n">'+(+d.slice(8))+'</b>'+L3.slice(0,CMODE==='week'?8:3).map(pill).join('')+(L3.length>(CMODE==='week'?8:3)?'<small class="wcal-m">'+CAL.more(L3.length-(CMODE==='week'?8:3))+'</small>':'')+
        '<span class="wcal-dots" aria-hidden="true">'+L3.slice(0,4).map(function(e){ return '<i class="ck-'+e.k+'"></i>'; }).join('')+'</span></div>'; }
    var prevM=new Date(month+'-01T12:00:00Z'); prevM.setUTCMonth(prevM.getUTCMonth()-1); var nextM=new Date(month+'-01T12:00:00Z'); nextM.setUTCMonth(nextM.getUTCMonth()+1);
    host.innerHTML='<div class="x x-col xcal">'+xTasksHead(j,'cal')+
      '<section class="wcal glass"><div class="wcal-h"><div class="wcal-nav"><a class="wcal-arr" href="#w/tasks/cal/'+ymd(prevM).slice(0,7)+'" aria-label="'+CAL.prev+'">'+(AR?'→':'←')+'</a><h3>'+esc(mName)+'</h3><a class="wcal-arr" href="#w/tasks/cal/'+ymd(nextM).slice(0,7)+'" aria-label="'+CAL.next+'">'+(AR?'←':'→')+'</a>'+
        '<a class="chipb" href="#w/tasks/cal/'+td.slice(0,7)+'" data-today>'+CAL.today+'</a></div>'+
        '<div class="wcal-tools"><div class="wcal-mode" role="group">'+['month','week'].map(function(m){ return '<button type="button" class="chipb'+(CMODE===m?' on':'')+'" data-mode="'+m+'" aria-pressed="'+(CMODE===m)+'">'+CAL[m]+'</button>'; }).join('')+'</div></div></div>'+
        '<ul class="wcal-lg">'+['conf','req','rec','done'].map(function(k){ return '<li><i class="ck-'+k+'" aria-hidden="true"></i>'+CAL.k[k]+'</li>'; }).join('')+'</ul>'+
        '<div class="wcal-g'+(CMODE==='week'?' wk':'')+'" role="grid">'+CAL.days.map(function(x,i){ return '<span class="wcal-w" role="columnheader"><span class="lg">'+x+'</span><span class="sm" aria-hidden="true">'+CAL.sd[i]+'</span></span>'; }).join('')+cells+'</div>'+
        '<div class="wcal-day" aria-live="polite"></div></section></div>';
    var dayList=function(){ var L3=(by[CSEL]||[]); host.querySelector('.wcal-day').innerHTML='<h4>'+esc(d8(CSEL))+'</h4>'+(L3.length?'<ul>'+L3.map(function(e){ return '<li>'+pill(e)+'<small class="muted">'+esc(CAL.k[e.k])+(e.proj?' · '+esc(e.proj):'')+'</small></li>'; }).join('')+'</ul>':'<p class="muted small">'+CAL.none+'</p>'); };
    host.querySelector('.wcal-g').onclick=function(e){ if(e.target.closest('a')) return; var c=e.target.closest('[data-d]'); if(!c) return; CSEL=c.dataset.d;
      [].forEach.call(this.querySelectorAll('.sel'),function(x){ x.classList.remove('sel'); x.tabIndex=-1; }); c.classList.add('sel'); c.tabIndex=0; dayList(); };
    host.querySelector('.wcal-g').onkeydown=function(e){ var c=e.target.closest('[data-d]'); if(!c) return; var mv={ArrowRight:AR?-1:1,ArrowLeft:AR?1:-1,ArrowDown:7,ArrowUp:-7}[e.key];
      if(e.key==='Enter'||e.key===' '){ e.preventDefault(); c.click(); return; } if(!mv) return; e.preventDefault(); var t=this.querySelector('[data-d="'+dAdd(c.dataset.d,mv)+'"]'); if(t){ t.focus(); t.click(); } };
    host.querySelectorAll('[data-mode]').forEach(function(b){ b.onclick=function(){ CMODE=b.dataset.mode; drawCal(j,month); }; });
    dayList(); rise(); }

  function allTasks(f){ if(TC&&Date.now()-TC.at<20000) return drawTasks(TC.j,f); loading();
    api('?view=tasks').then(function(j){ if(!j.ok) return fail(j); TC={j:j,at:Date.now()}; drawTasks(j,f); }); }
  var TQ={q:''};
  // the three lists (30 Nov): active (what waits on you, in its glass panel, then what the studio is working on), what waits on
  // you alone, and the completed (the cancelled and declined under them). The older filters' links still land on one of them.
  // The search narrows the list on screen
  function drawTasks(j,f){ var on=f==='waiting'||f==='done'||f==='closed'?f:'all';
    var near=function(a,b){ var x=a.confirmed_date||a.requested_date||'9', y=b.confirmed_date||b.requested_date||'9'; return x<y?-1:x>y?1:0; };
    var late=function(a,b){ var x=a.updated_at||'', y=b.updated_at||''; return x<y?1:x>y?-1:0; };
    var draw=function(){ var q=TQ.q.toLowerCase(), hit=function(t){ return !q||(t.title+' '+t.ref+' '+(T.types[t.type]||t.type||'')+' '+(t.project_name||'')).toLowerCase().indexOf(q)>=0; };
      var by=function(st,s){ return j.tasks.filter(function(t){ return st.indexOf(t.status)>=0&&hit(t); }).sort(s); }, rows=function(L2){ return L2.map(function(t){ return xTask(t); }).join(''); };
      var W=by(WAITS,near), Lv=by(LIVES,near), D=by(['completed'],late), X=by(SHUT,late), h='';
      if((on==='all'||on==='waiting')&&W.length) h+='<section class="wcard glass x-wait"><h3 class="x-sec">'+HX.wait+'<b>'+W.length+'</b></h3>'+rows(W)+'</section>';
      if(on==='all'&&Lv.length) h+='<h3 class="x-sec">'+HX.live+'<b>'+Lv.length+'</b></h3>'+rows(Lv);
      if(on==='done'&&D.length) h+='<div class="x-one">'+rows(D)+'</div>';
      if(on==='closed'&&X.length) h+='<h3 class="x-sec">'+XT.closed+'<b>'+X.length+'</b></h3>'+rows(X);
      if(!h) h=q?'<p class="x-empty">'+XT.noFind+'</p>':on==='waiting'?calmPanel(HM.calm,HM.calmP):on==='done'?'<p class="x-empty">'+XT.noDone+'</p>':on==='closed'?'<p class="x-empty">'+XT.noShut+'</p>':calmPanel(XT.none,XT.noneP);
      if(on==='done'&&X.length&&!q) h+='<a class="x-more" href="#w/tasks/closed">'+XT.closed+'<b>'+X.length+'</b>'+openPill()+'</a>';
      host.querySelector('.x-list').innerHTML=h; };
    host.innerHTML='<div class="x x-col">'+xTasksHead(j,on,TQ.q)+'<div class="x-list"></div></div>';
    var fl=host.querySelector('.x-find'), inp=fl.querySelector('input');
    inp.oninput=function(){ TQ.q=this.value.trim(); fl.classList.toggle('has',!!TQ.q); draw(); };
    draw(); rise(); }

  /* ---- notifications, full page ---- */
  var NCAT={tasks:'#6E8BFF',requests:'#FFC56B',deliveries:'#E07BE0',comments:'#8FA2FF',projects:'#A78BFA',billing:'#F5C66B'};
  // the notifications (30 Nov), the calm page's way: a row for each, grouped by day; an unread one in light with a small dot;
  // each row opens what it is about (its pill); the kinds as a quiet filter in a glass capsule
  function notifications(){ loading();
    api('?view=notifications').then(function(j){ if(!j.ok) return fail(j); setUnread(j.unread); var cat='';
      var day=function(s){ var d=new Date(s), t=new Date(), y=new Date(Date.now()-864e5); return d.toDateString()===t.toDateString()?U2.today:d.toDateString()===y.toDateString()?U2.yesterday:U2.earlier; };
      var cats=Object.keys(NCAT).filter(function(k){ return j.items.some(function(n){ return n.cat===k; }); });
      var draw=function(){ var L2=j.items.filter(function(n){ return !cat||n.cat===cat; }), out='', g='';
        L2.forEach(function(n){ var dd=day(n.created_at); if(dd!==g){ g=dd; out+='<h3 class="x-sec">'+esc(dd)+'</h3>'; }
          out+='<a class="x-row x-nrow'+(n.read_at?'':' new')+'" href="'+esc(n.link||'#w')+'" data-id="'+n.id+'"><span><span class="t">'+(n.read_at?'':'<i class="x-nd" aria-hidden="true"></i>')+'<span>'+esc(nText(n))+'</span></span>'+
            (n.data&&n.data.note?'<span class="x-nn">'+esc(n.data.note)+'</span>':'')+'<span class="p">'+esc(U2.nt[n.cat]||'')+' · '+esc(ago(n.created_at))+'</span></span>'+openPill()+'</a>'; });
        host.querySelector('.x-list').innerHTML=out||'<p class="x-empty">'+T.nt.none+'</p>';
        [].forEach.call(host.querySelectorAll('.x-seg button'),function(b){ var on=b.dataset.c===cat; b.classList.toggle('on',on); b.setAttribute('aria-pressed',String(on)); }); };
      host.innerHTML='<div class="x x-col"><header class="x-hd"><h2 class="x-h">'+T.nt.h+'</h2><span class="x-ht x-end2">'+(j.unread?'<button type="button" class="x-q2" data-nall>'+T.nt.all+'</button>':'')+
          '<a class="x-icb" href="#w/settings" aria-label="'+esc(T.nt.set)+'" title="'+esc(T.nt.set)+'">'+XIC.set+'</a></span></header>'+
        (cats.length>1?'<nav class="x-seg glass x-scroll" aria-label="'+esc(T.nt.h)+'">'+[''].concat(cats).map(function(k){ return '<button type="button" data-c="'+k+'" aria-pressed="false">'+(k?U2.nt[k]:U2.ntAll)+'</button>'; }).join('')+'</nav>':'')+'<div class="x-list"></div></div>';
      var cf=host.querySelector('.x-seg'); if(cf) cf.onclick=function(e){ var b=e.target.closest('button'); if(!b) return; cat=b.dataset.c; draw(); };
      host.querySelector('.x-list').onclick=function(e){ var a=e.target.closest('a[data-id]'); if(!a||!a.classList.contains('new')) return; a.classList.remove('new'); var d=a.querySelector('.x-nd'); if(d) d.remove();
        var it=j.items.filter(function(x){ return x.id===+a.dataset.id; })[0]; if(it) it.read_at=new Date().toISOString(); j.unread=Math.max(0,j.unread-1); setUnread(j.unread); api('',{action:'read',ids:[+a.dataset.id]}); };
      var na=host.querySelector('[data-nall]'); if(na) na.onclick=function(){ na.disabled=true; api('',{action:'read',all:true}).then(function(r){ if(r.ok){ setUnread(0); notifications(); } }); };
      draw(); rise(); }); }

  /* ---- new tasks: one or several, sent together ---- */
  function gapNote(){ var g=DASH&&DASH.brand_gap; if(!g||!(g.clear||g.colors)||seen('brandgap')) return '';
    return '<p class="wnote wbgap">'+(g.clear&&g.colors?BR.gapBoth:g.clear?BR.gapClear:BR.gapColors)+' <a href="#w/brand">'+BR.gapGo+'</a><button type="button" class="linkbtn" data-bgx>'+BR.gapX+'</button></p>'; }
  document.addEventListener('click',function(e){ var b=e.target.closest('[data-bgx]'); if(!b) return; markSeen('brandgap'); var p=b.closest('.wbgap'); if(p) p.remove(); });
  /* ---- a new task (30 Nov, phase 3): a window over the page in the order window's own language (pricing), three shots that never
     scroll: what and how many, the idea, the review; then «the road». One task, a batch of the same kind numbered by itself (a
     program's episodes) on its own rhythm of dates, or both in one sending. It sends the same request the page sent before. ---- */
  var NW=AR?{x:'إغلاق',steps:['المهمة','الفكرة','المراجعة'],h0:'مهمة جديدة',h0b:'مهمة أخرى',prj:'المشروع',single:'أعمال منفردة',lock:function(p){ return 'في «'+p+'»، وتُرسَل مع ما قبلها'; },
      typeP:'نوع العمل · من باقتك هذا الشهر',outP:'خارج الباقة',type:'نوع العمل',other:'أخرى',same:'مهام من النوع نفسه',
      hint:function(p,d){ return '«'+p+'» برنامج يُنشر '+d+'، فتتوزع المهام على مواعيده'; },
      over:function(o,n,pr){ return (o===n?(n===1?'هذه المهمة':'كلها'):o===1?'واحدة منها':o===2?'اثنتان منها':o+' منها')+' خارج باقتك لهذا الشهر، وتُحتسب بسعر الوحدة الإضافية'+(pr?' ('+pr+')':''); },
      h1:'ما الذي تريد أن نصنعه؟',title:'عنوان المهمة',titlePh:'مثال: ريل افتتاح الفرع',needT:'اكتب عنواناً للمهمة لنكمل',idea:'الفكرة',ideaPh:'الفكرة والمدة والأسلوب، مثال: ريل 30 ثانية بأسلوب هادئ…',
      when:'الموعد الذي تريده',mat:'المواد',matP:'رابط أو ملفات',files:'أرفق ملفات',filesM:'أرفق',more:'تفاصيل أكثر: الأولوية والموجز',moreB:'تفاصيل أكثر: الأولوية والموجز ومكتبة الهوية',
      bname:'الاسم',bnum:'يُرقَّم وحده',from:'يبدأ من',bnamePh:'مثال: حلقة',needN:'اكتب اسماً للمهام لنكمل',bidea:'الفكرة المشتركة',bideaPh:'تنطبق على المهام كلها، وتُعدَّل أي مهمة وحدها في المراجعة',
      dates:'المواعيد',first:'أول موعد',week:'كل أسبوع',day:'كل يوم',sameD:'الموعد نفسه',rhythm:'الإيقاع',
      mh:'تفاصيل أكثر',opt:'كلها اختيارية',optB:'، وتنطبق على المهام كلها',brand:'مكتبة الهوية',brandP:'الشعار والألوان والخطوط، معتمدة من الأساس',details:'تفاصيل المطلوب',notes:'تعليمات إضافية',brief:'الموجز الإبداعي',
      b:{goal:'الهدف',audience:'الجمهور',format:'المقاس',duration:'المدة',tone:'الأسلوب',message:'الرسالة',cta:'الدعوة لاتخاذ إجراء',music:'الموسيقى'},
      eh:function(r){ return 'من «'+r+'»، وتُعدَّل وحدها'; },et:'العنوان',ed:'الموعد',
      rh1:'راجِع مهمتك',rhN:'راجِع مهامك',add:'أضف مهمة أخرى',pkg:'من باقتك هذا الشهر',pkgOver:'ما يزيد على باقتك لهذا الشهر يُحتسب بسعر الوحدة الإضافية',
      fine1:'يراجع الاستوديو المهمة ويؤكد موعدها، ويصلك إشعار بكل خطوة.',fineN:'يراجع الاستوديو المهام ويؤكد مواعيدها، ويصلك إشعار بكل خطوة.',noDate:'دون موعد',edited:'عُدِّلت',
      gone:function(x){ return 'حُذفت «'+x+'»'; },goneN:function(n){ return 'حُذفت '+n; },undo:'تراجع',openB:function(r){ return 'افتح «'+r+'»'; },editB:function(r){ return 'عدّل «'+r+'»'; },rmB:function(r){ return 'احذف «'+r+'»'; },
      next:'التالي',save:'حفظ',done:'تم',back:'رجوع',sending:'جارٍ الإرسال…',
      d1:'وصلت مهمتك',dN:'وصلت مهامك',code:'رقم المهمة',copy:'انسخ رقم المهمة',copied:'نُسخ رقم المهمة',inP:function(n,p){ return n+' في «'+p+'»'; },
      way:'الخطوات القادمة',w0:function(n){ return 'أرسلتَ '+(n==='مهمة واحدة'?'المهمة':n); },now:'الآن',w1:'يراجعها الاستوديو ويؤكد موعدها',w1N:'يراجعها الاستوديو ويؤكد مواعيدها',w2:'نعمل عليها، وتصلك كل نسخة للمراجعة',w3:'التسليم النهائي بعد موافقتك',
      track:'تابع المهمة',trackN:'تابع المهام',again:'مهمة أخرى',
      totP:function(u){ return u+' · من باقتك'; },totQ:'هذا الشهر من حصتك',totN:'في هذا الإرسال',limit:'وصلت إلى الحد اليومي للمهام.',drop:'أفلت الملفات هنا'}
    :{x:'Close',steps:['Task','Idea','Review'],h0:'New task',h0b:'Another task',prj:'Project',single:'One-off work',lock:function(p){ return 'In “'+p+'”, sent together with the ones before'; },
      typeP:'Kind of work · from your package this month',outP:'outside the package',type:'Kind of work',other:'Other',same:'tasks of the same kind',
      hint:function(p,d){ return '“'+p+'” is a program published '+d+', so the tasks follow its dates'; },
      over:function(o,n,pr){ return (o===n?(n===1?'This one is':'All of them are'):o+' of them are')+' past your package for this month, and count at the extra unit price'+(pr?' ('+pr+')':''); },
      h1:'What would you like us to make?',title:'Task title',titlePh:'e.g. Branch opening reel',needT:'Write a title for the task to go on',idea:'The idea',ideaPh:'The idea, length and style, e.g. a calm 30-second reel…',
      when:'When you would like it',mat:'Materials',matP:'a link or files',files:'Attach files',filesM:'Attach',more:'More details: priority and brief',moreB:'More details: priority, brief and brand library',
      bname:'Name',bnum:'numbered by itself',from:'Starts at',bnamePh:'e.g. Episode',needN:'Write a name for the tasks to go on',bidea:'The shared idea',bideaPh:'It applies to all of them; any task can be changed on its own in the review',
      dates:'Dates',first:'First date',week:'Every week',day:'Every day',sameD:'Same date',rhythm:'Rhythm',
      mh:'More details',opt:'All optional',optB:', and they apply to all the tasks',brand:'Brand library',brandP:'Logo, colours and fonts, on by default',details:'What needs to be done',notes:'Extra instructions',brief:'Creative brief',
      b:{goal:'Goal',audience:'Audience',format:'Format',duration:'Length',tone:'Tone',message:'Message',cta:'Call to action',music:'Music'},
      eh:function(r){ return 'From “'+r+'”, changed on its own'; },et:'Title',ed:'Date',
      rh1:'Review your task',rhN:'Review your tasks',add:'Add another task',pkg:'From your package this month',pkgOver:'What goes past your package this month counts at the extra unit price',
      fine1:'The studio reviews the task and confirms its date; you hear about every step.',fineN:'The studio reviews the tasks and confirms their dates; you hear about every step.',noDate:'No date',edited:'changed',
      gone:function(x){ return '“'+x+'” removed'; },goneN:function(n){ return n+' removed'; },undo:'Undo',openB:function(r){ return 'Open “'+r+'”'; },editB:function(r){ return 'Edit “'+r+'”'; },rmB:function(r){ return 'Remove “'+r+'”'; },
      next:'Next',save:'Save',done:'Done',back:'Back',sending:'Sending…',
      d1:'Your task arrived',dN:'Your tasks arrived',code:'Task number',copy:'Copy the task number',copied:'Task number copied',inP:function(n,p){ return n+' in “'+p+'”'; },
      way:'What happens next',w0:function(n){ return 'You sent '+(n==='1 task'?'the task':n); },now:'Now',w1:'The studio reviews it and confirms its date',w1N:'The studio reviews them and confirms their dates',w2:'We work on it; every version reaches you for review',w3:'Final delivery after your approval',
      track:'Follow the task',trackN:'Follow the tasks',again:'Another task',
      totP:function(u){ return u+' · from your package'; },totQ:'This month of your quota',totN:'in this sending',limit:'Daily task limit reached.',drop:'Drop the files here'};
  var NWD={sun:0,mon:1,tue:2,wed:3,thu:4,fri:5,sat:6}, NS=null, ntw=null, ntT=0;
  var NTX='<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6"/></svg>', NTM='<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6h7"/></svg>', NTP='<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6h7M6 2.5v7"/></svg>';
  var NTCK='<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 6.4l2.7 2.7L10 3.6"/></svg>';
  function pad2(n){ return (n<10?'0':'')+n; }
  function ymdL(d){ return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate()); }
  function ntActive(){ return ((DASH&&DASH.projects)||[]).filter(function(p){ return p.status==='active'; }); }
  function ntPrj(){ return NS.pid==='__single'?{id:'__single',name:NW.single,in_pkg:1}:ntActive().filter(function(p){ return p.id===NS.pid; })[0]||{id:NS.pid,name:''}; }
  // a program's own days, in the week's order ([key, its name, its short name])
  function ntDays(p){ var c=null; try{ c=p&&p.cadence?JSON.parse(p.cadence):null; }catch(_){} var k=c?[].concat(c.days||c.day||[]):[]; return NP.days.filter(function(x){ return k.indexOf(x[0])>-1; }); }
  function ntEvery(ds){ var w=ds.map(function(x){ return AR?x[2]:x[1]; }), s=NP.every+(w.length>1?w.slice(0,-1).join(NP.sep)+NP.and+w[w.length-1]:w[0]); return s; }
  function cap(s){ return AR?s:s.charAt(0).toUpperCase()+s.slice(1); }
  // what the client picks as the kind of work: the package's units (with this month's use), the studio's task types, or nothing
  function ntKinds(){ var a=agOf(ntPrj());
    if(a&&a.units&&a.units.length) return {a:a,list:a.units.map(function(u){ return {id:u.id,name:u.name,inc:a.mode==='package'?(+u.inc||0)+(+((a.carried||{})[u.id])||0):0,used:+((a.used||{})[u.id])||0,price:u.price?u.price+(a.cur||''):'',out:a.mode==='package'&&!u.inc}; })};
    return {a:null,list:(L((C().workspace||{}).taskTypes)||[]).filter(Boolean).map(function(x){ return {id:x,name:x}; })}; }
  function ntGroup(){ var k=ntKinds(); return {unit:k.a&&k.list[0]?k.list[0].id:'',n:1,title:'',from:1,idea:'',date:null,every:ntDays(ntPrj()).length?'p':'w',over:{},gone:{},prio:'normal',details:'',notes:'',brief:{},link:'',files:[],brand:true,bad:0}; }
  // the date of a batch's k-th task: the first date, then the rhythm (the program's days, a week, a day, or the same date), at the same hour
  function ntDateK(g,k){ var d=g.date; if(!d||!d.v) return null; if(!k||g.every==='s') return d;
    var p=d.v.split('-'), t=d.at?new Date(d.at):null, day=new Date(+p[0],p[1]-1,+p[2]), ds=ntDays(ntPrj()).map(function(x){ return NWD[x[0]]; });
    if(g.every==='d') day.setDate(day.getDate()+k);
    else if(g.every==='p'&&ds.length){ for(var i=0;i<k;i++){ do{ day.setDate(day.getDate()+1); }while(ds.indexOf(day.getDay())<0); } }
    else day.setDate(day.getDate()+7*k);
    return {v:ymdL(day),at:t?new Date(day.getFullYear(),day.getMonth(),day.getDate(),t.getHours(),t.getMinutes()).toISOString():'',tz:d.tz}; }
  // one task of a group: its own change if it has one (over), else the batch's name and number, its idea and its date
  function ntSlot(g,k){ var o=g.over[k]||{}, nm=g.title.trim();
    return {k:k,t:o.t!=null?o.t:(g.n>1?(nm?nm+' '+(g.from+k):''):g.title),i:o.i!=null?o.i:g.idea,d:o.d!==undefined?o.d:ntDateK(g,k),own:!!o.own}; }
  function ntTasks(g){ var r=[]; for(var k=0;k<g.n;k++) if(!g.gone[k]) r.push(ntSlot(g,k)); return r; }
  function ntLive(g){ return ntTasks(g).length; }
  function ntAll(){ var n=0; NS.groups.forEach(function(g){ n+=ntLive(g); }); return n; }
  function ntNamed(g){ return ntTasks(g).some(function(x){ return x.t.trim(); }); }
  function ntRange(g){ var r=ntTasks(g), a=r[0], z=r[r.length-1]; if(!a) return '—'; return r.length>1?(a.t&&z.t?a.t+' – '+z.t:'—'):(a.t||'—'); }
  function ntHead(g){ return g.title.trim()?ntRange(g):U2.nw.count(ntLive(g))+(AR?' ':' — ')+NW.same; }
  function ntSpan(g){ var ds=ntTasks(g).map(function(x){ return x.d&&x.d.v; }).filter(Boolean).sort(); if(!ds.length) return ''; var a=ds[0], z=ds[ds.length-1]; return a===z?d6(a):(AR?'من ':'')+d6(a)+(AR?' إلى ':' – ')+d6(z); }
  function ntRhythms(){ var ds=ntDays(ntPrj()); return [ds.length?['p',cap(ntEvery(ds))]:['w',NW.week],['d',NW.day],['s',NW.sameD]]; }
  function ntRhythm(g){ return (ntRhythms().filter(function(x){ return x[0]===g.every; })[0]||[])[1]||''; }
  function ntUse(id){ var u=ntKinds().list.filter(function(x){ return x.id===id; })[0]; if(!u||!u.inc) return null; var n=u.used; NS.groups.forEach(function(g){ if(g.unit===id) n+=ntLive(g); });
    return {u:u,after:n,over:Math.max(0,Math.min(n-u.inc,n-u.used))}; }
  function ntQuota(){ var p=ntPrj(); if(agOf(p)||!p.quota) return null; var n=(+p.month_tasks||0)+ntAll(); return {q:p.quota,n:n,over:n>p.quota}; }
  function ntRoom(g){ return 10-ntAll()+ntLive(g); }   // one sending carries at most ten tasks (the server takes ten)
  function ntBlink(el){ el.classList.remove('ow-bl'); void el.offsetWidth; el.classList.add('ow-bl'); }

  function ntBuild(){ if(ntw) return;
    ntw=document.createElement('div'); ntw.className='lightbox olb ntw'; ntw.id='ntw'; ntw.hidden=true; ntw.setAttribute('role','dialog'); ntw.setAttribute('aria-modal','true'); ntw.setAttribute('aria-label',NW.h0);
    ntw.innerHTML='<div class="ow"></div><div class="nt-toast" role="status"></div><datalist id="ntFmts">'+T.x.fmts.map(function(x){ return '<option value="'+esc(x)+'">'; }).join('')+'</datalist>';
    document.body.appendChild(ntw);
    ntw.addEventListener('click',ntClick); ntw.addEventListener('input',ntInput); ntw.addEventListener('change',ntChange);
    ntw.addEventListener('dragover',function(e){ if(NS&&NS.step===1&&!NS.sent&&e.dataTransfer&&[].indexOf.call(e.dataTransfer.types||[],'Files')>-1){ e.preventDefault(); ntw.classList.add('drop'); } });
    ntw.addEventListener('dragleave',function(e){ if(e.target===ntw||!ntw.contains(e.relatedTarget)) ntw.classList.remove('drop'); });
    ntw.addEventListener('drop',function(e){ ntw.classList.remove('drop'); if(!NS||NS.step!==1||NS.sent) return; e.preventDefault(); ntFiles(e.dataTransfer.files); }); }
  function ntOpen(pid){ if(!shell) return; ntBuild(); if(!ntw.hidden) return;
    NS={step:0,sent:null,more:false,view:'',ed:null,pid:pid||'',groups:[],cur:0,undo:null,busy:false,err:'',back:document.activeElement,brief:innerWidth>860};   // the brief is open where there is room
    ntw.hidden=false; ntw._closing=0; void ntw.offsetWidth; requestAnimationFrame(function(){ ntw.classList.add('show'); });
    document.body.style.overflow='hidden'; root.classList.add('modal-open');
    var go=function(){ if(!NS) return; var act=ntActive(), one=act.filter(function(p){ return p.id===NS.pid; })[0];
      NS.pid=one?(one.single?'__single':one.id):((act.filter(function(p){ return !p.single; })[0]||{}).id||(act.length?'__single':''));
      NS.groups=[ntGroup()]; ntDraw(); setTimeout(function(){ var h=ntw.querySelector('.ow-step h3'); if(h) h.focus({preventScroll:true}); },420); };
    if(DASH&&DASH.projects) go();
    else { ntw.querySelector('.ow').innerHTML='<div class="ow-main"><header class="ow-hd"><div class="ow-prog"></div><button class="ow-x" type="button" data-ntx aria-label="'+NW.x+'">'+NTX+'</button></header><div class="ow-steps"><section class="ow-step"><div class="wskel"><i></i><i></i><i></i></div></section></div></div>';
      api('?view=dash').then(function(j){ if(!NS) return; if(!j.ok){ toast(T.err); return ntClose(); } j._at=Date.now(); DASH=j; go(); }); } }
  function ntClose(){ if(!ntw||ntw.hidden||ntw._closing) return; ntw._closing=1; ntw.classList.remove('show'); var b=NS&&NS.back, sent=NS&&NS.sent; clearTimeout(ntT); ntw.querySelector('.nt-toast').classList.remove('on');
    setTimeout(function(){ ntw.hidden=true; ntw._closing=0; NS=null; document.body.style.overflow=''; root.classList.remove('modal-open'); ntw.querySelector('.ow').innerHTML='';
      if(b&&b.focus&&document.contains(b)) b.focus({preventScroll:true}); if(sent) route(); },340); }
  // the phone's «back»: out of a view inside a shot, then one shot back, then (at the first shot) it closes
  window.EBTaskBack=function(){ if(!NS||NS.sent||!ntw||ntw.hidden) return false;
    if(NS.step===1&&NS.ed){ ntEditBack(); return true; } if(NS.more||NS.view!==''){ NS.more=false; NS.view=''; ntDraw(true); return true; }
    if(NS.step===0&&NS.cur>0){ ntDropAdd(); return true; } if(NS.step>0){ ntGo(NS.step-1); return true; } return false; };
  document.addEventListener('keydown',function(e){ if(e.key!=='Escape'||!ntw||ntw.hidden) return; if(e.target.closest&&e.target.closest('.dw-ov,.dsel')) return; ntClose(); });
  // every «new task» link in the workspace opens the window over the page, in the project it names
  document.addEventListener('click',function(e){ var a=e.target.closest&&e.target.closest('a[href^="#w/new"]'); if(!a||!shell) return; e.preventDefault();
    var m=/^#w\/new(?:\/(p_[a-f0-9]+))?$/.exec(a.getAttribute('href')||''); ntOpen(m&&m[1]); });

  function ntGo(s){ NS.step=Math.max(0,Math.min(2,s)); NS.more=false; if(NS.step!==2) NS.view=''; if(NS.step!==1) NS.ed=null; NS.err=''; ntDraw(true); }
  function ntDropAdd(){ var g=NS.groups[NS.cur]; if(!ntNamed(g)) NS.groups.splice(NS.cur,1); NS.cur=0; ntGo(2); }
  function ntEditBack(){ var g=NS.groups[NS.ed.g], s=JSON.parse(NS.ed.snap); if(s) g.over[NS.ed.k]=s; else delete g.over[NS.ed.k]; NS.ed=null; ntGo(2); }
  // a shot changes on a blink of the steps, like the order window; small changes inside a shot are drawn in place
  function ntDraw(blink,keep){ var ow=ntw.querySelector('.ow');
    var paint=function(){ var tmp=document.createElement('div'); tmp.innerHTML=ntHTML(); var a=ow.querySelector('.ow-main>.ow-steps'), b=tmp.querySelector('.ow-main>.ow-steps');
      if(a&&b){ ['.ow-hd','.ow-ft'].forEach(function(k){ var x=ow.querySelector(k), y=tmp.querySelector(k); if(x&&y) x.replaceWith(y); });
        var xs=ow.querySelector('.ow-sum'), ys=tmp.querySelector('.ow-sum'); if(xs&&ys) xs.replaceWith(ys); else if(xs) xs.remove(); else if(ys) ow.insertBefore(ys,ow.firstChild);
        a.innerHTML=b.innerHTML; }
      else ow.innerHTML=tmp.innerHTML;
      ntFit(); [].forEach.call(ow.querySelectorAll('.ow-go,.ow-bk,.ow-lnk,.nt-send'),function(x){ if(window.EBCentre) EBCentre(x); });
      [].forEach.call(ow.querySelectorAll('.ow-plats input:checked'),function(x){ x.parentNode.scrollIntoView({block:'nearest',inline:'nearest'}); });   // on a phone the chips are one line that slides
      if(keep) setTimeout(function(){ var k=ow.querySelector(keep); if(k) k.focus({preventScroll:true}); },0); };   // after the date wheel has dressed its field
    if(!blink||!ow.querySelector('.ow-steps')||matchMedia('(prefers-reduced-motion: reduce)').matches) return paint();
    ntBlink(ow.querySelector('.ow-steps')); setTimeout(function(){ paint(); var h=ow.querySelector('.ow-step h3'); if(h&&innerWidth>860) h.focus({preventScroll:true}); },150); }
  function ntFit(){ [].forEach.call(ntw.querySelectorAll('textarea[data-grow]'),function(t){ t.style.height='auto'; t.style.height=Math.min(t.scrollHeight,150)+'px'; }); }
  function ntHTML(){ if(NS.sent) return ntDone();
    var act=ntActive(), s=NS.step, g=NS.groups[NS.cur]||NS.groups[0];
    var head='<header class="ow-hd"><div class="ow-prog" role="img" aria-label="'+(s+1)+' / 3">'+[0,1,2].map(function(i){ return '<i'+(i<=s?' class="on"':'')+'></i>'; }).join('')+'</div><button class="ow-x" type="button" data-ntx aria-label="'+NW.x+'">'+NTX+'</button></header>';
    if(!act.length) return '<div class="ow-main">'+head+'<div class="ow-steps"><section class="ow-step"><span class="ow-eb"><b>01</b><i>'+NW.steps[0]+'</i></span><h3 tabindex="-1">'+NW.h0+'</h3><p class="ow-dp">'+U2.nw.noProj+'</p></section></div>'+
      '<footer class="ow-ft"><span></span><div class="ow-nav"><button class="ow-go" type="button" data-ntx><span class="lbl">'+NW.done+'</span></button></div></footer></div>';
    var body=s===0?ntShot0():s===1?(NS.more?ntMore():ntShot1()):ntShot2();
    var sub=(s===1&&NS.more)||(s===2&&NS.view!==''), edit=s===1&&!!NS.ed, last=s===2&&!sub, n=ntAll(), u=ntKinds().list.filter(function(x){ return x.id===g.unit; })[0];
    var named=NS.groups.filter(ntNamed), m=ntLive(g), span=ntSpan(g);
    var sum='<aside class="ow-sum"><span class="ow-k">'+(n>1?'NEW TASKS':'NEW TASK')+'</span><p class="ow-sn">'+esc(ntPrj().name)+'</p><p class="ow-sd">'+[u?esc(u.name):'',m>1?U2.nw.count(m):'',m>1&&span?esc(ntRhythm(g)):'',span?esc(span):''].filter(Boolean).join(' · ')+'</p>'+
      (named.length?'<div class="ow-quote">'+named.map(function(x){ var k=ntLive(x), xu=ntKinds().list.filter(function(y){ return y.id===x.unit; })[0]; return '<div><span><bdi>'+esc(ntRange(x))+'</bdi></span><b>'+esc(xu?xu.name+(k>1?' × '+k:''):k>1?U2.nw.count(k):'')+'</b></div>'; }).join('')+'</div>':'')+ntTot()+'</aside>';
    var foot='<footer class="ow-ft">'+ntTot()+'<div class="ow-nav"><button class="ow-bk" type="button" data-back'+(!sub&&(s>0||NS.cur>0)?'':' hidden')+'><span class="lbl">'+NW.back+'</span></button>'+
      (last?'<button class="eb-metal nt-send" type="button" data-send'+(NS.busy?' disabled':'')+'><span class="lbl">'+esc(NS.busy?NS.busy:U2.nw.sendAll(n))+'</span></button>'
           :'<button class="ow-go" type="button" data-next><span class="lbl">'+(sub?NW.done:edit?NW.save:NW.next)+'</span></button>')+'</div></footer>';
    return sum+'<div class="ow-main">'+head+'<div class="ow-steps"><section class="ow-step" data-step="'+s+'">'+body+'</section></div>'+foot+'</div>'; }
  function ntTot(){ var g=NS.groups[NS.cur]||NS.groups[0], s=g&&ntUse(g.unit), q=!s&&ntQuota(), lab, v, warn=false;
    if(s){ lab=NW.totP(s.u.name); v=s.after+' / '+s.u.inc; warn=s.over>0; } else if(q){ lab=NW.totQ; v=q.n+' / '+q.q; warn=q.over; } else { lab=NW.totN; v=String(ntAll()); }
    return '<div class="ow-tot"><svg class="ow-lid" viewBox="0 0 92 9" aria-hidden="true"><path pathLength="100" d="M1 8Q46 -5 91 8"/></svg><div class="ow-totl"><span>'+esc(lab)+'</span></div><b data-total'+(warn?' class="nt-over"':'')+'>'+esc(v)+'</b></div>'; }
  function ntChips(name,items,on){ return items.map(function(x){ return '<label class="ow-chip"><input type="radio" name="'+name+'" value="'+esc(x[0])+'"'+(x[0]===on?' checked':'')+'><span>'+esc(x[1])+'</span></label>'; }).join(''); }
  // ① what, and how many
  function ntShot0(){ var g=NS.groups[NS.cur], p=ntPrj(), lock=NS.cur>0, k=ntKinds(), n=ntLive(g), room=ntRoom(g), us=ntUse(g.unit), qt=ntQuota(), ds=ntDays(p);
    var act=ntActive(), list=act.filter(function(x){ return !x.single; }).map(function(x){ return [x.id,x.name]; }).concat([['__single',NW.single]]);
    var kinds=k.a?'<div class="ow-adw"><span class="ow-lab">'+(k.a.mode==='package'?NW.typeP:NW.type)+'</span><ul class="ow-ads">'+k.list.concat([{id:'',name:NW.other}]).map(function(x){
        return '<li><label><input type="radio" name="ntu" value="'+esc(x.id)+'"'+(x.id===g.unit?' checked':'')+'><i class="ow-ck">'+NTCK+'</i><span>'+esc(x.name)+'</span>'+(x.inc?'<b'+(x.used>=x.inc?' class="nt-over"':'')+'>'+x.used+' / '+x.inc+'</b>':x.out?'<b class="nt-of">'+NW.outP+'</b>':'')+'</label></li>'; }).join('')+'</ul></div>'
      :k.list.length?'<fieldset class="ow-plats"><legend>'+NW.type+'</legend><div class="opts">'+k.list.map(function(x){ return '<label class="ow-chip"><input type="checkbox" data-kind value="'+esc(x.id)+'"'+(x.id===g.unit?' checked':'')+'><span>'+esc(x.name)+'</span></label>'; }).join('')+'</div></fieldset>':'';
    var o=us?Math.min(us.over,n):0;
    return '<span class="ow-eb"><b>01</b><i>'+NW.steps[0]+'</i></span><h3 tabindex="-1">'+(lock?NW.h0b:NW.h0)+'</h3>'+
      (lock?'<p class="ow-dp nt-lock">'+NW.lock('<bdi>'+esc(p.name)+'</bdi>')+'</p>':'<fieldset class="ow-plats"><legend>'+NW.prj+'</legend><div class="opts">'+ntChips('ntp',list,NS.pid)+'</div></fieldset>')+kinds+
      '<div class="ow-qty"><button type="button" data-q="-1" aria-label="'+(AR?'أقل':'Fewer')+'"'+(n<2?' disabled':'')+'>'+NTM+'</button><div><output aria-live="polite">'+n+'</output><span>'+(n===1?U2.nw.count(1):NW.same)+'</span></div><button type="button" data-q="1" aria-label="'+(AR?'أكثر':'More')+'"'+(n>=room?' disabled':'')+'>'+NTP+'</button></div>'+
      (n>=room&&(n>1||NS.groups.length>1)?'<p class="nt-hint">'+U2.nw.max+'</p>':n>1&&ds.length?'<p class="nt-hint">'+NW.hint('<bdi>'+esc(p.name)+'</bdi>',esc(ntEvery(ds)))+'</p>':'')+
      (o?'<p class="nt-note">'+esc(NW.over(o,n,us.u.price))+'</p>':qt&&qt.over?'<p class="nt-note">'+T.x.overNote+'</p>':''); }
  // the materials of a group: a link, and files that go up once the tasks exist
  function ntMat(g){ return '<div class="ow-row nt-matr"><span>'+NW.mat+'<small class="nt-sub">'+NW.matP+'</small></span><span class="nt-mat"><input class="nt-row-in" type="url" inputmode="url" dir="ltr" data-f="link" value="'+esc(g.link)+'" placeholder="Drive / Dropbox" aria-label="'+NW.mat+'">'+
      '<button type="button" class="nt-pick" data-pick>'+(innerWidth>860?NW.files:NW.filesM)+'</button><input type="file" multiple hidden data-files></span></div>'+
      (g.files.length?'<div class="nt-fls">'+g.files.map(function(x,i){ return '<span class="nt-fl1"><bdi>'+esc(x.file.name)+'</bdi><small>'+esc(fsize(x.file.size))+'</small><button type="button" data-unfile="'+i+'" aria-label="'+esc(AT.rm)+'">×</button></span>'; }).join('')+'</div>':''); }
  function ntMoreB(){ return '<button type="button" class="nt-more" data-more>'+(DASH&&DASH.brand_n?NW.moreB:NW.more)+openPill()+'</button>'; }
  function ntDateIn(f,d,label){ var mn=ymdL(new Date()); return '<input type="date" data-time data-f="'+f+'" min="'+mn+'" value="'+esc(d&&d.v||'')+'"'+(d&&d.at?' data-at="'+esc(d.at)+'" data-tz="'+esc(d.tz||'')+'"':'')+' aria-label="'+esc(label)+'">'; }
  // ② the idea: of one task, of a batch, or of one task of a batch
  function ntShot1(){ var g=NS.groups[NS.cur];
    if(NS.ed){ var eg=NS.groups[NS.ed.g], x=ntSlot(eg,NS.ed.k);
      return '<span class="ow-eb"><b>02</b><i>'+NW.steps[1]+'</i></span><h3 class="nt-eh" tabindex="-1">'+esc(x.t||NW.et)+'</h3><p class="ow-dp">'+NW.eh('<bdi>'+esc(ntRange(eg))+'</bdi>')+'</p>'+
        '<label class="ow-fld'+(NS.ed.bad?' bad':'')+'"><span>'+NW.et+'</span><span class="ow-in"><input data-f="et" value="'+esc(x.t)+'" maxlength="140" dir="auto"></span><em class="ow-err">'+NW.needT+'</em></label>'+
        '<label class="ow-fld"><span>'+NW.idea+'</span><span class="ow-in"><textarea data-f="ei" data-grow rows="1" maxlength="4000" dir="auto">'+esc(x.i)+'</textarea></span></label>'+
        '<div class="ow-rows"><label class="ow-row ow-date"><span>'+NW.ed+'</span>'+ntDateIn('ed',x.d,NW.ed)+'</label></div>'; }
    if(g.n>1){ var r=ntTasks(g);
      return '<span class="ow-eb"><b>02</b><i>'+NW.steps[1]+' · '+U2.nw.count(r.length)+'</i></span><h3 class="nt-bh" tabindex="-1">'+esc(ntHead(g))+'</h3>'+
        '<div class="ow-fld nt-name'+(g.bad?' bad':'')+'"><span class="nt-nh"><label for="ntName">'+NW.bname+'<small>'+NW.bnum+'</small></label><span class="nt-step">'+NW.from+
          '<button type="button" data-from="-1" aria-label="'+(AR?'أقل':'Lower')+'"'+(g.from<2?' disabled':'')+'>'+NTM+'</button><output>'+g.from+'</output><button type="button" data-from="1" aria-label="'+(AR?'أكثر':'Higher')+'">'+NTP+'</button></span></span>'+
          '<span class="ow-in"><input id="ntName" data-f="title" value="'+esc(g.title)+'" placeholder="'+NW.bnamePh+'" maxlength="120" dir="auto"></span><em class="ow-err">'+NW.needN+'</em></div>'+
        '<label class="ow-fld"><span>'+NW.bidea+'</span><span class="ow-in"><textarea data-f="idea" data-grow rows="1" maxlength="4000" placeholder="'+NW.bideaPh+'" dir="auto">'+esc(g.idea)+'</textarea></span></label>'+
        '<div class="ow-rows"><div class="ow-row ow-date nt-dates"><span class="nt-dl">'+NW.dates+'</span>'+ntDateIn('date',g.date,NW.first)+
          (g.date?'<i class="nt-br"></i><span class="nt-ev" role="radiogroup" aria-label="'+NW.rhythm+'">'+ntRhythms().map(function(e){ return '<button type="button" role="radio" data-every="'+e[0]+'" aria-checked="'+(g.every===e[0])+'">'+esc(e[1])+'</button>'; }).join('')+'</span>':'')+'</div>'+ntMat(g)+'</div>'+ntMoreB(); }
    return '<span class="ow-eb"><b>02</b><i>'+NW.steps[1]+'</i></span><h3 tabindex="-1">'+NW.h1+'</h3>'+
      '<label class="ow-fld'+(g.bad?' bad':'')+'"><span>'+NW.title+'</span><span class="ow-in"><input data-f="title" value="'+esc(g.title)+'" placeholder="'+NW.titlePh+'" maxlength="140" dir="auto"></span><em class="ow-err">'+NW.needT+'</em></label>'+
      '<label class="ow-fld"><span>'+NW.idea+'</span><span class="ow-in"><textarea data-f="idea" data-grow rows="1" maxlength="4000" placeholder="'+NW.ideaPh+'" dir="auto">'+esc(g.idea)+'</textarea></span></label>'+
      '<div class="ow-rows"><label class="ow-row ow-date"><span>'+NW.when+'</span>'+ntDateIn('date',g.date,NW.when)+'</label>'+ntMat(g)+'</div>'+ntMoreB(); }
  function ntMore(){ var g=NS.groups[NS.cur], W=C().workspace||{};
    return '<span class="ow-eb"><b>02</b><i>'+NW.steps[1]+'</i></span><h3 tabindex="-1">'+NW.mh+'</h3><p class="ow-dp">'+NW.opt+(g.n>1?NW.optB:'')+'</p><div class="nt-mb">'+
      '<fieldset class="ow-plats"><legend>'+T.f.prio+'</legend><div class="opts">'+ntChips('ntpr',['normal','high','urgent'].map(function(p){ return [p,L((W.priorities||{})[p])||T.p[p]]; }),g.prio)+'</div></fieldset>'+
      (DASH&&DASH.brand_n?'<div class="ow-rows"><div class="ow-row"><span>'+NW.brand+'<small class="nt-sub">'+NW.brandP+'</small></span><button type="button" class="nt-sw" role="switch" data-brand aria-checked="'+g.brand+'" aria-label="'+NW.brand+'"></button></div></div>'+gapNote():'')+
      '<div class="nt-two"><label><span class="nt-lab">'+NW.details+'</span><textarea class="nt-fl" data-f="details" data-grow rows="1" maxlength="6000" dir="auto">'+esc(g.details)+'</textarea></label>'+
        '<label><span class="nt-lab">'+NW.notes+'</span><textarea class="nt-fl" data-f="notes" data-grow rows="1" maxlength="3000" dir="auto">'+esc(g.notes)+'</textarea></label></div>'+
      '<div>'+fold(NW.brief,'<div class="nt-brief">'+['goal','audience','format','duration','tone','message','cta','music'].map(function(b){ return '<input class="nt-fl" data-b="'+b+'" value="'+esc(g.brief[b]||'')+'" maxlength="'+(b==='format'?120:600)+'" placeholder="'+NW.b[b]+'" aria-label="'+esc(T.x.b[b])+'" dir="auto"'+(b==='format'?' list="ntFmts"':'')+'>'; }).join('')+'</div>',NS.brief)+'</div></div>'; }
  // ③ the review: a row for each task or batch (its circle is how many tasks it holds); a batch opens to its own tasks
  function ntShot2(){ var n=ntAll(), K=ntKinds(), types=K.list.filter(function(u){ return NS.groups.some(function(g){ return g.unit===u.id; }); }).map(function(u){ return ntUse(u.id); }).filter(Boolean);
    var name=function(g){ var u=K.list.filter(function(x){ return x.id===g.unit; })[0]; return u?u.name:''; };
    if(NS.view!==''){ var gi=+NS.view, g=NS.groups[gi], r=ntTasks(g), two=r.length>5&&innerWidth>860;
      return '<span class="ow-eb"><b>03</b><i>'+NW.steps[2]+'</i></span><h3 tabindex="-1">'+esc(ntRange(g))+'</h3><p class="ow-dp">'+[U2.nw.count(r.length),name(g),g.date?ntRhythm(g):''].filter(Boolean).map(esc).join(' · ')+'</p>'+
        '<div class="nt-list'+(two?' two" style="grid-template-rows:repeat('+Math.ceil(r.length/2)+',auto)':'')+'">'+r.map(function(x){ return '<div class="nt-t nt-c"><div><b><bdi>'+esc(x.t||'—')+'</bdi></b><small>'+esc(x.d?mo8(x.d.at,x.d.v):NW.noDate)+(x.own?' · '+NW.edited:'')+'</small></div>'+
          '<button type="button" class="nt-pl" data-edit="'+gi+':'+x.k+'" aria-label="'+esc(NW.editB(x.t))+'">'+openPill()+'</button><button type="button" class="nt-rm" data-rmt="'+gi+':'+x.k+'" aria-label="'+esc(NW.rmB(x.t))+'">×</button></div>'; }).join('')+'</div>'; }
    return '<span class="ow-eb"><b>03</b><i>'+NW.steps[2]+'</i></span><h3 tabindex="-1">'+(n>1?NW.rhN:NW.rh1)+'</h3><p class="ow-dp"><bdi>'+esc(ntPrj().name)+'</bdi> · '+U2.nw.count(n)+'</p>'+
      '<div class="nt-list">'+NS.groups.map(function(g,gi){ var m=ntLive(g), sp=ntSpan(g), rg=ntRange(g);
        return '<div class="nt-t'+(m>1?' nt-g':'')+'"><i>'+m+'</i><div><b><bdi>'+esc(rg)+'</bdi></b><small>'+[name(g),m>1&&g.date?ntRhythm(g):'',sp].filter(Boolean).map(esc).join(' · ')+'</small></div>'+
          (m>1?'<button type="button" class="nt-pl" data-open="'+gi+'" aria-label="'+esc(NW.openB(rg))+'">'+openPill()+'</button>':'<button type="button" class="nt-pl" data-one="'+gi+'" aria-label="'+esc(NW.editB(rg))+'">'+openPill()+'</button>')+
          (NS.groups.length>1?'<button type="button" class="nt-rm" data-rmg="'+gi+'" aria-label="'+esc(NW.rmB(rg))+'">×</button>':'<span></span>')+'</div>'; }).join('')+'</div>'+
      (n<10?'<button type="button" class="nt-add" data-add><i>+</i>'+NW.add+'</button>':'<p class="nt-hint nt-hs">'+U2.nw.max+'</p>')+
      (types.length?'<div class="ow-rows nt-pkg">'+types.map(function(s,i){ return '<div class="ow-row"><span>'+(i?'':NW.pkg)+'</span><b'+(s.over?' class="nt-over"':'')+'>'+esc(s.u.name)+' <bdi dir="ltr">'+s.after+' / '+s.u.inc+'</bdi></b></div>'; }).join('')+'</div>':'')+
      (types.some(function(s){ return s.over; })?'<p class="nt-note">'+NW.pkgOver+'</p>':ntQuota()&&ntQuota().over?'<p class="nt-note">'+T.x.overNote+'</p>':'')+
      (NS.err?'<p class="nt-err" role="alert">'+esc(NS.err)+'</p>':'')+'<p class="ow-fine">'+(n>1?NW.fineN:NW.fine1)+'</p>'; }
  // after sending, the window itself becomes «the road»
  function ntDone(){ var j=NS.sent, n=j.refs.length, w=U2.nw.count(n);
    return '<div class="ow-main"><header class="ow-hd"><div class="ow-prog" role="img"><i class="on"></i><i class="on"></i><i class="on"></i></div><button class="ow-x" type="button" data-ntx aria-label="'+NW.x+'">'+NTX+'</button></header>'+
      '<div class="ow-done"><div class="ow-dtop"><svg class="ow-ring" viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="44"/><path d="M31 49.5l11.5 11.5L66 37"/></svg><div><h3 tabindex="-1">'+(n>1?NW.dN:NW.d1)+'</h3>'+
        (n>1?'<p class="ow-dp nt-in">'+NW.inP(w,'<bdi>'+esc(j.pname||'')+'</bdi>')+'</p>':'<button class="ow-code" type="button" data-code aria-label="'+NW.copy+'"><span>'+NW.code+'</span><b>'+esc(j.refs[0])+'</b><svg viewBox="0 0 14 14" aria-hidden="true"><rect x="4.5" y="4.5" width="8" height="8" rx="2"/><path d="M9.5 2.5h-6a1 1 0 0 0-1 1v6"/></svg></button>')+'</div></div>'+
        (j.failed?'<p class="ow-dp">'+esc(AT.failed(j.failed))+'</p>':'')+
        '<div class="ow-way"><span class="ow-lab">'+NW.way+'</span><ol class="ow-tl"><li class="done"><i>'+NTCK+'</i><div><b>'+esc(NW.w0(w))+'</b><span>'+NW.now+'</span></div></li>'+
          [n>1?NW.w1N:NW.w1,NW.w2,NW.w3].map(function(s,i){ return '<li'+(i?'':' class="act"')+'><i>'+(i+2)+'</i><div><b>'+s+'</b></div></li>'; }).join('')+'</ol></div>'+
        '<div class="ow-acts"><a class="ow-go" href="'+(n>1?(NS.pid==='__single'?'#w/tasks':'#w/p/'+esc(NS.pid)):'#w/t/'+esc(j.refs[0]))+'" data-track><span class="lbl">'+(n>1?NW.trackN:NW.track)+'</span></a><button type="button" class="ow-lnk" data-again><span class="lbl">'+NW.again+'</span></button></div></div></div>'; }

  function ntSay(msg,undo){ var t=ntw.querySelector('.nt-toast'); t.innerHTML=esc(msg)+(undo?'<button type="button" data-undo>'+NW.undo+'</button>':''); t.classList.add('on'); clearTimeout(ntT);
    ntT=setTimeout(function(){ t.classList.remove('on'); if(NS) NS.undo=null; },undo?5000:2400); }
  function ntKeep(){ NS.undo={groups:JSON.stringify(NS.groups,function(k,v){ return k==='files'?undefined:v; }),files:NS.groups.map(function(g){ return g.files; }),view:NS.view}; }
  function ntFiles(fl){ var g=NS.groups[NS.cur]; if(!g||NS.ed) return; [].forEach.call(fl||[],function(f){ if(g.files.length<20&&ATX.test(f.name)&&f.size>0&&f.size<=5*1073741824) g.files.push({file:f,cat:/^(video|audio)\//.test(f.type)?'raw':'reference'}); }); ntDraw(false); }
  function ntClick(e){ var t=e.target, a, g=NS&&NS.groups[NS.cur];
    if(t===ntw||t.closest('[data-ntx]')) return ntClose();
    if(!NS) return;
    if(t.closest('[data-undo]')){ var u=NS.undo; if(u){ NS.groups=JSON.parse(u.groups); NS.groups.forEach(function(x,i){ x.files=u.files[i]||[]; }); NS.view=u.view; NS.cur=0; NS.undo=null; } ntw.querySelector('.nt-toast').classList.remove('on'); return ntDraw(false); }
    if(t.closest('[data-track]')){ e.preventDefault(); var h=t.closest('[data-track]').getAttribute('href'), same=location.hash===h; NS.sent=null; ntClose(); setTimeout(function(){ if(same) route(); else location.hash=h; },360); return; }
    if(t.closest('[data-again]')){ var keep=NS.pid; NS.sent=null; NS.step=0; NS.cur=0; NS.view=''; NS.more=false; NS.ed=null; NS.pid=keep; NS.groups=[ntGroup()]; return ntDraw(true); }
    if(t.closest('[data-code]')){ try{ navigator.clipboard.writeText(NS.sent.refs[0]).then(function(){ ntSay(NW.copied); },function(){}); }catch(_){} return; }
    if((a=t.closest('[data-q]'))){ g.n=Math.max(1,Math.min(ntRoom(g),ntLive(g)+(+a.dataset.q))); g.gone={}; Object.keys(g.over).forEach(function(k){ if(+k>=g.n) delete g.over[k]; }); return ntDraw(false,'[data-q="'+a.dataset.q+'"]'); }
    if((a=t.closest('[data-from]'))){ g.from=Math.max(1,Math.min(999,g.from+(+a.dataset.from))); return ntDraw(false,'[data-from="'+a.dataset.from+'"]'); }
    if((a=t.closest('[data-every]'))){ g.every=a.dataset.every; return ntDraw(false,'[data-every="'+g.every+'"]'); }
    if(t.closest('[data-next]')){
      if(NS.step===1&&NS.more){ NS.more=false; return ntDraw(true); }
      if(NS.step===2&&NS.view!==''){ NS.view=''; return ntDraw(true); }
      if(NS.step===1&&NS.ed){ if(!ntSlot(NS.groups[NS.ed.g],NS.ed.k).t.trim()){ NS.ed.bad=1; return ntDraw(false,'[data-f="et"]'); } NS.ed=null; return ntGo(2); }
      if(NS.step===1&&!g.title.trim()){ g.bad=1; return ntDraw(false,'[data-f="title"]'); }
      return ntGo(NS.step+1); }
    if(t.closest('[data-back]')){ if(NS.step===1&&NS.ed) return ntEditBack(); if(NS.step===0&&NS.cur>0) return ntDropAdd(); return ntGo(NS.step-1); }
    if(t.closest('[data-send]')) return ntSend();
    if(t.closest('[data-add]')){ var last=NS.groups[NS.groups.length-1], ng=ntGroup(); ng.unit=last.unit; NS.groups.push(ng); NS.cur=NS.groups.length-1; return ntGo(0); }
    if((a=t.closest('[data-open]'))){ NS.view=a.dataset.open; return ntDraw(true); }
    if((a=t.closest('[data-one]'))){ NS.cur=+a.dataset.one; return ntGo(1); }
    if((a=t.closest('[data-edit]'))){ var q=a.dataset.edit.split(':'), eg=NS.groups[+q[0]]; NS.ed={g:+q[0],k:+q[1],snap:JSON.stringify(eg.over[+q[1]]||null),bad:0}; NS.step=1; NS.more=false; return ntDraw(true); }
    if((a=t.closest('[data-rmg]'))){ var gi=+a.dataset.rmg, gone=NS.groups[gi], m=ntLive(gone), was=ntRange(gone); ntKeep(); NS.groups.splice(gi,1); NS.cur=0; ntDraw(false); return ntSay(m>1?NW.goneN(U2.nw.count(m)):NW.gone(was),true); }
    if((a=t.closest('[data-rmt]'))){ var r=a.dataset.rmt.split(':'), rg=NS.groups[+r[0]], nm=ntSlot(rg,+r[1]).t; ntKeep(); rg.gone[+r[1]]=true; var left=ntTasks(rg);
      // a batch down to one task becomes that one task, with its own name, idea and date
      if(left.length===1){ var x=left[0]; Object.assign(rg,{n:1,title:x.t,idea:x.i,date:x.d,over:{},gone:{}}); NS.view=''; }
      ntDraw(false); return ntSay(NW.gone(nm),true); }
    if(t.closest('[data-more]')){ NS.more=true; return ntDraw(true); }
    if((a=t.closest('[data-fold]'))){ NS.brief=a.getAttribute('aria-expanded')!=='true'; a.setAttribute('aria-expanded',String(NS.brief)); a.nextElementSibling.hidden=!NS.brief; return; }
    if(t.closest('[data-brand]')){ g.brand=!g.brand; return ntDraw(false,'[data-brand]'); }
    if(t.closest('[data-pick]')){ var fi=ntw.querySelector('[data-files]'); if(fi) fi.click(); return; }
    if((a=t.closest('[data-unfile]'))){ g.files.splice(+a.dataset.unfile,1); return ntDraw(false); }
    // a whole date line opens its wheel (and never the browser's own picker)
    var row=t.closest('.ow-date'); if(row&&!t.closest('.dw,input,button,a')){ e.preventDefault(); var op=row.querySelector('.dw'); if(op) setTimeout(function(){ op.click(); },0); } }
  function ntInput(e){ var t=e.target, f=t.dataset&&t.dataset.f, g=NS&&NS.groups[NS.cur]; if(!g) return;
    if(NS.ed&&(f==='et'||f==='ei')){ var eg=NS.groups[NS.ed.g], o=eg.over[NS.ed.k]||(eg.over[NS.ed.k]={}); o.own=true;
      if(f==='et'){ o.t=t.value; var eh=ntw.querySelector('.nt-eh'); if(eh) eh.textContent=t.value||NW.et; if(NS.ed.bad&&t.value.trim()){ NS.ed.bad=0; t.closest('.ow-fld').classList.remove('bad'); } } else o.i=t.value; }
    else if(f==='title'){ g.title=t.value; if(g.bad&&g.title.trim()){ g.bad=0; t.closest('.ow-fld').classList.remove('bad'); } var bh=ntw.querySelector('.nt-bh'); if(bh) bh.textContent=ntHead(g); }
    else if(f==='idea'||f==='details'||f==='notes'||f==='link') g[f]=t.value;
    else if(t.dataset&&t.dataset.b) g.brief[t.dataset.b]=t.value;
    if(t.hasAttribute&&t.hasAttribute('data-grow')){ t.style.height='auto'; t.style.height=Math.min(t.scrollHeight,150)+'px'; } }
  function ntChange(e){ var t=e.target, g=NS&&NS.groups[NS.cur]; if(!g) return;
    if(t.name==='ntp'){ NS.pid=t.value; var k=ntKinds(), ok=function(id){ return k.list.some(function(x){ return x.id===id; }); }, ev=ntDays(ntPrj()).length?'p':'w';
      NS.groups.forEach(function(x){ if(!ok(x.unit)) x.unit=k.a&&k.list[0]?k.list[0].id:''; x.every=ev; }); return ntDraw(false,'input[name="ntp"]:checked'); }
    if(t.name==='ntu'){ g.unit=t.value; return ntDraw(false,'input[name="ntu"]:checked'); }
    if(t.hasAttribute('data-kind')){ g.unit=t.checked?t.value:''; return ntDraw(false,'[data-kind][value="'+t.value.replace(/"/g,'')+'"]'); }
    if(t.name==='ntpr'){ g.prio=t.value; return; }
    if(t.hasAttribute('data-files')){ ntFiles(t.files); t.value=''; return; }
    if(t.dataset.f==='date'||t.dataset.f==='ed'){ var d=t.value?{v:t.value,at:t.dataset.at||'',tz:t.dataset.tz||''}:null;
      if(t.dataset.f==='ed'){ var eg=NS.groups[NS.ed.g], o=eg.over[NS.ed.k]||(eg.over[NS.ed.k]={}); o.d=d; o.own=true; } else g.date=d;
      return ntDraw(false,'.ow-date .dw'); } }
  // one task as the server takes it (the same fields the page sent before)
  function ntItem(g,x){ var K=ntKinds(), u=K.list.filter(function(y){ return y.id===g.unit; })[0], b={};
    Object.keys(g.brief).forEach(function(k){ var v=String(g.brief[k]||'').trim(); if(v) b[k]=v; });
    return {title:x.t.trim(),type:u?u.name:'',requested_date:x.d?x.d.v:'',requested_at:x.d?x.d.at:'',requested_tz:x.d?x.d.tz:'',priority:g.prio,description:x.i.trim(),details:g.details.trim(),notes:g.notes.trim(),
      links:/^https?:\/\//i.test(g.link.trim())?[{label:'',url:g.link.trim()}]:[],brand_lib:!!(DASH&&DASH.brand_n&&g.brand),brief:b}; }
  function ntSend(){ if(NS.busy) return; var items=[], whose=[]; NS.err='';
    NS.groups.forEach(function(g,gi){ ntTasks(g).forEach(function(x){ items.push(ntItem(g,x)); whose.push(gi); }); });
    if(!items.length) return;
    NS.busy=NW.sending; ntDraw(false);
    api('',{action:'tasks',project:NS.pid,items:items}).then(function(j){
      if(!j.ok){ NS.busy=false; NS.err=j.error==='date'?T.f.bad:j.error==='too many attempts'?NW.limit:j.error==='title'?T.f.need:T.err; return ntDraw(false); }
      j.pname=ntPrj().name; PC=null; TC=null; api('?view=dash').then(function(d){ if(d&&d.ok){ d._at=Date.now(); DASH=d; } else DASH=null; });
      // files: a single task's go to that task; a batch's shared ones go to the project once (they belong to all its tasks)
      var pid=j.project||NS.pid, q=[]; NS.groups.forEach(function(g,gi){ var at=whose.indexOf(gi), one=ntLive(g)===1; g.files.forEach(function(x){ q.push({f:x.file,cat:x.cat,task:one?(j.ids||[])[at]:undefined}); }); });
      var k=0, bad=0, fin=function(){ j.failed=bad; NS.busy=false; NS.sent=j; ntDraw(true); };
      if(!q.length) return fin();
      var next=function(){ if(k>=q.length) return fin(); var it=q[k++]; NS.busy=AT.up(k,q.length); var lb=ntw.querySelector('.nt-send .lbl'); if(lb) lb.textContent=NS.busy;
        upload(it.f,{scope:'project',project:pid,category:it.cat,task:it.task},function(){}).then(next,function(){ bad++; next(); }); };
      next(); }); }
  var AT=AR?{h:'المرفقات',hint:'مراجع أو مواد خام · حتى 5GB للملف',drop:'اسحب الملفات هنا',or:'أو اضغط للاختيار',types:'فيديو، صور، صوت، PDF، أو ملف مضغوط',
      cat:{raw:'مواد خام',reference:'مرجع'},rm:'إزالة',up:function(i,n){ return 'يُرفع الملف '+i+' من '+n+'…'; },failed:function(n){ return 'تعذّر رفع '+n+' من الملفات، ويمكنك رفعها من صفحة المشروع'; }}
    :{h:'Attachments',hint:'References or raw footage · up to 5GB per file',drop:'Drop files here',or:'or click to choose',types:'Video, images, audio, PDF or an archive',
      cat:{raw:'Raw footage',reference:'Reference'},rm:'Remove',up:function(i,n){ return 'Uploading file '+i+' of '+n+'…'; },failed:function(n){ return n+' file(s) could not be uploaded; you can add them from the project page'; }};
  function fsize(n){ return n>=1073741824?(n/1073741824).toFixed(1)+'GB':n>=1048576?(n/1048576).toFixed(1)+'MB':Math.max(1,Math.round(n/1024))+'KB'; }
  var ATX=/\.(mp4|mov|m4v|webm|mxf|avi|mp3|wav|aac|m4a|aif|aiff|flac|jpg|jpeg|png|webp|gif|heic|tif|tiff|psd|ai|eps|svg|pdf|doc|docx|ppt|pptx|xls|xlsx|txt|rtf|zip|rar|7z|ttf|otf|woff|woff2|prproj|aep|drp|srt|vtt|csv|json)$/i;
  function briefHTML(b){ if(!b) return ''; var k=Object.keys(b).filter(function(x){ return b[x]; }); if(!k.length) return '';
    return '<h4>'+T.x.brief+'</h4><dl class="wbriefl">'+k.map(function(x){ return '<div><dt>'+esc(T.x.b[x]||x)+'</dt><dd>'+esc(b[x])+'</dd></div>'; }).join('')+'</dl>'; }
  /* ---- project: tasks · discussion · files ---- */
  var PC=null;
  function project(id,tab,force,month){
    if(!force&&PC&&PC.id===id&&Date.now()-PC.at<30000) return drawProject(PC.j,tab,month);
    loading();
    api('?project='+encodeURIComponent(id)).then(function(j){ if(!j.ok) return fail(j); PC={id:id,j:j,at:Date.now()}; drawProject(j,tab,month); });
  }
  // a project (30 Nov): its name and where it stands, its facts on hairlines, its four parts in a glass capsule, and under them
  // its tasks as rows (what waits on the client first, then the studio's, the completed, the closed), its schedule and activity folded
  function drawProject(j,tab,month){ var p=j.project, nf=(j.files||[]).length+(j.delivered||[]).length, nc=(j.comments||[]).length;
    var open=j.tasks.filter(function(t){ return OPEN.indexOf(t.status)>=0; }).length, done=j.tasks.filter(function(t){ return t.status==='completed'; }).length;
    var a=agOf(p), pull=a?a.units.map(function(u){ var k=((a.by||{})[u.id]||{})[p.id]; return k?u.name+' '+k:''; }).filter(Boolean).join('، ')||AGT.none:'';
    var facts=[].concat(p.start_date?[[T.start,esc(d6(p.start_date))]]:[],p.end_date?[[T.end,esc(d6(p.end_date))]]:[],
      (p.services||[]).length?[[T.services,p.services.map(function(s){ var sv=(C().services||[]).filter(function(x){return x.id===s})[0]; return esc(sv?L(sv.name):s); }).join('، ')]]:[],
      a?[[XP.pull,esc(pull)]]:p.quota?[[T.x.quota,'<bdi dir="ltr">'+(j.quota_used||0)+' / '+p.quota+'</bdi>']]:[],
      p.drive_url?[[T.x.drive,'<a class="x-ip" href="'+esc(p.drive_url)+'" target="_blank" rel="noopener noreferrer" title="'+esc(T.x.drive)+'">'+openPill(T.x.drive)+'</a>']]:[]);
    var sub=[p.single?SGK:(T.types[p.type]||p.type)+cadOf(p)].concat(p.status!=='active'?[T.pst[p.status]||p.status]:[]).map(esc).join(' · ')+(j.tasks.length?' · '+XP.oc(open,done):'');
    host.innerHTML='<div class="x x-col"><a class="x-crumb" href="#w/projects">← '+XP.back+'</a><h2 class="x-title"><bdi>'+esc(p.name)+'</bdi></h2><p class="x-sub">'+sub+'</p>'+
      (p.description?'<div class="x-desc">'+para(p.description)+'</div>':'')+
      (facts.length?'<div class="x-facts">'+facts.map(function(f){ return '<div><span>'+f[0]+'</span><b>'+f[1]+'</b></div>'; }).join('')+'</div>':'')+
      '<div class="x-hd x-tabs"><nav class="x-seg glass" aria-label="'+esc(p.name)+'">'+[['tasks',T.tabs.tasks,j.tasks.length],['talk',T.tabs.talk,nc],['files',T.tabs.files,nf],['report',T.x.report,0]].map(function(x){ var on=tab===x[0];
        return '<a href="#w/p/'+esc(p.id)+(x[0]==='tasks'?'':'/'+x[0])+'"'+(on?' class="on" aria-current="page"':'')+'>'+x[1]+(x[2]?'<b>'+x[2]+'</b>':'')+'</a>'; }).join('')+'</nav></div><div class="wpbody"></div></div>';
    var body=host.querySelector('.wpbody'); rise();
    // «new task» in the bar and in the dock starts in this project while it is open
    if(p.status==='active') [].forEach.call(document.querySelectorAll('.nav .bar>.btn.ws-new,.wnav a.wnav-new'),function(b){ b.setAttribute('href','#w/new/'+p.id); });
    if(tab==='talk'){ body.innerHTML='<p class="x-sub x-talkp">'+T.cm.talkP+'</p>'+thread(j.comments,j.me); bindThread(body,{scope:'project',project:p.id},function(){ project(p.id,'talk',true); }); return; }
    if(tab==='files'){ filesView(body,j); return; }
    if(tab==='report'){ reportView(body,p,month); return; }
    var rank=function(t){ return WAITS.indexOf(t.status)>=0?0:LIVES.indexOf(t.status)>=0?1:t.status==='completed'?2:3; }, dk=function(t){ return t.confirmed_date||t.requested_date||'9'; };
    var L2=j.tasks.slice().sort(function(x,y){ var r=rank(x)-rank(y); if(r) return r; if(rank(x)<2){ var e=dk(x), f=dk(y); return e<f?-1:e>f?1:0; } var u=x.updated_at||'', v=y.updated_at||''; return u<v?1:u>v?-1:0; });
    body.innerHTML=(L2.length?'<div class="x-one">'+L2.map(function(t){ return xTask(t,1); }).join('')+'</div>':'<p class="x-empty">'+T.noTasks+'</p>')+
      ((j.recurring||[]).length?fold(T.x.rec,'<p class="x-sub">'+T.x.recP+'</p>'+j.recurring.map(function(r){ return '<div class="x-nx2"><b><bdi>'+esc(r.title)+'</bdi></b><span>'+esc(T.x.every[r.every])+' · '+esc(r.every==='week'?T.x.dows[r.dow||0]:T.x.dom+(r.dom||1))+' · '+T.x.next+': '+esc(d6(r.next_run))+'</span></div>'; }).join('')):'')+
      fold(T.activity,j.activity.length?'<ul class="wact">'+j.activity.map(function(a2){ var t=j.tasks.filter(function(x){return x.id===a2.task_id})[0]; a2.task_ref=t&&t.ref; return actText(a2); }).join('')+'</ul>':'<p class="x-sub">'+T.noAct+'</p>');
  }

  /* ---- comments (task comments + project discussion share one thread) ---- */
  function thread(list,me,quiet){
    return '<section class="wsec wthread"><div class="wcmts">'+((list||[]).length?list.map(function(c){ return cmt(c,me); }).join(''):'<p class="muted small">'+T.cm.none+'</p>')+'</div>'+
      '<form class="wcompose form" novalidate><textarea name="body" dir="auto" maxlength="4000" placeholder="'+T.cm.ph+'" rows="3"></textarea>'+
      '<div class="wcrow"><input name="lu" type="url" dir="ltr" placeholder="'+T.cm.link+'"><button class="'+(quiet?'x-q2':'btn btn-primary')+'" type="submit">'+T.cm.send+'</button></div></form></section>'; }
  function cmt(c,me){ var st=c.author==='studio', mine=me&&c.author===me;
    return '<div class="wcmt'+(st?' st':mine?' me':'')+'"><div class="wcmt-h"><b>'+esc(st?'Eyeblink Studio':mine?T.cm.you:c.author_name)+'</b><small>'+esc(ago(c.created_at))+'</small>'+
      (mine?'<button type="button" class="linkbtn" data-delc="'+esc(c.id)+'">'+T.cm.del+'</button>':'')+'</div><p>'+paraTc(c.body)+'</p>'+((c.links||[]).length?'<div class="wlinkset">'+linksHTML(c.links)+'</div>':'')+'</div>'; }
  function bindThread(box,where,reload){
    var f=box.querySelector('.wcompose'); if(!f) return;
    f.onsubmit=function(e){ e.preventDefault(); var b=f.querySelector('button'), body=f.elements.body.value.trim(), u=f.elements.lu.value.trim();
      if(!body&&!/^https?:\/\//i.test(u)){ f.elements.body.focus(); return; } b.disabled=true;
      var data={action:'comment',scope:where.scope,body:body,links:/^https?:\/\//i.test(u)?[{url:u}]:[]}; data[where.scope]=where[where.scope];
      api('',data).then(function(r){ if(r.ok) reload(); else { b.disabled=false; toast(T.err); } }); };
    box.querySelectorAll('[data-delc]').forEach(function(x){ x.onclick=function(){ if(x.dataset.armed!=='1'){ x.dataset.armed='1'; x.textContent=T.dl.sure; return; }
      api('',{action:'deleteComment',id:x.dataset.delc}).then(function(r){ if(r.ok) reload(); else toast(T.err); }); }; });
  }

  /* ---- uploads: straight from the browser to R2 (presigned), progress from XMLHttpRequest ---- */
  var BR=AR?{h:'مكتبة الهوية',p:'هويتك البصرية في مكان واحد. يعتمدها الاستوديو تلقائياً في كل مهمة جديدة.',seg:{projects:'المشاريع',brand:'مكتبة الهوية',reports:'التقارير'},
      logos:'الشعارات',bg:'الشعار على خلفية',clear:'الشعار شفاف',vector:'ملفات فيكتور',bgH:'JPG · PNG',clearH:'PNG · SVG',vectorH:'SVG · AI · EPS · PDF',onL:'معاينة على خلفية فاتحة',onD:'معاينة على خلفية داكنة',zip:'تحميل المكتبة كاملة',opq:'هذه الصورة لها خلفية، فهي ليست شفافة:',opqN:'هذه الصور لها خلفية، فهي ليست شفافة:',move:'انقلها إلى «الشعار على خلفية»',keep:'أبقها هنا',gapBoth:'أضف شعارك الشفاف وألوانك إلى مكتبة الهوية ليصل العمل بهويتك كاملة.',gapClear:'أضف شعارك الشفاف إلى مكتبة الهوية ليصل العمل بهويتك كاملة.',gapColors:'أضف ألوان هويتك إلى المكتبة ليصل العمل بهويتك كاملة.',gapGo:'افتح مكتبة الهوية',gapX:'إخفاء',colors:'لوحة الألوان المعتمدة',fonts:'الخطوط المعتمدة',style:'الأسلوب والموسيقى',
      styleL:'الأسلوب البصري',styleP:'مثال: هادئ وفاخر، لقطات قريبة، ألوان دافئة',musicL:'الموسيقى',musicP:'مثال: بيانو هادئ، بلا كلمات',
      up:'رفع ملف',none:'لا يوجد شيء بعد.',del:'حذف',copy:'نسخ',copied:'نُسخ',add:'إضافة',name:'الاسم (اختياري)',hex:'الرمز',fname:'اسم الخط',fuse:'الاستخدام (عناوين، نص…)',
      ffiles:'ملفات الخطوط',saved:'حُفظت مكتبة الهوية.',use:'اعتمد مكتبة الهوية في هذه المهمة',useP:'أزل التحديد إن كانت لهذه المهمة ملفات هوية خاصة، وأضفها في الروابط.',
      drop:'اسحب الملفات وأفلتها هنا',dropOr:'أو',pick:'اختر من جهازك',dropCat:'التصنيف',stored:'محفوظ لدى الاستوديو',
      st:{wait:'في الانتظار',up:'يُرفع',done:'اكتمل',fail:'تعذّر الرفع',type:'نوع غير مدعوم',content:'محتوى الملف لا يطابق نوعه',size:'الحجم أكبر من 5 GB'},retry:'أعد المحاولة'}
    :{h:'Brand library',p:'Your visual identity in one place. The studio applies it to every new task automatically.',seg:{projects:'Projects',brand:'Brand library',reports:'Reports'},
      logos:'Logos',bg:'Logo on a background',clear:'Transparent logo',vector:'Vector files',bgH:'JPG · PNG',clearH:'PNG · SVG',vectorH:'SVG · AI · EPS · PDF',onL:'Preview on light',onD:'Preview on dark',zip:'Download the whole library',opq:'This picture has a background, so it is not transparent:',opqN:'These pictures have a background, so they are not transparent:',move:'Move to «Logo on a background»',keep:'Keep it here',gapBoth:'Add your transparent logo and your colours to the brand library, so the work arrives fully in your identity.',gapClear:'Add your transparent logo to the brand library, so the work arrives fully in your identity.',gapColors:'Add your brand colours to the library, so the work arrives fully in your identity.',gapGo:'Open the brand library',gapX:'Hide',colors:'Approved colours',fonts:'Approved fonts',style:'Style and music',
      styleL:'Visual style',styleP:'e.g. calm and premium, close-ups, warm tones',musicL:'Music',musicP:'e.g. quiet piano, no vocals',
      up:'Upload a file',none:'Nothing yet.',del:'Delete',copy:'Copy',copied:'Copied',add:'Add',name:'Name (optional)',hex:'Code',fname:'Font name',fuse:'Use (headings, body…)',
      ffiles:'Font files',saved:'Brand library saved.',use:'Use the brand library for this task',useP:'Untick it if this task has its own brand files, and add them under links.',
      drop:'Drag and drop files here',dropOr:'or',pick:'choose from your device',dropCat:'Category',stored:'Kept by the studio',
      st:{wait:'Waiting',up:'Uploading',done:'Done',fail:'Upload failed',type:'File type not supported',content:'The file’s content does not match its type',size:'Larger than 5 GB'},retry:'Try again'};
  // dropping files only where a mouse can drag them (a laptop or desktop)
  var CANDROP=window.matchMedia&&matchMedia('(hover:hover) and (pointer:fine)').matches;
  function isUp(u){ return /\/api\/up\//.test(u||''); }
  function rel(u){ return String(u||'').replace(/^https?:\/\/[^\/]+/,''); }
  // the uploader itself is shared with the studio panel: assets/js/r2up.js
  function upload(f,meta,onp){ return window.EBUp.upload(f,meta,onp); }
  var UPEXT=/\.(mp4|mov|m4v|webm|mxf|avi|mp3|wav|aac|m4a|aif|aiff|flac|jpg|jpeg|png|webp|gif|heic|tif|tiff|psd|ai|eps|svg|pdf|doc|docx|ppt|pptx|xls|xlsx|txt|rtf|zip|rar|7z|ttf|otf|woff|woff2|prproj|aep|drp|srt|vtt|csv|json)$/i;
  function upRow(list,file){ var li=document.createElement('li'); li.innerHTML='<span class="wu-n"><bdi>'+esc(file.name)+'</bdi></span><span class="wu-s">'+BR.st.wait+'</span><i class="wu-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="'+esc(file.name)+'"><b></b></i>'; list.appendChild(li);
    return { set:function(f){ var pc=Math.round(f*100); li.querySelector('b').style.width=pc+'%'; li.querySelector('.wu-bar').setAttribute('aria-valuenow',pc); li.querySelector('.wu-s').textContent=pc>=100?BR.st.done:BR.st.up+' '+pc+'%'; },
      fail:function(t){ li.classList.add('bad'); li.querySelector('.wu-s').textContent=t; }, done:function(){ li.classList.add('ok'); li.querySelector('.wu-s').textContent=BR.st.done; } }; }
  // send several files, one after another (each file's own parts already run three at a time); files we cannot take are named at once,
  // and if the list reloads afterwards, a short note keeps what failed in view
  function sendFiles(files,meta,list,after){ var q=[], bad=[], okN=0;
    [].forEach.call(files,function(f){ var why=!UPEXT.test(f.name)?BR.st.type:f.size>5*1024*1024*1024?BR.st.size:''; if(why){ upRow(list,f).fail(why); bad.push(f.name+' ('+why+')'); } else q.push(f); });
    var step=function(){ var f=q.shift(); if(!f){ if(okN){ after(); if(bad.length) setTimeout(function(){ toast(BR.st.fail+': '+bad.join('، ')); },700); } return; } var row=upRow(list,f);
      upload(f,typeof meta==='function'?meta(f):meta,row.set).then(function(){ okN++; row.done(); step(); },function(e){ var c=e&&e.error==='content'; row.fail(c?BR.st.content:BR.st.fail); bad.push(f.name+(c?' ('+BR.st.content+')':'')); step(); }); };
    step(); }
  /* ---- the brand library (1 Dec), the calm page's way: «at a glance» in the one glass panel (the logo on light or dark, the colours,
     the fonts, the style and music), and its parts as folds with rows. One «add a logo» sorts each file by itself: a vector by its
     extension, a picture with transparency to «transparent», one with a background to «on a background» (the check r2up.js already
     has). D1 keeps the library, R2 its files ---- */
  var BX=AR?{kind:{logo_bg:'على خلفية',logo_clear:'شفاف',vector:'فيكتور',font:'ملف خط'},colorsF:'الألوان',fontsF:'الخطوط',addLogo:'أضف شعاراً',addFont:'أضف خطاً',upFont:'ارفع ملف خط',
      noLogo:'لا يوجد شعار بعد',miss:{both:'ينقصها الشعار الشفاف وألوان الهوية',clear:'ينقصها الشعار الشفاف',colors:'ينقصها ألوان الهوية'},sure:'متأكد؟',saveNote:'يُحفظ وحده حين تنتهي من الكتابة',zip:'تحميل المكتبة كاملة'}
    :{kind:{logo_bg:'On a background',logo_clear:'Transparent',vector:'Vector',font:'Font file'},colorsF:'Colours',fontsF:'Fonts',addLogo:'Add a logo',addFont:'Add a font',upFont:'Upload a font file',
      noLogo:'No logo yet',miss:{both:'Missing: the transparent logo and your colours',clear:'Missing: the transparent logo',colors:'Missing: your colours'},sure:'Sure?',saveNote:'Saved on its own when you finish writing',zip:'Download the whole library'};
  var DOWNI='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/></svg>';
  // a fold that remembers itself across a redraw (data-fk), drawn exactly like fold()
  function bfold(k,name,n,inner,open){ return '<button type="button" class="x-fold" aria-expanded="'+(open?'true':'false')+'" data-fold data-fk="'+k+'">'+name+(n!=null?'<b class="xb-n">'+n+'</b>':'')+foldPill()+'</button><div class="x-fb"'+(open?'':' hidden')+'>'+inner+'</div>'; }
  // which parts of the library are open (kept across a reload after an upload or a delete)
  function brandFolds(){ var o=null; host.querySelectorAll('.x-fold[data-fk]').forEach(function(b){ (o=o||{})[b.dataset.fk]=b.getAttribute('aria-expanded')==='true'; }); return o; }
  function brandView(){ var kept=brandFolds(); loading();
    api('?view=brand').then(function(j){ if(!j.ok) return fail(j); var B=j.brand, dark=false;
      var save=function(){ return api('',{action:'brand',colors:B.colors,fonts:B.fonts,style:B.style,music:B.music}).then(function(r){ if(r.ok){ B=r.brand; if(DASH) DASH.brand_n=1; toast(BR.saved); } else toast(T.err); }); };
      var isImg=function(a){ return /^image\/(png|jpeg|webp|gif|svg\+xml)$/.test(a.type||''); }, ext=function(a){ return (String(a.title).split('.').pop()||'').toUpperCase().slice(0,4); };
      var of=function(k){ return B.assets.filter(function(a){ return a.kind===k; }); };
      var del=function(a){ return '<button type="button" class="xf-del" data-del="'+esc(a.id)+'" aria-label="'+esc(BR.del+' '+a.title)+'">×</button>'; };
      var down=function(a){ return '<a class="xf-go" href="'+esc(rel(a.url))+'?dl=1" aria-label="'+esc(FL.down)+'">'+iconPill('down')+'</a>'; };
      var asset=function(a){ var img=isImg(a);
        return '<div class="x-row xf-row">'+(img?'<span class="xb-th'+(a.kind==='logo_bg'?'':' chk')+'"><img src="'+esc(rel(a.url))+'" alt="" loading="lazy" data-dimfor="'+esc(a.id)+'" data-x="'+esc(ext(a)||'FILE')+'"></span>':'<span class="xf-ic" dir="ltr">'+esc(ext(a)||'FILE')+'</span>')+
          '<span><span class="t"><span><bdi>'+esc(a.title)+'</bdi></span></span><span class="p">'+esc(BX.kind[a.kind]||'')+' · <span dir="ltr">'+esc(ext(a))+'</span>'+(img?'<span data-dim="'+esc(a.id)+'" hidden></span>':'')+(a.size?' · <bdi dir="ltr">'+fsize(a.size)+'</bdi>':'')+'</span></span>'+down(a)+del(a)+'</div>'; };
      var draw=function(){
        // what was open stays open; the first time, the part that is missing opens
        var was=brandFolds()||kept;
        var logos=of('logo_clear').concat(of('logo_bg'),of('vector')), fontsF=of('font'), noClear=!of('logo_clear').length, noCol=!B.colors.length;
        var o=function(k,d){ return was?!!was[k]:d; };
        var main=of('logo_clear').filter(isImg)[0]||of('logo_bg').filter(isImg)[0]||of('vector').filter(isImg)[0];
        var miss=noClear&&noCol?BX.miss.both:noClear?BX.miss.clear:noCol?BX.miss.colors:'';
        var card='<section class="wcard glass xb-card"><div class="xb-logo'+(dark?' dk':'')+'">'+(main?'<img src="'+esc(rel(main.url))+'" alt="'+esc(main.title)+'" data-x="'+esc(main.title)+'">':'<span class="xb-nol">'+BX.noLogo+'</span>')+
            (main?'<span class="xb-tog" role="group" aria-label="'+esc(BR.onL+' / '+BR.onD)+'"><button type="button" data-bgt="l" aria-pressed="'+!dark+'" aria-label="'+esc(BR.onL)+'"></button><button type="button" data-bgt="d" aria-pressed="'+dark+'" aria-label="'+esc(BR.onD)+'"></button></span>':'')+'</div>'+
          '<div class="xb-id"><span class="xb-k">AT A GLANCE</span>'+
            (B.colors.length?'<div class="xb-sw">'+B.colors.map(function(c){ return '<div><i style="background:'+esc(c.hex)+'"></i><b dir="ltr">'+esc(c.hex)+'</b>'+(c.name?'<small><bdi>'+esc(c.name)+'</bdi></small>':'')+'</div>'; }).join('')+'</div>':'')+
            (B.fonts.length?'<div class="xb-fts">'+B.fonts.map(function(f){ return '<div><b><bdi>'+esc(f.name)+'</bdi></b>'+(f.use?'<small><bdi>'+esc(f.use)+'</bdi></small>':'')+'</div>'; }).join('')+'</div>':'')+
            (B.style||B.music?'<p class="xb-tone">'+[B.style,B.music].filter(Boolean).map(function(x){ return '<bdi>'+esc(x)+'</bdi>'; }).join(' · ')+'</p>':'')+
            (miss?'<p class="xb-miss"><i aria-hidden="true"></i>'+miss+'<button type="button" data-fopen="'+(noClear?'logos':'colors')+'">'+openPill(miss)+'</button></p>':'')+'</div></section>';
        var L=logos.map(asset).join('')+'<button type="button" class="xb-add" data-up="logo"><i aria-hidden="true">+</i>'+BX.addLogo+'</button><input type="file" hidden multiple data-for="logo" accept=".png,.jpg,.jpeg,.webp,.svg,.ai,.eps,.pdf,.zip"><ul class="wupl xf-ups"></ul>';
        var C=B.colors.map(function(c,i){ return '<div class="x-row xf-row"><span class="xb-cw" style="background:'+esc(c.hex)+'"></span><span><span class="t"><span class="xb-hx" dir="ltr">'+esc(c.hex)+'</span></span>'+(c.name?'<span class="p"><bdi>'+esc(c.name)+'</bdi></span>':'')+'</span>'+
            '<button type="button" class="xb-cp" data-copy="'+esc(c.hex)+'" aria-label="'+esc(BR.copy+' '+c.hex)+'">'+iconPill('copy')+'</button><button type="button" class="xf-del" data-rmc="'+i+'" aria-label="'+esc(BR.del+' '+c.hex)+'">×</button></div>'; }).join('')+
          '<form class="xb-addc"><label class="xb-cw xb-pick" style="background:#3FE0E8"><input type="color" value="#3FE0E8" aria-label="'+esc(BR.hex)+'"></label><input name="hex" class="hx" dir="ltr" maxlength="7" value="#3FE0E8" aria-label="'+esc(BR.hex)+'">'+
            '<input name="name" class="nm" maxlength="40" dir="auto" placeholder="'+esc(BR.name)+'"><button class="btn btn-glass glass x-sm" type="submit">'+BR.add+'</button></form>';
        var F=B.fonts.map(function(f,i){ return '<div class="x-row xf-row"><span class="xf-ic"><span class="xb-aa">Aa</span></span><span><span class="t"><span><bdi>'+esc(f.name)+'</bdi></span></span>'+(f.use?'<span class="p"><bdi>'+esc(f.use)+'</bdi></span>':'')+'</span><span class="xf-sp"></span><button type="button" class="xf-del" data-rmf="'+i+'" aria-label="'+esc(BR.del+' '+f.name)+'">×</button></div>'; }).join('')+
          fontsF.map(asset).join('')+
          '<form class="xb-addc xb-addf"><input name="fn" class="nm" maxlength="60" dir="auto" placeholder="'+esc(BR.fname)+'" required><input name="fu" class="nm" maxlength="60" dir="auto" placeholder="'+esc(BR.fuse)+'"><button class="btn btn-glass glass x-sm" type="submit">'+BR.add+'</button></form>'+
          '<button type="button" class="xb-add" data-up="font"><i aria-hidden="true">+</i>'+BX.upFont+'</button><input type="file" hidden multiple data-for="font" accept=".ttf,.otf,.woff,.woff2,.zip"><ul class="wupl xf-ups"></ul>';
        var S='<label class="xb-fld"><span>'+BR.styleL+'</span><textarea name="style" maxlength="1500" rows="1" dir="auto" placeholder="'+esc(BR.styleP)+'">'+esc(B.style)+'</textarea></label>'+
          '<label class="xb-fld"><span>'+BR.musicL+'</span><textarea name="music" maxlength="1500" rows="1" dir="auto" placeholder="'+esc(BR.musicP)+'">'+esc(B.music)+'</textarea></label><p class="xb-note">'+BX.saveNote+'</p>';
        host.innerHTML='<div class="x x-col">'+xProjHead('brand',null,B.assets.length?'<a class="x-icb" href="/api/work?view=brandZip" aria-label="'+esc(BX.zip)+'" title="'+esc(BX.zip)+'">'+DOWNI+'</a>':'')+'<p class="x-sub x-lead">'+BR.p+'</p>'+
          card+bfold('logos',BR.logos,logos.length,L,o('logos',!logos.length))+bfold('colors',BX.colorsF,B.colors.length,C,o('colors',!noClear&&noCol))+bfold('fonts',BX.fontsF,B.fonts.length+fontsF.length,F,o('fonts',false))+bfold('style',BR.style,null,S,o('style',false))+'</div>';
        host.querySelectorAll('[data-copy]').forEach(function(b){ b.onclick=function(){ var v=b.dataset.copy, ok=function(){ toast(BR.copied+' \u2066'+v+'\u2069'); };
          if(navigator.clipboard) navigator.clipboard.writeText(v).then(ok,function(){ toast(v); }); else toast(v); }; });
        host.querySelectorAll('[data-rmc]').forEach(function(b){ b.onclick=function(){ B.colors.splice(+b.dataset.rmc,1); save().then(draw); }; });
        host.querySelectorAll('[data-rmf]').forEach(function(b){ b.onclick=function(){ B.fonts.splice(+b.dataset.rmf,1); save().then(draw); }; });
        var cf=host.querySelector('.xb-addc:not(.xb-addf)'), pick=cf.querySelector('[type=color]'), sw=cf.querySelector('.xb-pick');
        pick.oninput=function(){ cf.elements.hex.value=pick.value.toUpperCase(); sw.style.background=pick.value; };
        cf.elements.hex.oninput=function(){ if(/^#[0-9a-f]{6}$/i.test(this.value)){ pick.value=this.value; sw.style.background=this.value; } };
        cf.onsubmit=function(e){ e.preventDefault(); var hx=cf.elements.hex.value.trim().toUpperCase(); if(!/^#[0-9A-F]{6}$/.test(hx)){ cf.elements.hex.focus(); return; } B.colors.push({hex:hx,name:cf.elements.name.value.trim()}); save().then(draw); };
        var ff=host.querySelector('.xb-addf'); ff.onsubmit=function(e){ e.preventDefault(); var n=ff.elements.fn.value.trim(); if(!n) return; B.fonts.push({name:n,use:ff.elements.fu.value.trim()}); save().then(draw); };
        host.querySelectorAll('.xb-fld textarea').forEach(function(t){ var fit=function(){ t.style.height='auto'; t.style.height=t.scrollHeight+'px'; }; fit(); t.oninput=fit; t.onchange=function(){ B[t.name]=t.value.trim(); save(); }; });
        // «add a logo» sorts each file by itself; fonts go to the font files
        host.querySelectorAll('[data-up]').forEach(function(b){ var inp=b.nextElementSibling, list=inp.nextElementSibling; b.onclick=function(){ inp.click(); };
          inp.onchange=function(){ var fs=[].slice.call(inp.files); inp.value=''; if(!fs.length) return; var after=function(){ setTimeout(brandView,500); };
            if(b.dataset.up==='font') return sendFiles(fs,{scope:'brand',kind:'font'},list,after);
            var vec=function(f){ return /\.(ai|eps|pdf|zip)$/i.test(f.name); }, svg=function(f){ return /\.svg$/i.test(f.name); };
            Promise.all(fs.map(function(f){ return vec(f)||svg(f)||!window.EBAlpha?Promise.resolve(null):EBAlpha(f); })).then(function(r){
              var kinds=fs.map(function(f,i){ return vec(f)?'vector':svg(f)?'logo_clear':r[i]===false||/\.jpe?g$/i.test(f.name)?'logo_bg':'logo_clear'; });
              sendFiles(fs,function(f){ return {scope:'brand',kind:kinds[fs.indexOf(f)]}; },list,after); }); }; });
        // the logo on light or dark; each picture says its size once it loads
        host.querySelectorAll('[data-bgt]').forEach(function(t){ t.onclick=function(){ dark=t.dataset.bgt==='d'; var l=host.querySelector('.xb-logo'); l.classList.toggle('dk',dark); host.querySelectorAll('[data-bgt]').forEach(function(x){ x.setAttribute('aria-pressed',String(x===t)); }); }; });
        host.querySelectorAll('img[data-dimfor]').forEach(function(im){ var put=function(){ var m=host.querySelector('[data-dim="'+im.dataset.dimfor+'"]'); if(m&&im.naturalWidth){ m.innerHTML=' · <bdi dir="ltr">'+im.naturalWidth+'×'+im.naturalHeight+'</bdi>'; m.hidden=false; } }; if(im.complete) put(); else im.onload=put; });
        host.querySelectorAll('[data-del]').forEach(function(b){ b.onclick=function(){ if(b.dataset.armed!=='1'){ b.dataset.armed='1'; b.textContent=BX.sure; b.classList.add('arm'); return; }
          api('',{action:'brandDel',id:b.dataset.del}).then(function(r){ if(r.ok) brandView(); else toast(T.err); }); }; });
        host.querySelectorAll('[data-fopen]').forEach(function(b){ b.onclick=function(){ var f=host.querySelector('.x-fold[data-fk="'+b.dataset.fopen+'"]'); if(f&&f.getAttribute('aria-expanded')!=='true') f.click(); if(f) f.scrollIntoView({block:'start',behavior:'smooth'}); }; });
        rise(); };
      draw(); }); }
  /* ---- a project's files (1 Dec), the calm page's way: a row for each file with one pill (download what we keep, open a link, open a
     delivered version on its task), the kinds as quiet words, and one metal button that opens the one glass panel for adding: drop
     or choose files, or paste a link, with the kind as chips. A file going up is a row at once, its own hairline filling ---- */
  var FL=AR?{add:'أضف ملفات',drop:'اسحب الملفات إلى هنا أو',pick:'اختر من جهازك',pickM:'اختر ملفات من جهازك',hint:'حتى 5 GB للملف · فيديو، صور، صوت، PDF، أو ملف مضغوط',
      cat:'التصنيف',or:'أو رابط',name:'اسمه (اختياري)',addL:'أضف الرابط',none:'لا توجد ملفات بعد. أضف موادك ومراجعك هنا، وتظهر معها كل نسخة نسلّمها.',
      down:'نزّل الملف',out:'افتح الرابط',ver:'افتح النسخة',del:'احذف',sure:'متأكد؟',drag:'أفلت الملفات هنا',ch:{raw:'مواد خام',brand:'الهوية',reference:'مرجع',document:'مستند'}}
    :{add:'Add files',drop:'Drag files here or',pick:'choose from your device',pickM:'Choose files from your device',hint:'Up to 5 GB a file · video, images, audio, PDF or an archive',
      cat:'Category',or:'Or a link',name:'Its name (optional)',addL:'Add the link',none:'No files yet. Add your materials and references here, and every version we deliver shows with them.',
      down:'Download the file',out:'Open the link',ver:'Open the version',del:'Delete',sure:'Sure?',drag:'Drop the files here',ch:{raw:'Raw footage',brand:'Brand',reference:'Reference',document:'Document'}};
  var LINKI='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
      PLAYI='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10-6.5z"/></svg>',
      UPI='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M7.5 8.5 12 4l4.5 4.5"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>';
  var FCATS=['all','brand','raw','reference','document','delivered','other'], FADD=['raw','brand','reference','document'];
  function hostOf(u){ var m=/^https?:\/\/([^\/?#]+)/i.exec(u||''), h=m?m[1].replace(/^www\./,''):'';
    return /drive\.google|docs\.google/.test(h)?'Google Drive':/dropbox/.test(h)?'Dropbox':/wetransfer|we\.tl/.test(h)?'WeTransfer':/youtu/.test(h)?'YouTube':/vimeo/.test(h)?'Vimeo':/figma/.test(h)?'Figma':/canva/.test(h)?'Canva':/frame\.io/.test(h)?'Frame.io':h; }
  // a file's mark at the row's start: its picture (an image we keep), a link, a version to play, or its extension
  function fileMark(f){ var ext=(String(f.title).split('.').pop()||'').toUpperCase().slice(0,4);
    if(f.cat==='delivered') return '<span class="xf-ic st">'+PLAYI+'</span>';
    if(!f.ours) return '<span class="xf-ic">'+LINKI+'</span>';
    if(/^(JPG|JPEG|PNG|WEBP|GIF)$/.test(ext)) return '<span class="xf-ic img"><img src="'+esc(rel(f.url))+'" alt="" loading="lazy" data-x="'+esc(ext)+'"></span>';
    return '<span class="xf-ic" dir="ltr">'+esc(/^[A-Z0-9]{2,4}$/.test(ext)?ext:'FILE')+'</span>'; }
  function filesView(body,j){ var cat='all', add='raw', p=j.project, open=false;
    var items=(j.files||[]).map(function(f){ return {id:f.id,cat:f.category,title:f.title,url:f.url,note:f.note,at:f.created_at,size:f.size,who:f.added_by==='studio'?T.fl.studio:f.added_by===j.me?T.cm.you:f.added_name,ours:isUp(f.url),mine:f.added_by===j.me}; })
      .concat((j.delivered||[]).map(function(d){ return {id:d.id,cat:'delivered',title:(d.title||d.task_title)+' — '+(d.is_final?T.dl.fin:d.label),url:d.url,at:d.created_at,ref:d.ref,who:T.fl.studio}; }))
      .sort(function(a,b){ return String(b.at||'').localeCompare(String(a.at||'')); });
    var cnt=function(c){ return c==='all'?items.length:items.filter(function(x){return x.cat===c}).length; };
    var row=function(f){ var meta=[T.fl.cats[f.cat]||f.cat].concat(f.ours||f.cat==='delivered'?[]:[hostOf(f.url)],[f.who||'',d6(f.at||'')],f.size?['<bdi dir="ltr">'+fsize(f.size)+'</bdi>']:[],f.ref?['<bdi dir="ltr">'+esc(f.ref)+'</bdi>']:[],f.note?[f.note]:[]).filter(Boolean).map(function(x){ return x.indexOf('<bdi')===0?x:esc(x); });
      var go=f.cat==='delivered'?'<a class="xf-go" href="#w/t/'+esc(f.ref)+'" aria-label="'+esc(FL.ver)+'">'+openPill()+'</a>'
        :'<a class="xf-go" href="'+esc(f.ours?rel(f.url)+'?dl=1':f.url)+'"'+(f.ours?'':' target="_blank" rel="noopener noreferrer"')+' aria-label="'+esc(f.ours?FL.down:FL.out)+'">'+iconPill(f.ours?'down':'out')+'</a>';
      return '<div class="x-row xf-row">'+fileMark(f)+'<span><span class="t"><span><bdi>'+esc(f.title)+'</bdi></span></span><span class="p">'+meta.join(' · ')+'</span></span>'+go+
        (f.mine?'<button type="button" class="xf-del" data-delf="'+esc(f.id)+'" aria-label="'+esc(FL.del+' '+f.title)+'">×</button>':'<span class="xf-sp"></span>')+'</div>'; };
    body.innerHTML='<div class="xf">'+
      '<div class="xf-tools">'+(items.length?'<nav class="xf-filt" aria-label="'+esc(FL.cat)+'"></nav><button type="button" class="eb-metal xf-add" data-addf aria-expanded="false"><span class="lbl">+ '+FL.add+'</span></button>':'<p class="x-sub">'+FL.none+'</p>')+'</div>'+
      '<section class="wcard glass xf-addp"'+(items.length?' hidden':'')+'><div class="xf-drop" tabindex="0" role="button" aria-label="'+esc(CANDROP?FL.drag:FL.pickM)+'">'+UPI+
        '<b>'+(CANDROP?FL.drop+' <u>'+FL.pick+'</u>':'<u>'+FL.pickM+'</u>')+'</b><small>'+FL.hint+'</small><input type="file" multiple hidden></div>'+
        '<div class="xf-cats" role="radiogroup" aria-label="'+esc(FL.cat)+'"><span>'+FL.cat+'</span>'+FADD.map(function(c){ return '<button type="button" role="radio" class="xf-chip" data-ac="'+c+'" aria-checked="'+(c===add)+'">'+FL.ch[c]+'</button>'; }).join('')+'</div>'+
        '<form class="xf-link" novalidate><span>'+FL.or+'</span><input name="url" type="url" inputmode="url" dir="ltr" placeholder="https://drive.google.com/…" aria-label="'+esc(T.fl.url)+'"><input name="title" maxlength="140" dir="auto" placeholder="'+esc(FL.name)+'" aria-label="'+esc(T.fl.title)+'">'+
          '<button class="btn btn-glass glass x-sm" type="submit">'+FL.addL+'</button><p class="msg" role="alert"></p></form></section>'+
      '<ul class="wupl xf-ups"></ul><div class="xf-list"></div></div>';
    var box=body.querySelector('.xf'), list=box.querySelector('.xf-list'), panel=box.querySelector('.xf-addp'), addb=box.querySelector('[data-addf]'), filt=box.querySelector('.xf-filt');
    var draw=function(){ if(filt) filt.innerHTML=FCATS.map(function(c){ var n=cnt(c); return (c==='all'||n)?'<button type="button" data-c="'+c+'"'+(c===cat?' class="on" aria-current="true"':'')+'>'+T.fl.cats[c]+'<b>'+n+'</b></button>':''; }).join('');
      list.innerHTML=items.filter(function(x){ return cat==='all'||x.cat===cat; }).map(row).join(''); };
    var show=function(on){ open=on; panel.hidden=!on; if(addb) addb.setAttribute('aria-expanded',String(on)); };
    if(filt) filt.onclick=function(e){ var b=e.target.closest('button'); if(!b) return; cat=b.dataset.c; draw(); };
    if(addb) addb.onclick=function(){ show(!open); if(open) panel.querySelector('.xf-drop').focus({preventScroll:true}); };
    // deleting your own file: × then «Sure?»
    list.onclick=function(e){ var x=e.target.closest('[data-delf]'); if(!x) return; if(x.dataset.armed!=='1'){ x.dataset.armed='1'; x.textContent=FL.sure; x.classList.add('arm'); return; }
      api('',{action:'deleteFile',id:x.dataset.delf}).then(function(r){ if(r.ok) project(p.id,'files',true); else toast(T.err); }); };
    panel.querySelector('.xf-cats').onclick=function(e){ var b=e.target.closest('[data-ac]'); if(!b) return; add=b.dataset.ac; [].forEach.call(this.querySelectorAll('[data-ac]'),function(x){ x.setAttribute('aria-checked',String(x===b)); }); };
    // files: chosen, or dropped anywhere on the files (a mouse can drag); each goes up as a row with its own line
    var ups=box.querySelector('.xf-ups'), drop=panel.querySelector('.xf-drop'), inp=drop.querySelector('input');
    var go=function(fs){ if(fs&&fs.length) sendFiles(fs,function(){ return {scope:'project',project:p.id,category:add}; },ups,function(){ setTimeout(function(){ project(p.id,'files',true); },600); }); };
    drop.onclick=function(){ inp.click(); }; drop.onkeydown=function(e){ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); inp.click(); } };
    inp.onchange=function(){ go(inp.files); inp.value=''; };
    if(CANDROP){ var n=0, isF=function(e){ return e.dataTransfer&&[].indexOf.call(e.dataTransfer.types||[],'Files')>-1; };
      box.addEventListener('dragenter',function(e){ if(!isF(e)) return; e.preventDefault(); n++; show(true); drop.classList.add('over'); });
      box.addEventListener('dragover',function(e){ if(isF(e)) e.preventDefault(); });
      box.addEventListener('dragleave',function(){ if(--n<=0){ n=0; drop.classList.remove('over'); } });
      box.addEventListener('drop',function(e){ if(!isF(e)) return; e.preventDefault(); n=0; drop.classList.remove('over'); go(e.dataTransfer.files); }); }
    // a link: its address, its name if the client gives one (the server names it after the address otherwise), the kind from the chips
    var form=panel.querySelector('.xf-link');
    form.onsubmit=function(e){ e.preventDefault(); var E=form.elements, msg=form.querySelector('.msg'), u=E.url.value.trim(); msg.textContent='';
      if(!/^https?:\/\/\S+$/i.test(u)){ msg.textContent=T.fl.badUrl; E.url.focus(); return; }
      var b=form.querySelector('button[type=submit]'); b.disabled=true;
      api('',{action:'file',project:p.id,category:add,title:E.title.value.trim(),url:u}).then(function(r){ if(r.ok){ toast(T.saved); project(p.id,'files',true); } else { b.disabled=false; msg.textContent=r.error==='url'?T.fl.badUrl:T.err; } }); };
    draw(); if(addb&&window.EBCentre) EBCentre(addb);
  }

  /* ---- task ---- */
  var PATH=['new','review','accepted','progress','feedback','final','completed'];
  /* the steps of a task on a phone: one capsule with the step (or the exception) now, the seven steps in a bottom sheet.
     A shape goes with every state, so it never rests on colour alone: ● now, ✓ done, ○ next, ◆ an exception */
  var SHAPE={now:'<i class="sh-now" aria-hidden="true"></i>',done:'<i class="sh-done" aria-hidden="true"></i>',next:'<i class="sh-next" aria-hidden="true"></i>',ex:'<i class="sh-ex" aria-hidden="true"></i>'};
  var EXC={info:1,revision:1,rejected:1,cancelled:1};
  function stageCap(t,at,off){ var ex=!!EXC[t.status], n=Math.max(0,at)+1, done=t.status==='completed';
    return '<button type="button" class="wstage'+(ex&&off?' ex':'')+'" data-stage aria-haspopup="dialog">'+(ex&&off?SHAPE.ex:done?SHAPE.done:SHAPE.now)+
      '<span>'+esc(T.st[t.status]||t.status)+'</span>'+(off?'':'<small dir="ltr">'+n+' / '+PATH.length+'</small>')+'<em aria-hidden="true">⌄</em></button>'; }
  function stageSheet(t,at,off){ var ex=!!EXC[t.status], done=t.status==='completed';
    sheet(AR?'مراحل المهمة':'Task steps',(ex?'<p class="wsheet-ex">'+SHAPE.ex+'<b>'+esc(T.st[t.status])+'</b></p>':'')+
      '<ol class="wsteps">'+PATH.map(function(s,i){ var k=off?'next':(i<at||done)?'done':i===at?'now':'next';
        return '<li class="'+k+'"'+(k==='now'?' aria-current="step"':'')+'>'+SHAPE[k]+'<span>'+esc(T.st[s])+'</span></li>'; }).join('')+'</ol>'); }
  // the task page (30 Nov), the calm page's way: where the task stands (its timeline, its facts), then the one glass panel for
  // what waits on the client (the studio's question, the version to review, an extra cost to decide), the versions as rows that
  // open in place, the request itself folded, the comments, and the history folded
  function task(ref){
    loading(); TC=null;
    api('?task='+encodeURIComponent(ref)).then(function(j){ if(!j.ok) return fail(j); var t=j.task, cr=t.change_request, list=j.deliverables||[], last=list[0], x=t.extras;
      var at=PATH.indexOf(t.status==='info'?'review':t.status==='revision'?'feedback':t.status), off=SHUT.indexOf(t.status)>=0;
      var canChange=['accepted','progress','feedback','revision'].indexOf(t.status)>=0&&t.confirmed_date&&!(cr&&cr.status==='pending');
      // the latest version waits for the client's word: it opens inside the panel, behind its metal button
      var rv=!!(last&&last.status==='sent'&&(t.status==='feedback'||t.status==='final'));
      var say=WAITS.indexOf(t.status)>=0?(HX.say[t.status]||HX.say.feedback)(t.status==='feedback'&&last?'<bdi dir="ltr">'+esc(vname(last))+'</bdi>':''):esc(XT.say[t.status]||'');
      var when=t.confirmed_date?[XT.conf,d6(t.confirmed_date)]:t.requested_date?[XT.req,mo8(t.requested_at,t.requested_date)]:[XT.when,'—'];
      var tags=[].concat(t.recurring?[T.x.recBadge]:[],t.over_quota?[T.x.over]:[],t.priority&&t.priority!=='normal'?[L(((C().workspace||{}).priorities||{})[t.priority])||T.p[t.priority]||t.priority]:[]);
      var h='<a class="x-crumb" href="#w/tasks">← '+XT.back+'</a><h2 class="x-title"><bdi>'+esc(t.title)+'</bdi></h2>'+
        '<p class="x-sub"><a href="#w/p/'+esc(t.project_id)+'"><bdi>'+esc(t.project_name||T.back)+'</bdi></a>'+tags.map(function(g){ return ' · '+esc(g); }).join('')+(say?' · <span class="x-say2'+(WAITS.indexOf(t.status)>=0?' w':'')+'">'+say+'</span>':'')+'</p>'+
        (off?'':'<ol class="track wtrack" style="--p:'+(Math.max(0,at)/(PATH.length-1))+'">'+PATH.map(function(s,i){ return '<li class="'+(i<at||t.status==='completed'?'done':i===at?'now':'')+'"><i></i><b>'+esc(T.st[s])+'</b></li>'; }).join('')+'</ol>')+
        stageCap(t,at,off)+
        '<div class="x-facts"><div><span>'+when[0]+'</span><b>'+esc(when[1])+(canChange?'<button type="button" class="x-fl" data-chg aria-expanded="false">'+XT.chg+'</button>':'')+'</b></div>'+
          '<div><span>'+XT.type+'</span><b>'+esc(T.types[t.type]||t.type||'—')+'</b></div><div><span>'+XT.upd+'</span><b>'+esc(t.updated_at?d6(t.updated_at):'—')+'</b></div>'+
          '<div><span>'+XT.ref+'</span><b><bdi class="x-num" dir="ltr">'+esc(t.ref)+'</bdi></b></div></div>'+
        (cr&&cr.status==='pending'?'<p class="x-note">'+T.changePend+esc(mo8(cr.date_at,cr.date))+T.changeWait+'</p>':'')+
        '<form class="form wchange x-form" hidden><b>'+T.changeH+'</b><label>'+T.newDate+'<input name="date" type="date" data-time min="'+new Date().toISOString().slice(0,10)+'" required></label><label>'+T.why+'<textarea name="reason" dir="auto" maxlength="1500" rows="2"></textarea></label><button class="btn btn-primary" type="submit">'+T.changeSend+'</button></form>'+
        (t.status==='rejected'&&t.studio_note?'<div class="x-note bad"><b>'+T.rejH+'</b><p>'+para(t.studio_note)+'</p></div>':'')+
        (t.status!=='info'&&t.status!=='rejected'&&t.studio_note?'<div class="x-note"><b>'+T.noteH+'</b><p>'+para(t.studio_note)+'</p></div>':'')+
        (x&&x.items&&x.items.length&&x.state!=='pending'?'<p class="x-note">'+(x.state==='accepted'?AGT.acc:AGT.dec)+'</p>':'');
      // the panel: what waits on the client, each part with its one action
      var P=[];
      if(x&&x.items&&x.items.length&&x.state==='pending'){ var d1=x.items.length===1&&x.items[0].max?AGT.noDur(x.items[0].max):AGT.no;
        P.push('<div class="x-pb"><b class="x-pt">'+AGT.xH+'</b><p>'+AGT.xP+'</p><ul class="wx-items">'+x.items.map(function(i){ return '<li><span>'+esc(i.name)+(i.detail?' <small class="muted" dir="ltr">'+esc(i.detail)+'</small>':'')+'</span><b dir="ltr">'+esc(i.amount+(x.cur||''))+'</b></li>'; }).join('')+'</ul>'+
          '<div class="x-pa"><button type="button" class="eb-metal x-cta" data-xd="accept" data-ref="'+esc(t.ref)+'">'+AGT.ok+'</button><button type="button" class="x-q2" data-xd="decline" data-ref="'+esc(t.ref)+'">'+esc(d1)+'</button></div></div>'); }
      if(t.status==='info') P.push('<div class="x-pb"><b class="x-pt">'+T.infoH+'</b>'+(t.studio_note?'<div class="x-pq">'+para(t.studio_note)+'</div>':'')+
        '<form class="form wreply x-form"><label>'+T.reply+'<textarea name="text" dir="auto" maxlength="4000" rows="3"></textarea></label><div class="lrow2"><input name="ll" placeholder="'+T.f.linkLabel+'" dir="auto"><input name="lu" type="url" dir="ltr" placeholder="'+T.f.linkUrl+'"></div><button class="btn btn-primary" type="submit">'+HM.act.info+'</button></form></div>');
      if(rv) P.push('<div class="x-pb x-rv"><div class="x-rvi"><button type="button" class="eb-metal x-cta" data-review>'+esc(HM.act[t.status])+'</button><p>'+XT.hint[t.status]+'</p></div><div class="x-rvb" hidden><p class="x-rvh"><span class="x-vt on" dir="ltr">'+esc(vname(last))+'</span><span><bdi>'+esc(last.title||t.title)+'</bdi> · '+esc(d6(last.created_at))+'</span></p>'+dlCard(last,t,true)+'</div></div>');
      if(P.length) h+='<section class="wcard glass x-act">'+P.join('')+'</section>';
      // the versions: one row each, the newest first; a row opens its version under it (the one in the panel opens the panel)
      var vv=list.filter(function(d){ return isVault(d.url); });
      if(list.length||['accepted','progress','revision'].indexOf(t.status)>=0){
        h+='<h3 class="x-sec">'+XT.vers+(list.length?'<b>'+list.length+'</b>':'')+(vv.length>1?'<button type="button" class="x-sl wcmp-b" data-cmp>'+CMP.btn+'</button>':'')+'</h3><div class="wcmp-host"></div>'+(list.length?'':'<p class="x-empty">'+T.dl.none+'</p>')+
          list.map(function(d,i){ var cur=!i, inP=cur&&rv, st=esc(T.dl.st[d.status]||d.status), lab=cur?'<b>'+(d.is_final?XT.fin:XT.cur)+'</b> · '+st:d.is_final?XT.fin+' · '+st:st;   // an older version says only its state («نسخة أقدم», «طُلبت تعديلات»…)
            return '<div class="x-v"'+(i>1?' hidden':'')+'><button type="button" class="x-ver'+(cur?' cur':'')+'"'+(inP?' data-review':' aria-expanded="false"')+'><span class="x-vt" dir="ltr">'+esc(vname(d))+'</span><span class="x-th" aria-hidden="true"></span>'+
              '<span class="x-vx">'+lab+'</span><span class="x-vd">'+esc(d6(d.created_at))+'</span>'+(inP?openPill():foldPill())+'</button>'+(inP?'':'<div class="x-vc" hidden>'+dlCard(d,t,cur)+'</div>')+'</div>'; }).join('')+
          (list.length>2?'<button type="button" class="x-more" data-older>'+XT.more(list.length-2)+foldPill()+'</button>':'');
      }
      // the request itself: open while nothing has been delivered yet, folded after
      var brief=(t.description?'<h4>'+T.desc+'</h4><p>'+para(t.description)+'</p>':'')+(t.details?'<h4>'+T.details+'</h4><p>'+para(t.details)+'</p>':'')+
        ((t.links||[]).length?'<h4>'+T.links+'</h4><div class="wlinkset">'+linksHTML(t.links)+'</div>':'')+
        ((j.files||[]).length?'<h4>'+AT.h+'</h4><ul class="watt-pv">'+j.files.map(function(f){ return '<li><a href="'+esc(f.url)+'" target="_blank" rel="noopener">'+esc(f.title)+'</a> <small class="muted">'+esc(AT.cat[f.category]||'')+'</small></li>'; }).join('')+'</ul>':'')+
        (t.notes?'<h4>'+T.notes+'</h4><p>'+para(t.notes)+'</p>':'')+briefHTML(t.brief);
      if(brief) h+=fold(XT.brief,'<div class="wbody x-brief">'+brief+'</div>',!list.length);
      h+='<h3 class="x-sec">'+T.cm.h+((j.comments||[]).length?'<b>'+j.comments.length+'</b>':'')+'</h3>'+thread(j.comments,j.me,true)+
        fold(T.log,'<ul class="wact">'+j.activity.map(actText).join('')+'</ul>')+
        (['new','review','info'].indexOf(t.status)>=0?'<p class="x-end"><button type="button" class="x-q2 x-bad" data-cancel>'+T.cancel+'</button></p>':'');
      host.innerHTML='<div class="x x-col">'+h+'</div>';
      bindDeliveries(host,j,function(){ task(ref); }); rise();
      var sc=host.querySelector('[data-stage]'); if(sc) sc.onclick=function(){ stageSheet(t,at,off); };
      bindThread(host.querySelector('.wthread').parentNode,{scope:'task',task:t.ref},function(){ task(ref); });
      // the version to review opens inside the panel: from its metal button, or from its row in the versions
      var rb=host.querySelector('.x-rvb'); if(rb) [].forEach.call(host.querySelectorAll('[data-review]'),function(b){ b.onclick=function(){ var ri=host.querySelector('.x-rvi'); if(ri) ri.remove(); rb.hidden=false; rb.tabIndex=-1;
        rb.closest('.x-act').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'}); rb.focus({preventScroll:true}); }; });
      var w=host.querySelector('.wreply'); if(w) w.onsubmit=function(e){ e.preventDefault(); var b=w.querySelector('button'); b.disabled=true; var u=w.elements.lu.value.trim();
        api('',{action:'reply',task:t.ref,text:w.elements.text.value.trim(),links:/^https?:\/\//i.test(u)?[{label:w.elements.ll.value.trim(),url:u}]:[]}).then(function(r){ if(r.ok){ toast(T.saved); task(ref); } else { b.disabled=false; toast(T.err); } }); };
      var cb=host.querySelector('[data-cancel]'); if(cb) cb.onclick=function(){ if(cb.dataset.armed!=='1'){ cb.dataset.armed='1'; cb.textContent=T.cancelSure; return; } cb.disabled=true;
        api('',{action:'cancel',task:t.ref}).then(function(r){ if(r.ok) task(ref); else { cb.disabled=false; toast(T.err); } }); };
      var ch=host.querySelector('[data-chg]'), cf=host.querySelector('.wchange'); if(ch) ch.onclick=function(){ cf.hidden=!cf.hidden; ch.setAttribute('aria-expanded',String(!cf.hidden)); if(!cf.hidden) cf.elements.date.focus(); };
      cf.onsubmit=function(e){ e.preventDefault(); var b=cf.querySelector('button'); b.disabled=true;
        api('',{action:'dateChange',task:t.ref,date:cf.elements.date.value,date_at:cf.elements.date.dataset.at||'',date_tz:cf.elements.date.dataset.tz||'',reason:cf.elements.reason.value.trim()}).then(function(r){ if(r.ok){ toast(T.saved); task(ref); } else { b.disabled=false; toast(r.error==='date'?T.f.bad:T.err); } }); };
    });
  }
  /* ---- invoices: the client's own, with a printable copy ---- */
  function money(n,c){ var a=Math.abs(+n||0), v=(Math.round(a*100)/100).toFixed(a%1?2:0), eq=c==='$'&&a&&window.EBCur?EBCur.conv(a):''; return ((+n||0)<0?'−':'')+(c==='$'||c==='€'||c==='£'?c+v:v+' '+c)+(eq?' ≈ '+eq:''); }
  var INVJ=null; window.addEventListener('eb:cur',function(){ if(INVJ&&host.querySelector('.curhost')) invoices(null,1); });
  // the invoices (30 Nov), the calm page's way: the state of the payments in words, the prepaid credit, then a row for each invoice
  // that opens it. The panel names no amount; each row carries its own invoice's amount (5 Dec, Laith: the currency picker needs it), with the picked
  // currency's equivalent under it
  var XB=AR?{none:'لا توجد دفعات مستحقة حالياً',noneP:'حين تصدر فاتورة جديدة تظهر هنا، ويصلك إشعار بها.',all:'كل الفواتير',issued:'صدرت في',orig:'الفاتورة الأصلية',earlier:'سابقة',
      say:function(n,late){ return n===1?(late?'لديك فاتورة تجاوزت موعد استحقاقها':'لديك فاتورة بانتظار الدفع'):'لديك '+(n===2?'فاتورتان':n<=10?n+' فواتير':n+' فاتورة')+' بانتظار الدفع'; },
      work:function(w){ return w.complete?'اكتمل الشغل':'الشغل '+w.done+' من '+w.n; }}
    :{none:'Nothing is due right now',noneP:'When a new invoice is issued it shows here, and you get a notification.',all:'All invoices',issued:'Issued',orig:'The original invoice',earlier:'Earlier',
      say:function(n,late){ return n===1?(late?'You have an invoice past its due date':'You have an invoice awaiting payment'):'You have '+n+' invoices awaiting payment'; },
      work:function(w){ return w.complete?'Work complete':'Work '+w.done+' of '+w.n; }};
  var OWE=['pending','partial','overdue'];
  function invoices(openId,cached){
    if(!cached) loading();
    (cached?Promise.resolve(INVJ):api('?view=invoices')).then(function(j){ if(!j.ok) return fail(j); INVJ=j; var L2=j.invoices||[];
      setTimeout(function(){ var h=host.querySelector('.curhost'); if(h&&window.EBCur) EBCur.pick(h); },0);
      var due=L2.filter(function(x){ return OWE.indexOf(x.state)>=0; }), late=due.filter(function(x){ return x.state==='overdue'; }), top=late[0]||due[0];
      var row=function(x){ var am=money(x.total,x.currency).split(' ≈ '), w=OWE.indexOf(x.state)>=0, st=x.state==='overdue'?HX.late:(T.bl.st[x.state]||x.state), dd=x.due_date?d6(x.due_date):'—';
        var more=[].concat(x.title||x.period?[[x.title,x.period].filter(Boolean).join(' · ')]:[],x.project_name?[x.project_name]:[],x.work?[XB.work(x.work)]:[]).map(function(m){ return ' · <bdi>'+esc(m)+'</bdi>'; }).join('');
        return '<div class="x-row x-irow" data-id="'+esc(x.id)+'"><span><span class="t">'+(w?'<i class="x-dot" aria-hidden="true"></i>':'')+'<span class="num"><bdi dir="ltr">'+esc(x.no)+'</bdi></span>'+(x.source&&x.source.pdf?'<small class="x-tag">'+XB.earlier+'</small>':'')+'</span>'+
          '<span class="p"><span class="st-m'+(w?' due':'')+'">'+esc(st)+' · </span>'+(w?'<span class="st-m">'+HX.due+' '+esc(dd)+'</span><span class="st-d">':'<span>')+XB.issued+' '+esc(d6(x.issue_date))+'</span>'+more+'</span></span>'+
          '<span class="x-st'+(w?' due':x.state==='cancelled'||x.state==='refunded'?' off':'')+'">'+esc(st)+'</span><span class="x-due"><small>'+T.bl.due+'</small>'+esc(dd)+'</span>'+
          '<span class="x-amt"><bdi dir="ltr">'+esc(am[0])+'</bdi>'+(am[1]?'<small><bdi dir="ltr">≈ '+esc(am[1])+'</bdi></small>':'')+'</span>'+
          '<span class="x-ia">'+(x.source&&x.source.pdf?'<button type="button" class="x-ip" data-invpdf="'+esc(x.id)+'" title="'+XB.orig+'">'+iconPill('doc')+'<span class="sr-only">'+XB.orig+'</span></button>':'')+'<button type="button" class="x-ip" data-inv="'+esc(x.id)+'" title="'+esc(T.bl.view)+'">'+openPill(T.bl.view)+'</button></span></div>'; };
      host.innerHTML='<div class="x x-col'+(L2.some(function(x){ return x.source&&x.source.pdf; })?' x-two':'')+'"><header class="x-hd"><h2 class="x-h">'+T.bl.h+'</h2><span class="x-ht x-end2"><span class="curhost mini"></span></span></header>'+
        (top?'<section class="wcard glass x-sum"><i class="x-dot" aria-hidden="true"></i><div class="x-say"><b>'+XB.say(due.length,!!late.length&&due.length===1)+'</b><span><bdi dir="ltr">'+esc(top.no)+'</bdi>'+(top.due_date?' · '+(top.state==='overdue'?HX.was:HX.due)+' '+esc(d6(top.due_date)):'')+'</span></div><button type="button" class="eb-metal x-cta" data-inv="'+esc(top.id)+'">'+HM.act.bill+'</button></section>'
          :calmPanel(XB.none,XB.noneP))+
        (j.credit>0?'<p class="x-note">'+(AR?'رصيدك المقدّم لدى الاستوديو ':'Your prepaid credit with the studio is ')+'<b class="x-in" dir="ltr">'+esc(money(j.credit,j.creditCur))+'</b>'+(AR?'، ويُخصم تلقائياً من فاتورتك القادمة':', taken off your next invoice automatically')+'</p>':'')+
        (L2.length?'<h3 class="x-sec">'+XB.all+'<b>'+L2.length+'</b></h3>'+L2.map(row).join(''):'<p class="x-empty">'+T.bl.none+'</p>')+'</div>';
      host.querySelectorAll('[data-inv]').forEach(function(b){ b.onclick=function(){ invDoc(b.dataset.inv); }; });
      host.querySelectorAll('[data-invpdf]').forEach(function(b){ b.onclick=function(){ docModal(API+'work?invoicePdf='+encodeURIComponent(b.dataset.invpdf),XB.orig); }; });
      // the whole row opens its invoice too (its pill is the button a keyboard reaches)
      host.querySelectorAll('.x-irow').forEach(function(r){ r.onclick=function(e){ if(!e.target.closest('button')) invDoc(r.dataset.id); }; });
      if(!cached) rise(); if(openId&&L2.some(function(x){return x.id===openId})) invDoc(openId);
    });
  }
  function reportView(body,p,month){ var ms=[], d=new Date(); d.setUTCDate(1); for(var i=0;i<6;i++){ ms.push(d.toISOString().slice(0,7)); d.setUTCMonth(d.getUTCMonth()-1); } month=month||ms[0];
    var mn=function(m){ try{ return new Date(m+'-15T12:00:00Z').toLocaleDateString(AR?'ar-u-nu-latn':'en-GB',{month:'long',year:'numeric'}); }catch(_){ return m; } };
    body.innerHTML='<p class="muted small wtalkp">'+T.x.repP+'</p><div class="wfhead"><div class="wfilt">'+ms.map(function(m){ return '<a class="chipb'+(m===month?' on':'')+'" href="#w/p/'+esc(p.id)+'/report/'+m+'">'+esc(mn(m))+'</a>'; }).join('')+'</div><button type="button" class="btn btn-glass glass" data-rpdf>'+T.x.pdf+'</button></div><div class="wrep"><div class="acct-load"><span></span></div></div>';
    body.querySelector('[data-rpdf]').onclick=function(){ docModal(API+'work?reportDoc='+encodeURIComponent(p.id)+'&month='+month,T.x.report); };
    api('?report='+encodeURIComponent(p.id)+'&month='+month).then(function(j){ var box=body.querySelector('.wrep'); if(!j.ok){ box.innerHTML='<p class="muted">'+T.err+'</p>'; return; } var R=j.report;
      var cards=[[T.x.k.created,p.quota?R.created+T.x.quotaOf+p.quota:R.created,'#6E8BFF'],[T.x.k.completed,R.completed.length,'#5EF0B0'],[T.x.k.versions,R.versions,'#E07BE0'],[T.x.k.rounds,R.rounds,'#FFC56B'],[T.x.k.ontime,R.on_time===null?'—':R.on_time+'%','#3FE0E8'],[T.x.k.open,R.open,'#A78BFA']];
      box.innerHTML='<div class="wkpis">'+cards.map(function(c){ return '<div class="wkpi glass" style="--k:'+c[2]+'"><b>'+esc(c[1])+'</b><span>'+esc(c[0])+'</span></div>'; }).join('')+'</div>'+
        '<section class="wsec">'+wh(T.x.doneList,'#5EF0B0')+(R.completed.length?'<ul class="wdates">'+R.completed.map(function(t){ return '<li><a href="#w/t/'+esc(t.ref)+'"><b class="'+(t.on_time?'':'late')+'">'+esc(d8(t.completed_at))+(t.confirmed_date?' / '+esc(d8(t.confirmed_date)):'')+'</b><span>'+esc(t.title)+'</span><small class="muted"><bdi dir="ltr">'+esc(t.ref)+'</bdi></small></a></li>'; }).join('')+'</ul>':'<p class="muted small">'+T.x.none+'</p>')+'</section>'+
        ((R.invoices||[]).length?'<section class="wsec">'+wh(T.x.inv,'#F5C66B')+'<div class="wrecs">'+(R.invoices||[]).map(function(x){ return '<div class="wrec glass"><b><bdi dir="ltr">'+esc(x.no)+'</bdi> · '+esc(x.title||'')+'</b><small class="muted">'+esc(T.bl.st[x.state]||x.state)+'</small></div>'; }).join('')+'</div></section>':''); });
  }
  function invDoc(id){ docModal(API+'work?invoiceDoc='+encodeURIComponent(id),T.bl.h); }
  function docModal(src,title){
    var m=document.createElement('div'); m.className='acct-modal inv-modal'; m.setAttribute('role','dialog'); m.setAttribute('aria-modal','true'); m.setAttribute('aria-label',title);
    m.innerHTML='<div class="inv-box"><div class="inv-bar"><b>'+esc(title)+'</b><span class="sp"></span><button type="button" class="btn btn-primary sv">'+T.bl.save+'</button><button type="button" class="btn btn-glass glass x" aria-label="'+T.bl.close+'">×</button></div><div class="inv-scroll"><iframe title="'+esc(title)+'" src="'+esc(src)+'"></iframe></div></div>';
    document.body.appendChild(m); document.body.style.overflow='hidden'; requestAnimationFrame(function(){ m.classList.add('show'); });
    var f=m.querySelector('iframe'); f.onload=function(){ try{ var d=f.contentDocument; f.style.height=(d.body.scrollHeight+2)+'px'; [].forEach.call(d.images,function(im){ im.onload=function(){ f.style.height=(d.body.scrollHeight+2)+'px'; }; }); }catch(_){} };
    var close=function(){ m.classList.remove('show'); document.body.style.overflow=''; setTimeout(function(){ m.remove(); },350); };
    m.querySelector('.x').onclick=close; m.onclick=function(e){ if(e.target===m) close(); }; m.addEventListener('keydown',function(e){ if(e.key==='Escape') close(); }); setTimeout(function(){ m.querySelector('.x').focus(); },50);
    m.querySelector('.sv').onclick=function(){ var t0=document.title; try{ document.title=f.contentDocument.title||t0; f.contentWindow.focus(); f.contentWindow.print(); }catch(_){ window.open(f.src,'_blank'); } setTimeout(function(){ document.title=t0; },1500); };   // the saved PDF is named after the invoice
  }

  /* ---- notification settings: e-mail and WhatsApp per category; WhatsApp only with explicit consent ---- */
  /* ---- notifications outside the site: this device (Web Push) and Telegram ---- */
  function CH(){ return AR?{dev:'هذا الجهاز',tg:'تيليغرام',h:'إشعارات خارج الموقع',p:'لتصلك التحديثات على هاتفك حتى والموقع مغلق.',
      devH:'إشعارات هذا الجهاز',devP:'تظهر على شاشة الهاتف أو الحاسوب مثل إشعارات التطبيقات، وتفتح المهمة مباشرة عند الضغط.',on:'فعّل على هذا الجهاز',off:'أوقف على هذا الجهاز',test:'إرسال إشعار تجريبي',
      devOn:'مفعّلة على هذا الجهاز',devN:function(n){ return n===1?'مفعّلة على جهاز واحد':'مفعّلة على '+n+' أجهزة'; },denied:'منعتَ الإشعارات لهذا الموقع. اسمح بها من إعدادات المتصفح ثم حاول مجدداً.',
      ios:'على آيفون: أضف الموقع إلى الشاشة الرئيسية أولاً (زر المشاركة ← «إضافة إلى الشاشة الرئيسية»)، ثم افتحه من هناك وفعّل الإشعارات.',nosup:'هذا المتصفح لا يدعم الإشعارات. جرّب Chrome أو Safari أحدث.',
      tgH:'تيليغرام',tgP:'تصلك التحديثات في محادثة مع بوت Eyeblink Studio على تيليغرام.',link:'اربط تيليغرام',unlink:'فصل تيليغرام',tgOn:'مربوط',tgWait:'افتح تيليغرام واضغط «ابدأ» (Start) في محادثة البوت… ننتظر الربط.',tgOff:'لم يفعّل الاستوديو هذه القناة بعد.',
      sent:'أُرسل إشعار تجريبي.',done:'تفعّلت الإشعارات على هذا الجهاز.',stopped:'أوقفنا الإشعارات على هذا الجهاز.',linked:'تم ربط تيليغرام.',unlinked:'فُصل تيليغرام.'}
    :{dev:'This device',tg:'Telegram',h:'Notifications outside the site',p:'Get updates on your phone even when the site is closed.',
      devH:'Notifications on this device',devP:'They appear on your phone or computer like app notifications, and open the task when tapped.',on:'Turn on for this device',off:'Turn off for this device',test:'Send a test notification',
      devOn:'On for this device',devN:function(n){ return 'On for '+n+(n===1?' device':' devices'); },denied:'Notifications are blocked for this site. Allow them in the browser settings, then try again.',
      ios:'On iPhone: add the site to your Home Screen first (Share → “Add to Home Screen”), open it from there and turn notifications on.',nosup:'This browser does not support notifications. Try a recent Chrome or Safari.',
      tgH:'Telegram',tgP:'Updates arrive in a chat with the Eyeblink Studio bot on Telegram.',link:'Link Telegram',unlink:'Unlink Telegram',tgOn:'Linked',tgWait:'Open Telegram and tap “Start” in the bot chat… waiting for the link.',tgOff:'The studio has not switched this channel on yet.',
      sent:'Test notification sent.',done:'Notifications are on for this device.',stopped:'Notifications are off for this device.',linked:'Telegram linked.',unlinked:'Telegram unlinked.'}; }
  var pushOK=function(){ return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; };
  var isIOS=function(){ return /iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1); };
  var standalone=function(){ return (window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true; };
  function mySub(){ if(!pushOK()) return Promise.resolve(null); return navigator.serviceWorker.getRegistration('/').then(function(r){ return r?r.pushManager.getSubscription():null; }).catch(function(){ return null; }); }
  function channelsHTML(PU,TG,X){
    return '<section class="wch">'+wh(X.h,'#7DD3FC')+'<p class="muted small">'+X.p+'</p><div class="wch-g">'+
      '<article class="wch-c" style="--k:#7DD3FC"><div class="wch-h"><span class="wch-i">'+SVG('<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>')+'</span><div><b>'+X.devH+'</b><small class="muted">'+X.devP+'</small></div></div>'+
        '<p class="wch-s" data-pst>'+(PU.devices?X.devN(PU.devices):'')+'</p><p class="wnote small" data-pnote hidden></p>'+
        '<div class="actions"><button type="button" class="btn btn-glass glass x-sm" data-pon hidden>'+X.on+'</button><button type="button" class="btn btn-glass glass x-sm" data-ptest'+(PU.devices?'':' hidden')+'>'+X.test+'</button><button type="button" class="btn btn-glass glass x-sm danger" data-poff hidden>'+X.off+'</button></div></article>'+
      '<article class="wch-c" style="--k:#5BB8F5"><div class="wch-h"><span class="wch-i">'+SVG('<path d="M21 4 3 11l6 2 2 6 3.5-4.5L19 18z"/><path d="m9 13 8-6"/>')+'</span><div><b>'+X.tgH+'</b><small class="muted">'+X.tgP+'</small></div></div>'+
        (!TG.available?'<p class="wnote small">'+X.tgOff+'</p>':TG.linked?'<p class="wch-s on">✓ '+X.tgOn+(TG.username?' · <bdi dir="ltr">@'+esc(TG.username)+'</bdi>':'')+'</p><div class="actions"><button type="button" class="btn btn-glass glass x-sm" data-ttest>'+X.test+'</button><button type="button" class="btn btn-glass glass x-sm danger" data-tunlink>'+X.unlink+'</button></div>'
          :'<p class="wnote small" data-twait hidden>'+X.tgWait+'</p><div class="actions"><button type="button" class="btn btn-glass glass x-sm" data-tlink>'+X.link+'</button></div>')+'</article></div></section>'; }
  function bindChannels(f,PU,TG,X){
    var st=f.querySelector('[data-pst]'), note=f.querySelector('[data-pnote]'), on=f.querySelector('[data-pon]'), off=f.querySelector('[data-poff]'), test=f.querySelector('[data-ptest]');
    var say=function(t){ note.textContent=t; note.hidden=!t; };
    if(!pushOK()){ say(isIOS()&&!standalone()?X.ios:X.nosup);
      if(isIOS()&&!standalone()&&window.EBInstall){ var hw=document.createElement('button'); hw.type='button'; hw.className='btn btn-glass glass x-sm'; hw.setAttribute('data-install','ios'); hw.textContent=AR?'أرني كيف':'Show me how'; note.after(hw); } }
    else mySub().then(function(sub){ var here=!!sub; on.hidden=here; off.hidden=!here; if(here) st.textContent=X.devOn+(PU.devices>1?' · '+X.devN(PU.devices):''); if(Notification.permission==='denied'&&!here) say(X.denied); });
    if(on) on.onclick=function(){ on.disabled=true; say('');
      Notification.requestPermission().then(function(perm){ if(perm!=='granted'){ on.disabled=false; say(X.denied); return; }
        return navigator.serviceWorker.register('/sw.js',{scope:'/'}).then(function(){ return navigator.serviceWorker.ready; }).then(function(reg){
          return reg.pushManager.getSubscription().then(function(old){ return old||reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:urlKey(PU.key)}); }); })
        .then(function(sub){ var j=sub.toJSON(); return api('',{action:'pushSub',sub:{endpoint:j.endpoint,keys:j.keys}}); })
        .then(function(r){ if(r&&r.ok){ toast(X.done); settings(); } else { on.disabled=false; say(T.err); } }); }).catch(function(){ on.disabled=false; say(T.err); }); };
    if(off) off.onclick=function(){ off.disabled=true; mySub().then(function(sub){ if(!sub) return settings(); var ep=sub.endpoint; return sub.unsubscribe().catch(function(){}).then(function(){ return api('',{action:'pushUnsub',endpoint:ep}); }).then(function(){ toast(X.stopped); settings(); }); }); };
    if(test) test.onclick=function(){ test.disabled=true; api('',{action:'pushTest'}).then(function(r){ test.disabled=false; toast(r.ok?X.sent:T.err); }); };
    var tl=f.querySelector('[data-tlink]'); if(tl) tl.onclick=function(){ var w=window.open('about:blank','_blank'); tl.disabled=true;
      api('',{action:'tgLink'}).then(function(r){ if(!r.ok){ if(w) w.close(); tl.disabled=false; toast(T.err); return; } if(w) w.location=r.url; else location.href=r.url;
        f.querySelector('[data-twait]').hidden=false; var n=0, poll=setInterval(function(){ if(++n>60||!document.body.contains(f)){ clearInterval(poll); tl.disabled=false; return; }
          api('?view=prefs').then(function(j){ if(j.ok&&j.tg&&j.tg.linked){ clearInterval(poll); toast(X.linked); settings(); } }); },3000); }); };
    var tt=f.querySelector('[data-ttest]'); if(tt) tt.onclick=function(){ tt.disabled=true; api('',{action:'tgTest'}).then(function(r){ tt.disabled=false; toast(r.ok?X.sent:T.err); }); };
    var tu=f.querySelector('[data-tunlink]'); if(tu) tu.onclick=function(){ if(tu.dataset.armed!=='1'){ tu.dataset.armed='1'; tu.textContent=T.dl.sure; return; } tu.disabled=true; api('',{action:'tgUnlink'}).then(function(){ toast(X.unlinked); settings(); }); };
  }
  function urlKey(b){ b=String(b).replace(/-/g,'+').replace(/_/g,'/'); while(b.length%4) b+='='; var r=atob(b), o=new Uint8Array(r.length); for(var i=0;i<r.length;i++) o[i]=r.charCodeAt(i); return o; }
  function settings(){
    loading();
    api('?view=prefs').then(function(j){ if(!j.ok) return fail(j); var P=j.prefs, wa=j.wa||{}, PU=j.push||{}, TG=j.tg||{}, X=CH(), cats=j.cats||['tasks','requests','deliveries','comments','projects'];
      var sw=function(name,on,dis){ return '<label class="wsw"><input type="checkbox" name="'+name+'"'+(on?' checked':'')+(dis?' disabled':'')+'><i></i></label>'; };
      var masked=P.wa_phone?('+'+P.wa_phone).replace(/\d(?=\d{4})/g,'•'):'';
      host.innerHTML='<div class="x x-col xset"><header class="x-hd"><h2 class="x-h">'+T.pf.h+'</h2><span class="x-ht x-end2"><a class="x-ln" href="account">'+(AR?'بيانات الحساب':'Account details')+openPill()+'</a></span></header><p class="x-sub x-lead">'+T.pf.p+'</p><form class="wcard glass wset form" novalidate>'+
        '<div class="wprefs wprefs6"><div class="wpr wpr-h"><span></span><span>'+T.pf.inapp+'</span><span>'+T.pf.email+'</span><span>'+X.dev+'</span><span>'+X.tg+'</span><span>'+T.pf.wa+'</span></div>'+cats.map(function(c){ var L2=T.pf.cats[c]||[c,''];
          return '<div class="wpr"><span class="wpr-l"><b>'+esc(L2[0])+'</b><small class="muted">'+esc(L2[1])+'</small></span><span data-l="'+T.pf.inapp+'">'+sw('in_'+c,true,true)+'</span><span data-l="'+T.pf.email+'">'+sw('em_'+c,P.email_cats[c],(P.essential||[]).indexOf(c)>=0)+'</span><span data-l="'+X.dev+'">'+sw('pu_'+c,P.push_cats[c],!PU.devices)+'</span><span data-l="'+X.tg+'">'+sw('tg_'+c,P.tg_cats[c],!TG.linked)+'</span><span data-l="'+T.pf.wa+'">'+sw('wa_'+c,P.wa_cats[c],!P.consent)+'</span></div>'; }).join('')+'</div>'+
        '<div class="actions"><button class="btn btn-primary" type="submit">'+T.pf.save+'</button></div>'+
        channelsHTML(PU,TG,X)+
        '<section class="wwa">'+wh(T.pf.waH,'#5EF0B0')+(wa.available?'':'<p class="wnote">'+T.pf.waOff+'</p>')+
          (P.consent?'<p class="wwa-on"><b>✓ '+T.pf.active+'<bdi dir="ltr">'+esc(masked)+'</bdi></b><small class="muted">'+T.pf.since+esc(d8(P.wa_consent_at))+'</small></p><p class="muted small">'+T.pf.stopHint+'</p><div class="actions"><button type="button" class="btn btn-glass glass x-sm danger" data-wastop>'+T.pf.stop+'</button></div>'
            :(P.wa_withdrawn_at?'<p class="muted small">'+T.pf.stopped+esc(d8(P.wa_withdrawn_at))+'</p>':'')+'<label>'+T.pf.phone+'<input name="phone" type="tel" dir="ltr" inputmode="tel" autocomplete="tel" placeholder="+966 5x xxx xxxx" value="'+esc(P.wa_phone?'+'+P.wa_phone:'')+'"></label>'+
            '<label class="wconsent"><input type="checkbox" name="consent"><span>'+T.pf.consent+'</span></label><p class="msg" role="alert"></p><div class="actions"><button type="button" class="btn btn-glass glass x-sm" data-waon>'+T.pf.on+'</button></div>')+'</section></form></div>';
      rise(); var f=host.querySelector('.wset'), E=f.elements, collect=function(){ var ec={}, wc={}, pc={}, tc={}; cats.forEach(function(c){ ec[c]=E['em_'+c].checked; wc[c]=E['wa_'+c].checked; pc[c]=E['pu_'+c].checked; tc[c]=E['tg_'+c].checked; }); return {email_cats:ec,wa_cats:wc,push_cats:pc,tg_cats:tc}; };
      bindChannels(f,PU,TG,X);
      f.onsubmit=function(e){ e.preventDefault(); var b=f.querySelector('button[type=submit]'); b.disabled=true; var d=collect(); d.action='prefs';
        api('',d).then(function(r){ b.disabled=false; toast(r.ok?T.pf.saved:T.err); }); };
      var on=f.querySelector('[data-waon]'); if(on) on.onclick=function(){ var msg=f.querySelector('.msg'), ph=E.phone.value.trim();
        if(!/^\+?[0-9\s\-().]{8,20}$/.test(ph)){ msg.textContent=T.pf.needPhone; E.phone.focus(); return; }
        if(!E.consent.checked){ msg.textContent=T.pf.needConsent; E.consent.focus(); return; }
        on.disabled=true; var d=collect(); d.action='prefs'; d.wa_consent=true; d.wa_phone=ph;
        api('',d).then(function(r){ if(r.ok){ toast(T.pf.onMsg); settings(); } else { on.disabled=false; msg.textContent=r.error==='phone'?T.pf.needPhone:T.err; } }); };
      var st=f.querySelector('[data-wastop]'); if(st) st.onclick=function(){ if(st.dataset.armed!=='1'){ st.dataset.armed='1'; st.textContent=T.dl.sure; return; } st.disabled=true;
        api('',{action:'prefs',wa_consent:false}).then(function(r){ if(r.ok){ toast(T.pf.offMsg); settings(); } else { st.disabled=false; toast(T.err); } }); };
    });
  }

  /* ---- deliveries: V1, V2… Final, with approval or timestamped change requests ---- */
  function embedOf(u){ var m;
    // Google Drive: a file (any of its link shapes), a folder (shown as a grid of its files), or a Docs / Slides / Sheets file
    if((m=/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/([\w-]{10,})/.exec(u))) return 'https://drive.google.com/embeddedfolderview?id='+m[1]+'#grid';
    if((m=/drive\.google\.com\/file\/(?:u\/\d+\/)?d\/([\w-]{10,})/.exec(u))||(m=/drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([\w-]{10,})/.exec(u))) return 'https://drive.google.com/file/d/'+m[1]+'/preview';
    if((m=/docs\.google\.com\/(document|presentation|spreadsheets)\/(?:u\/\d+\/)?d\/([\w-]{10,})/.exec(u))) return 'https://docs.google.com/'+m[1]+'/d/'+m[2]+'/preview';
    if((m=/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/.exec(u))) return 'https://www.youtube-nocookie.com/embed/'+m[1];
    if((m=/vimeo\.com\/(?:video\/)?(\d{6,})/.exec(u))) return 'https://player.vimeo.com/video/'+m[1]+'?dnt=1';   // no tracking cookies
    return ''; }
  function vname(dl){ return dl.is_final?T.dl.fin:dl.label; }
  // review: our own player for files kept privately (R2); notes carry a time, a kind and a state
  var RV=AR?{kind:{edit:'تعديل',ask:'سؤال',note:'ملاحظة',love:'أعجبني'},st:{open:'مفتوحة',progress:'قيد العمل',resolved:'تمت',na:'لا تنطبق'},here:'+ ملاحظة عند هذه اللحظة',dl:'تحميل الملف',stAct:'غيّر حالة ملاحظة على',addAct:'أضاف ملاحظة على',hint:'أوقف الفيديو عند اللحظة التي تريدها، ثم اختر نوع الملاحظة واكتبها',tip:'أوقف الفيديو عند أي ثانية واضغط «ملاحظة عند هذه اللحظة»: تُثبَّت الملاحظة على تلك الثانية، ثم تختار نوعها: تعديل أو سؤال أو ملاحظة أو أعجبني.',tipOk:'فهمت'}
                :{kind:{edit:'Change',ask:'Question',note:'Note',love:'Liked'},st:{open:'Open',progress:'In progress',resolved:'Resolved',na:'Not applicable'},here:'+ Note at this moment',dl:'Download file',stAct:'changed a note on',addAct:'added a note on',hint:'Pause where you want, pick the kind of note and write it',tip:'Pause on any second and press “Note at this moment”: the note is pinned to that second, then you pick its kind: change, question, note or liked.',tipOk:'Got it'};
  // the player frame takes the video's own aspect ratio (CSS --ar), so a vertical reel is never boxed in a wide frame
  document.addEventListener('loadedmetadata',function(e){ var v=e.target, w=v.closest&&v.closest('.wrv'); if(w&&v.videoHeight) w.style.setProperty('--ar',v.videoWidth/v.videoHeight); },true);
  function isVault(u){ return /\/api\/vault\/v\//.test(u||''); }
  function tcSec(t){ return String(t||'').split(':').map(Number).reduce(function(a,x){ return a*60+x; },0); }
  function secTc(s){ s=Math.max(0,Math.floor(s)); var m=Math.floor(s/60), r=s%60; return m+':'+(r<10?'0':'')+r; }
  function player(dl){ return '<div class="wrv" dir="ltr"><video src="'+esc(dl.url.replace(/^https?:\/\/[^\/]+/,''))+'" controls playsinline preload="metadata"></video><div class="wrv-mk" aria-hidden="true"></div></div>'; }
  function points(list){ return '<ol class="wpl">'+list.map(function(p){ var st=p.status||(p.done?'resolved':'open'), k=p.kind||'edit';
    return '<li class="'+(p.done?'done ':'')+'pk-'+esc(k)+'">'+(p.t?'<button type="button" class="wtc" data-seek="'+esc(p.t)+'">'+esc(p.t)+'</button>':'')+'<span class="pkk">'+esc(RV.kind[k])+'</span><span>'+esc(p.text)+'</span><em class="pst s-'+esc(st)+'">'+esc(RV.st[st])+'</em></li>'; }).join('')+'</ol>'; }
  function dlCard(dl,t,latest){ var emb=embedOf(dl.url), canDecide=latest&&dl.status==='sent'&&(t.status==='feedback'||t.status==='final');
    return '<article class="wdl glass'+(latest?' latest':'')+'" data-dl="'+esc(dl.id)+'"><div class="wdl-h"><span class="wver'+(dl.is_final?' fin':'')+'">'+esc(vname(dl))+'</span>'+
      '<div class="wdl-t"><b>'+esc(dl.title||t.title)+'</b><small class="muted">'+esc(ago(dl.created_at))+'</small></div><span class="dst s-'+esc(dl.status)+'">'+esc(T.dl.st[dl.status]||dl.status)+'</span></div>'+
      (dl.note?'<div class="wdl-note"><small class="muted">'+T.dl.studio+'</small><p>'+para(dl.note)+'</p></div>':'')+
      (isVault(dl.url)?player(dl):'')+
      '<div class="wdl-a">'+(isVault(dl.url)?'<a class="x-ip" href="'+esc(dl.url)+'?dl=1" title="'+esc(RV.dl)+'">'+iconPill('down')+'<span class="sr-only">'+esc(RV.dl)+'</span></a>':'<a class="x-ip" href="'+esc(dl.url)+'" target="_blank" rel="noopener noreferrer" title="'+esc(T.dl.open)+'">'+openPill(T.dl.open)+'</a>')+(emb?'<button type="button" class="x-ip" data-emb="'+esc(emb)+'" title="'+esc(T.dl.preview)+'">'+iconPill('play')+'<span class="sr-only">'+esc(T.dl.preview)+'</span></button>':'')+
        ((dl.links||[]).length?linksHTML(dl.links):'')+'</div><div class="wembed" hidden></div>'+
      (dl.status==='changes'?'<div class="wdl-fb"><small class="muted">'+T.dl.yours+'</small>'+((dl.points||[]).length?points(dl.points):'')+(dl.decision_note?'<p>'+para(dl.decision_note)+'</p>':'')+(latest&&t.status==='revision'?'<p class="muted small">'+T.dl.working+'</p>':'')+'</div>':'')+
      (dl.status==='approved'&&(dl.decision_note||(dl.points||[]).length)?'<div class="wdl-fb"><small class="muted">'+T.dl.yours+'</small>'+((dl.points||[]).length?points(dl.points):'')+(dl.decision_note?'<p>'+para(dl.decision_note)+'</p>':'')+'</div>':'')+
      (canDecide?'<div class="wdec"><div class="actions"><button type="button" class="btn btn-primary" data-ok>'+(dl.is_final?T.dl.approveFinal:T.dl.approve)+'</button><button type="button" class="x-q2" data-chg2 aria-expanded="false">'+T.dl.changes+'</button></div>'+
        (dl.is_final?'<p class="muted small">'+T.dl.finalNote+'</p>':'')+
        '<form class="form wpts" hidden novalidate><b>'+T.dl.chH+'</b><p class="muted small">'+(isVault(dl.url)?RV.hint:T.dl.chHint)+'</p><div class="rows"></div><button type="button" class="linkbtn addp">'+T.dl.addPoint+'</button>'+
        '<label>'+T.dl.general+'<textarea name="note" dir="auto" maxlength="3000" rows="2"></textarea></label><p class="msg" role="alert"></p><div class="actions"><button class="btn btn-primary" type="submit">'+T.dl.send+'</button></div></form></div>':'')+
      '</article>'; }
  function deliveries(j){ var t=j.task, list=j.deliverables||[], rounds=list.filter(function(d){return d.status==='changes'}).length;
    if(!list.length&&['accepted','progress','revision'].indexOf(t.status)<0) return '';
    var vv=list.filter(function(d){ return isVault(d.url); });
    return '<section class="wsec wdls">'+wh(T.dl.h+(rounds?' · '+T.dl.round+' '+rounds:''),'#E07BE0',vv.length>1?'<button type="button" class="wh-more wcmp-b" data-cmp>'+CMP.btn+'</button>':'')+'<div class="wcmp-host"></div>'+(list.length?dlCard(list[0],t,true)+
      (list.length>1?'<details class="wvh"><summary>'+T.dl.history+' ('+(list.length-1)+')</summary><div class="wvh-l">'+list.slice(1).map(function(d){ return dlCard(d,t,false); }).join('')+'</div></details>':'')
      :'<div class="wcard glass"><p class="muted" style="margin:0">'+T.dl.none+'</p></div>')+'</section>'; }
  var TCRE=/^(\d{1,2}:)?\d{1,2}:\d{2}$/;
  /* ---- compare two versions: side by side or a centre curtain on a computer, a quick A/B switch in one player on a phone ----
     B follows A: a frame callback (requestVideoFrameCallback, else requestAnimationFrame) nudges B's playbackRate when it drifts,
     and seeks it only past 0.3 s; one track is muted; if either waits for data, both pause and resume together */
  var CMP=AR?{btn:'مقارنة نسختين',side:'جنباً إلى جنب',wipe:'ستارة',a:'النسخة أ',b:'النسخة ب',play:'تشغيل',pause:'إيقاف',sound:'الصوت من',close:'إغلاق المقارنة',ab:'بدّل',seek:'الموضع'}
    :{btn:'Compare two versions',side:'Side by side',wipe:'Curtain',a:'Version A',b:'Version B',play:'Play',pause:'Pause',sound:'Sound from',close:'Close comparison',ab:'Switch',seek:'Position'};
  var CMPX=null;
  function compare(box,list){ if(CMPX) CMPX(); var host2=box.querySelector('.wcmp-host'), vv=list.filter(function(d){ return isVault(d.url); }), one=!window.matchMedia('(min-width:861px) and (pointer:fine)').matches;
    var name=function(d){ return d.is_final?'Final':d.label; }, src=function(d){ return rel(d.url); }, opt=function(sel){ return vv.map(function(d,i){ return '<option value="'+i+'"'+(i===sel?' selected':'')+'>'+esc(name(d))+'</option>'; }).join(''); };
    var A=1, B=0, mode='side', cur=0, alive=true;   // A = the older of the two latest, B = the latest
    host2.innerHTML='<div class="wcmp glass" dir="ltr"><div class="wcmp-top"><select data-a aria-label="'+CMP.a+'">'+opt(A)+'</select><span class="wcmp-vs">↔</span><select data-b aria-label="'+CMP.b+'">'+opt(B)+'</select>'+
      (one?'':'<div class="wcmp-mode" role="group">'+['side','wipe'].map(function(m){ return '<button type="button" class="chipb'+(m===mode?' on':'')+'" data-m="'+m+'" aria-pressed="'+(m===mode)+'">'+CMP[m]+'</button>'; }).join('')+'</div>')+
      '<button type="button" class="wcmp-x" data-x aria-label="'+CMP.close+'">'+SVG('<path d="M6 6l12 12M18 6 6 18"/>')+'</button></div>'+
      '<div class="wcmp-stage '+(one?'one':mode)+'"><figure><video playsinline preload="auto" data-va></video><figcaption></figcaption></figure>'+(one?'':'<figure class="b"><video playsinline preload="auto" muted data-vb></video><figcaption></figcaption></figure><div class="wcmp-h" role="slider" tabindex="0" aria-label="'+CMP.wipe+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50"></div>')+'</div>'+
      '<div class="wcmp-bar"><button type="button" class="wcmp-p" data-p aria-label="'+CMP.play+'">'+SVG('<path d="M8 5v14l11-7z"/>')+'</button><input type="range" min="0" max="1000" value="0" data-s aria-label="'+CMP.seek+'"><span class="wcmp-t">0:00</span>'+
        (one?'<button type="button" class="btn btn-glass glass wcmp-ab" data-ab dir="'+(AR?'rtl':'ltr')+'">'+CMP.ab+' <b>A</b>/<b>B</b></button>':'<button type="button" class="chipb" data-snd dir="'+(AR?'rtl':'ltr')+'">'+CMP.sound+' <b>A</b></button>')+'</div></div>';
    var root=host2.firstChild, va=root.querySelector('[data-va]'), vb=root.querySelector('[data-vb]'), stage=root.querySelector('.wcmp-stage'), bar=root.querySelector('[data-s]'), tm=root.querySelector('.wcmp-t'), pb=root.querySelector('[data-p]');
    var caps=root.querySelectorAll('figcaption'), playing=false, waitN=0;
    var load=function(){ var t=va.currentTime||0;
      if(one){ va.src=src(vv[cur?B:A]); caps[0].textContent=name(vv[cur?B:A]); }
      else { va.src=src(vv[A]); vb.src=src(vv[B]); caps[0].textContent=name(vv[A]); caps[1].textContent=name(vv[B]); }
      var back=function(){ va.removeEventListener('loadedmetadata',back); try{ va.currentTime=t; if(vb) vb.currentTime=t; }catch(_){} if(playing) both('play'); }; va.addEventListener('loadedmetadata',back); };
    var both=function(m){ [va,vb].forEach(function(v){ if(v){ var r=v[m](); if(r&&r.catch) r.catch(function(){}); } }); };
    var setPlay=function(on){ playing=on; pb.innerHTML=on?SVG('<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>'):SVG('<path d="M8 5v14l11-7z"/>'); pb.setAttribute('aria-label',on?CMP.pause:CMP.play); both(on?'play':'pause'); };
    pb.onclick=function(){ setPlay(!playing); };
    // one clock: A; B is pulled back towards it
    var tick=function(){ if(!alive||!root.isConnected){ alive=false; CMPX=null; return; }
      if(va.duration){ bar.value=Math.round(va.currentTime/va.duration*1000); tm.textContent=secTc(va.currentTime)+' / '+secTc(va.duration); }
      if(vb&&playing&&!waitN){ var d=vb.currentTime-va.currentTime; if(Math.abs(d)>0.3) vb.currentTime=va.currentTime; else vb.playbackRate=Math.abs(d)>0.04?Math.max(0.9,Math.min(1.1,1-d*0.5)):1; }
      if(va.requestVideoFrameCallback&&playing) va.requestVideoFrameCallback(tick); else requestAnimationFrame(tick); };
    tick();
    bar.oninput=function(){ if(!va.duration) return; var t=bar.value/1000*va.duration; va.currentTime=t; if(vb) vb.currentTime=t; };
    [va,vb].forEach(function(v){ if(!v) return;
      v.addEventListener('waiting',function(){ if(!playing) return; waitN++; both('pause'); });
      v.addEventListener('canplay',function(){ if(waitN>0){ waitN=Math.max(0,waitN-1); if(!waitN&&playing){ if(vb) vb.currentTime=va.currentTime; both('play'); } } });
      v.addEventListener('play',function(){ if(v===va&&va.requestVideoFrameCallback) va.requestVideoFrameCallback(tick); });
      v.addEventListener('ended',function(){ setPlay(false); }); });
    root.querySelector('[data-a]').onchange=function(){ A=+this.value; load(); };
    root.querySelector('[data-b]').onchange=function(){ B=+this.value; load(); };
    var snd=root.querySelector('[data-snd]'); if(snd) snd.onclick=function(){ var toB=!va.muted; va.muted=toB; vb.muted=!toB; snd.querySelector('b').textContent=toB?'B':'A'; };
    var ab=root.querySelector('[data-ab]'); if(ab) ab.onclick=function(){ cur=cur?0:1; ab.classList.toggle('on',!!cur); load(); };
    root.querySelectorAll('[data-m]').forEach(function(b){ b.onclick=function(){ mode=b.dataset.m; stage.className='wcmp-stage '+mode; root.querySelectorAll('[data-m]').forEach(function(x){ x.classList.toggle('on',x===b); x.setAttribute('aria-pressed',x===b); }); }; });
    // the curtain: drag the handle (or arrow keys); B shows on one side of it
    var hd=root.querySelector('.wcmp-h'); if(hd){ var setW=function(pc){ pc=Math.max(0,Math.min(100,pc)); stage.style.setProperty('--w',pc+'%'); hd.setAttribute('aria-valuenow',Math.round(pc)); };
      var drag=function(e){ var r=stage.getBoundingClientRect(); setW((e.clientX-r.left)/r.width*100); };
      hd.onpointerdown=function(e){ hd.setPointerCapture(e.pointerId); drag(e); hd.onpointermove=drag; }; hd.onpointerup=function(){ hd.onpointermove=null; };
      hd.onkeydown=function(e){ var v=+hd.getAttribute('aria-valuenow'); if(e.key==='ArrowLeft'){ e.preventDefault(); setW(v-5); } if(e.key==='ArrowRight'){ e.preventDefault(); setW(v+5); } }; setW(50); }
    CMPX=function(){ alive=false; both('pause'); [va,vb].forEach(function(v){ if(v){ v.removeAttribute('src'); v.load(); } }); host2.innerHTML=''; CMPX=null; };
    root.querySelector('[data-x]').onclick=function(){ CMPX(); };
    load(); root.scrollIntoView({block:'nearest',behavior:'smooth'}); }
  function bindDeliveries(box,j,reload){
    var cb=box.querySelector('[data-cmp]'); if(cb) cb.onclick=function(){ if(CMPX) CMPX(); else compare(box,j.deliverables||[]); };
    box.querySelectorAll('[data-seek]').forEach(function(b){ b.onclick=function(){ var v=b.closest('.wdl').querySelector('.wrv video'); if(v){ v.currentTime=tcSec(b.dataset.seek); v.play().catch(function(){}); } }; });
    box.querySelectorAll('[data-emb]').forEach(function(b){ b.onclick=function(){ var w=b.closest('.wdl').querySelector('.wembed');
      if(!w.hidden){ w.hidden=true; w.innerHTML=''; return; } w.hidden=false;
      w.innerHTML='<iframe src="'+esc(b.dataset.emb)+'" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin" title="preview"></iframe>'; }; });
    var card=box.querySelector('.wdl.latest'); if(!card) return; var id=card.dataset.dl, t=j.task;
    var ok=card.querySelector('[data-ok]'), ch=card.querySelector('[data-chg2]'), f=card.querySelector('.wpts'); if(!ok) return;
    ok.onclick=function(){ if(ok.dataset.armed!=='1'){ ok.dataset.armed='1'; ok.textContent=T.dl.sure; return; } ok.disabled=true;
      api('',{action:'decide',task:t.ref,deliverable:id,decision:'approve',points:[].map.call(f.querySelectorAll('.wpt'),function(r){ return {t:r.children[0].value.trim(),kind:r.children[1].value,text:r.children[2].value.trim()}; }).filter(function(p){ return p.text&&(!p.t||TCRE.test(p.t)); })}).then(function(r){ if(r.ok){ toast(T.dl.okMsg); reload(); } else { ok.disabled=false; toast(T.err); } }); };
    var rows=f.querySelector('.rows');
    var add=function(){ if(rows.children.length>=30) return; var d=document.createElement('div'); d.className='wpt';
      d.innerHTML='<input name="t" inputmode="numeric" dir="ltr" maxlength="8" placeholder="00:12" aria-label="timecode"><select name="k" aria-label="kind">'+Object.keys(RV.kind).map(function(k){ return '<option value="'+k+'">'+RV.kind[k]+'</option>'; }).join('')+'</select><input name="x" dir="auto" maxlength="600" placeholder="'+T.dl.point+'">'; rows.appendChild(d); return d; };
    add(); add(); f.querySelector('.addp').onclick=function(){ var d=add(); if(d) d.children[2].focus(); };
    // the player: markers for the notes, a button that writes the paused moment into a new row
    var vid=card.querySelector('.wrv video');
    if(vid){ var mk=card.querySelector('.wrv-mk'), allP=[].concat.apply([],(j.deliverables||[]).filter(function(x){ return x.id===id; }).map(function(x){ return x.points||[]; }));
      var paint=function(){ if(!vid.duration) return; var live=[].map.call(rows.children,function(r){ return {t:r.children[0].value.trim(),kind:r.children[1].value,text:r.children[2].value.trim()}; }).filter(function(p){ return p.t&&p.text; });
        mk.innerHTML=allP.concat(live).filter(function(p){ return p.t; }).map(function(p){ return '<i class="pk-'+esc(p.kind||'edit')+'" style="left:'+Math.min(100,tcSec(p.t)/vid.duration*100)+'%"></i>'; }).join(''); };
      vid.addEventListener('loadedmetadata',paint); rows.addEventListener('input',paint);
      var here=document.createElement('button'); here.type='button'; here.className='btn btn-glass glass wrv-here'; here.textContent=RV.here; card.querySelector('.wrv').appendChild(here);
      // layer 2 of the tour: one hint, the first time the player opens
      if(!seen('player')){ var tip=document.createElement('div'); tip.className='wrv-tip'; tip.setAttribute('role','note'); tip.innerHTML='<p>'+esc(RV.tip)+'</p><button type="button" class="linkbtn">'+esc(RV.tipOk)+'</button>';
        card.querySelector('.wrv').after(tip); var tipDone=function(){ markSeen('player'); tip.remove(); }; tip.querySelector('button').onclick=tipDone; here.addEventListener('click',tipDone,{once:true}); }
      here.onclick=function(){ vid.pause(); f.hidden=false; var r=[].filter.call(rows.children,function(x){ return !x.children[2].value.trim(); })[0]||add(); if(!r) return; r.children[0].value=secTc(vid.currentTime); r.children[2].focus(); paint(); }; }
    ch.onclick=function(){ f.hidden=!f.hidden; ch.setAttribute('aria-expanded',String(!f.hidden)); ch.closest('.wdec').classList.toggle('chg',!f.hidden); if(!f.hidden) rows.querySelector('input[name=x]').focus(); };
    f.onsubmit=function(e){ e.preventDefault(); var msg=f.querySelector('.msg'), bad=null;
      var pts=[].map.call(rows.children,function(r){ var tc=r.children[0].value.trim(), x=r.children[2].value.trim(); if(tc&&!TCRE.test(tc)) bad=r.children[0]; return {t:tc,kind:r.children[1].value,text:x}; }).filter(function(p){ return p.text; });
      if(bad){ msg.textContent=T.dl.badTc; bad.focus(); return; }
      var note=f.elements.note.value.trim(); if(!pts.length&&!note){ msg.textContent=T.dl.need; rows.querySelector('input[name=x]').focus(); return; }
      var b=f.querySelector('button[type=submit]'); b.disabled=true;
      api('',{action:'decide',task:t.ref,deliverable:id,decision:'changes',points:pts,note:note}).then(function(r){ if(r.ok){ toast(T.dl.chMsg); reload(); } else { b.disabled=false; msg.textContent=T.err; } }); };
  }
  window.EBPortal={mount:mount, route:route, T:T, notified:function(){ setUnread(0); if(CUR==='notifications') notifications(); }};
  /* ---- a project the client opens; every task in it still goes through the studio ---- */
  var NP=AR?{btn:'مشروع جديد',name:'اسم المشروع',namePh:'مثال: برنامج نبض',type:'النوع',day:'أيام النشر',dayH:'يوم أو أكثر',desc:'نبذة قصيرة (اختياري)',descPh:'ما الفكرة؟ ولمن؟',go:'أنشئ المشروع',cancel:'إلغاء',note:'يصل الاستوديو إشعار بالمشروع الجديد، ويمكنك إرسال مهامك إليه فوراً.',ok:'أُنشئ المشروع',err:'تعذّر الإنشاء، حاول مرة أخرى',needName:'اكتب اسم المشروع',
      types:[['program','برنامج','حلقات منتظمة'],['monthly','محتوى شهري','باقة كل شهر'],['campaign','حملة','لفترة محددة'],['design','تصاميم','بوسترات وهوية'],['once','فيديو واحد','عمل لمرة واحدة']],days:[['sat','السبت','سبت'],['sun','الأحد','أحد'],['mon','الاثنين','اثنين'],['tue','الثلاثاء','ثلاثاء'],['wed','الأربعاء','أربعاء'],['thu','الخميس','خميس'],['fri','الجمعة','جمعة']],every:'كل ',and:' و',sep:'، '}
    :{btn:'New project',name:'Project name',namePh:'e.g. Pulse, a weekly show',type:'Type',day:'Publishing days',dayH:'one or more',desc:'A short note (optional)',descPh:'What is it, and for whom?',go:'Create the project',cancel:'Cancel',note:'The studio is notified, and you can send tasks to it right away.',ok:'Project created',err:'Could not create it. Try again',needName:'Name the project',
      types:[['program','Program','Regular episodes'],['monthly','Monthly content','A monthly package'],['campaign','Campaign','For a set period'],['design','Design','Posters and identity'],['once','One video','A one-off piece']],days:[['sat','Saturday','Saturday'],['sun','Sunday','Sunday'],['mon','Monday','Monday'],['tue','Tuesday','Tuesday'],['wed','Wednesday','Wednesday'],['thu','Thursday','Thursday'],['fri','Friday','Friday']],every:'every ',and:' and ',sep:', '};
  function cadOf(p){ var c=null; try{ c=p.cadence?JSON.parse(p.cadence):null; }catch(_){} if(!c) return ''; var k=[].concat(c.days||c.day||[]), w=NP.days.filter(function(x){ return k.indexOf(x[0])>-1; }).map(function(x){ return x[2]; });
    return w.length?' · '+NP.every+(w.length>1?w.slice(0,-1).join(NP.sep)+NP.and+w[w.length-1]:w[0]):''; }
  function npForm(){ return '<form class="wnp glass" hidden novalidate><label>'+NP.name+'<input name="name" dir="auto" maxlength="80" placeholder="'+NP.namePh+'"></label>'+
    '<div><span class="wnp-l">'+NP.type+'</span><div class="wnp-types" role="radiogroup">'+NP.types.map(function(t,i){ return '<button type="button" role="radio" data-npt="'+t[0]+'" aria-checked="'+(i===0)+'"><b>'+t[1]+'</b><small>'+t[2]+'</small></button>'; }).join('')+'</div></div>'+
    '<div class="wnp-cad"><span class="wnp-l">'+NP.day+' <small class="muted">('+NP.dayH+')</small></span><div class="wdays">'+NP.days.map(function(d){ return '<label><input type="checkbox" name="day" value="'+d[0]+'"><span>'+d[1]+'</span></label>'; }).join('')+'</div></div>'+
    '<label>'+NP.desc+'<textarea name="description" rows="2" dir="auto" maxlength="1000" placeholder="'+NP.descPh+'"></textarea></label>'+
    '<div class="wnp-acts"><button type="submit" class="eb-metal">'+NP.go+'</button><button type="button" class="btn btn-glass glass" data-npx>'+NP.cancel+'</button></div><p class="muted small">'+NP.note+'</p></form>'; }
  function bindNP(host,after){ var f=host.querySelector('.wnp'), btn=host.querySelector('.wnp-btn'), type='program'; if(!f||!btn) return;
    btn.onclick=function(){ f.hidden=!f.hidden; if(!f.hidden) f.elements.name.focus(); };
    f.querySelector('[data-npx]').onclick=function(){ f.hidden=true; };
    f.querySelector('.wnp-types').onclick=function(e){ var b=e.target.closest('[data-npt]'); if(!b) return; type=b.dataset.npt; f.querySelectorAll('[data-npt]').forEach(function(x){ x.setAttribute('aria-checked',x===b); }); f.querySelector('.wnp-cad').hidden=type!=='program'; };
    f.onsubmit=function(e){ e.preventDefault(); var n=f.elements.name.value.trim(); if(!n){ toast(NP.needName); f.elements.name.focus(); return; }
      var s=f.querySelector('[type=submit]'); s.disabled=true;
      api('',{action:'projectNew',name:n,type:type,description:f.elements.description.value.trim(),cadence:type==='program'?{days:[].map.call(f.querySelectorAll('input[name=day]:checked'),function(i){return i.value})}:null}).then(function(j){ s.disabled=false;
        if(j&&j.ok){ toast(NP.ok); DASH=null; after(j.id); } else toast(NP.err); }); }; }
  /* ---- the client's package, as the client sees it: what the package holds this month, and extras to approve ---- */
  var AGT=AR?{h:'باقتك هذا الشهر',over:'هذه خارج باقتك لهذا الشهر، وتُحتسب بسعر الوحدة الإضافية ',xH:'إضافة بانتظار موافقتك',xP:'تتجاوز هذه المهمة الإطار المتفق عليه، فتُضاف إلى فاتورة هذا الشهر:',
      ok:'موافق',no:'لنلتزم بالإطار المتفق عليه',noDur:function(s){ return 'لنختصره إلى '+s+' ثانية'; },okT:'شكراً لك، وصلت موافقتك',noT:'وصل طلبك، وسنلتزم بالإطار المتفق عليه',acc:'وافقت على الإضافة',dec:'طلبت الالتزام بالإطار المتفق عليه',of:' من ',cy:function(n){ return '+'+n+' مرحّلة'; },pull:'من باقتك هذا الشهر: ',none:'لا شيء بعد'}
    :{h:'Your package this month',over:'This one is past your package for this month, and counts at the extra unit price of ',xH:'An addition awaits your approval',xP:'This task goes beyond the scope we agreed on, so the following is added to this month\'s invoice:',
      ok:'Approve',no:'Keep to the agreed scope',noDur:function(s){ return 'Shorten it to '+s+' seconds'; },okT:'Thank you, your approval arrived',noT:'Noted. We will keep to the agreed scope',acc:'You approved the addition',dec:'You asked to keep to the agreed scope',of:' of ',cy:function(n){ return '+'+n+' carried over'; },pull:'From your package this month: ',none:'nothing yet'};
  function agOf(p){ return p&&p.in_pkg!==0&&DASH&&DASH.agreement||null; }
  var SGL=AR?'أعمال منفردة · خارج المشاريع':'One-off work · outside your projects';
  var SGK=AR?'خارج المشاريع':'Outside your projects';
  document.addEventListener('click',function(e){ var b=e.target.closest('[data-xd]'); if(!b) return; b.disabled=true;
    api('',{action:'extrasDecide',task:b.dataset.ref,decision:b.dataset.xd}).then(function(r){ if(r&&r.ok){ toast(b.dataset.xd==='accept'?AGT.okT:AGT.noT); task(b.dataset.ref); } else { b.disabled=false; toast(T.err); } }); });
  /* ---- the client's reports (1 Dec), the calm page's way: the latest in the one glass panel, its period and the report's own three
     numbers (works completed, versions delivered, on time); the earlier ones as rows. Each opens as a page they can save as PDF ---- */
  var RPW=AR?{p:'ما أنجزناه معاً، تقريراً بعد تقرير. افتح أي تقرير لتقرأه كاملاً أو تحفظه PDF.',none:'لم يصلك أي تقرير بعد',noneP:'يصلك أول تقرير على الموعد المتفق عليه مع الاستوديو، ويبقى هنا مع كل تقرير بعده',
      r:'تقرير',from:'من ',to:' إلى ',done:'عملاً اكتمل',vers:'نسخة سُلّمت',ontime:'في موعده',past:'التقارير السابقة',open:'افتح التقرير',
      w:function(n){ return n===1?'عمل واحد':n===2?'عملان':n<=10?n+' أعمال':n+' عملاً'; },v:function(n){ return n===1?'نسخة واحدة':n===2?'نسختان':n<=10?n+' نسخ':n+' نسخة'; }}
    :{p:'What we did together, report by report. Open any of them to read it in full or save it as a PDF.',none:'No report yet',noneP:'Your first report arrives on the rhythm agreed with the studio, and stays here with every report after it',
      r:'Report',from:'',to:' to ',done:'Works completed',vers:'Versions delivered',ontime:'On time',past:'Earlier reports',open:'Open the report',
      w:function(n){ return n===1?'1 work':n+' works'; },v:function(n){ return n===1?'1 version':n+' versions'; }};
  function reportsView(open){ loading();
    api('?view=reports').then(function(j){ if(!j.ok) return fail(j);
      var fd=function(d){ return new Date(d+'T12:00:00Z').toLocaleDateString(AR?'ar-u-nu-latn':'en-GB',{day:'numeric',month:'long'}); }, ttl=function(r){ return RPW.from+fd(r.from)+RPW.to+fd(r.to); };
      var nums=function(r){ return r.nums||{}; }, on=function(r){ var t=nums(r).ontime; return t==null?'—':t+'%'; }, prj=function(r){ return (r.projects||[]).map(function(x){ return '<bdi>'+esc(x)+'</bdi>'; }).join(AR?'، ':', '); };
      var R=j.reports, top=R[0];
      host.innerHTML='<div class="x x-col">'+xProjHead('reports')+'<p class="x-sub x-lead">'+RPW.p+'</p>'+(top?
        '<section class="wcard glass xr-hero"><span class="xb-k">LATEST REPORT</span><h3 class="xr-per">'+esc(ttl(top))+'</h3>'+
          '<div class="xr-nums"><div><b>'+(nums(top).done||0)+'</b><span>'+RPW.done+'</span></div><div><b>'+(nums(top).versions||0)+'</b><span>'+RPW.vers+'</span></div><div><b>'+on(top)+'</b><span>'+RPW.ontime+'</span></div></div>'+
          ((top.projects||[]).length?'<p class="xr-prj">'+prj(top)+'</p>':'')+
          '<button type="button" class="xr-go" data-rp="'+esc(top.id)+'" data-t="'+esc(ttl(top))+'" aria-label="'+esc(RPW.open+' · '+ttl(top))+'">'+iconPill('doc')+'</button></section>'+
        (R.length>1?'<h3 class="x-sec">'+RPW.past+'<b>'+(R.length-1)+'</b></h3>'+R.slice(1).map(function(r){
          return '<button type="button" class="x-row xr-row" data-rp="'+esc(r.id)+'" data-t="'+esc(ttl(r))+'"><span><span class="t"><span>'+esc(ttl(r))+'</span></span><span class="p">'+[RPW.w(nums(r).done||0),RPW.v(nums(r).versions||0),RPW.ontime+' '+on(r)].map(esc).join(' · ')+((r.projects||[]).length?' · '+prj(r):'')+'</span></span>'+openPill(RPW.open)+'</button>'; }).join(''):'')
        :calmPanel(RPW.none,RPW.noneP))+'</div>';
      host.querySelectorAll('[data-rp]').forEach(function(b){ b.onclick=function(){ docModal(API+'work?creportDoc='+encodeURIComponent(b.dataset.rp),RPW.r+' · '+b.dataset.t); }; });
      rise(); if(open){ var b=host.querySelector('[data-rp="'+open+'"]'); if(b) b.click(); } }); }
})();
