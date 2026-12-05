// The Eyeblink Digital wing (/digital, 2 Dec): five glass layers beside their words. On a computer the stage is sticky: the layers
// open while their words are read and light the one in the middle of the screen. On a phone the stack opens in its own screen and
// the five layers below it are a deck of cards that settle on each other as they are read (6 Dec). This sets classes, a number on the
// stage and, on a phone, a slight scale on the covered cards; the movement is CSS (transform transitions). The words are drawn by render.js, again when the panel's
// arrive (eb:content), so it watches them anew each time.
(function(){
  var st=document.querySelector('.dw-stage'); if(!st||!('IntersectionObserver' in window)) return;
  var phone=matchMedia('(max-width:760px)'), top=st.closest('.dw-top'), obs=[];
  if(top) top.classList.add('live');   // from here the words out of the reader's sight may go quiet
  function light(items){ var on=items.findIndex(function(li){ return li.classList.contains('on'); });
    if(on>=0) st.dataset.on=on; else delete st.dataset.on; return on; }
  function bind(){
    obs.forEach(function(o){ o.disconnect(); }); obs=[];
    var intro=document.querySelector('.dw-intro'), items=[].slice.call(document.querySelectorAll('.dw-ly')), cards=items.concat(intro?[intro]:[]);
    cards.forEach(function(el){ el.classList.remove('on'); });
    if(phone.matches){
      // the stack opens while it is on the screen; below it the five layers are a deck (6 Dec): each card sticks a strip lower than
      // the one before, the next settles on it, and its words fade under the new card. The card being read is the one lit.
      // the stack shows closed in the first screen and opens once the reader moves down, until the deck has passed
      var flow=document.querySelector('.dw-flow'), pins=[], was=items.map(function(){ return ''; }), raf=0;
      // a card stops on its strip unless that would hide its end under the bottom bar (a short phone): then it stops higher, its end in
      // sight, and the cards before it stop no lower than it does, so no card ever slides over one that sits higher
      var fit=function(){ var dock=document.querySelector('nav.dock'), floor=(dock?dock.getBoundingClientRect().top:innerHeight)-8;
        items.forEach(function(li){ li.style.top=''; });
        var css=items.map(function(li){ return parseFloat(getComputedStyle(li).top)||0; }), k;
        pins=items.map(function(li,k){ return Math.min(css[k],Math.round(floor-li.offsetHeight)); });
        for(k=pins.length-2;k>=0;k--) pins[k]=Math.min(pins[k],pins[k+1]);
        pins=pins.map(function(p,k){ p=Math.max(p,css[0]); if(p!==css[k]) items[k].style.top=p+'px'; return p; }); };
      fit(); if(document.fonts&&document.fonts.ready) document.fonts.ready.then(function(){ fit(); onScroll(); });
      var deck=function(){ raf=0; var tops=items.map(function(li){ return li.getBoundingClientRect().top; }), on=-1;
        st.classList.toggle('open',scrollY>24&&!!flow&&flow.getBoundingClientRect().bottom>0);
        items.forEach(function(li,k){ var under=k<items.length-1&&tops[k+1]<tops[k]+150, covered=0, tf;
          for(var j=k+1;j<items.length;j++) if(tops[j]<=pins[j]+1) covered++;
          tf=covered?'scale('+(1-covered*.025)+')':''; if(tf!==was[k]){ li.style.transform=tf; was[k]=tf; }
          li.classList.toggle('under',under); if(tops[k]<innerHeight*.55&&!under) on=k; });
        items.forEach(function(li,k){ li.classList.toggle('on',k===on); }); light(items); };
      var onScroll=function(){ if(!raf) raf=requestAnimationFrame(deck); };
      var onResize=function(){ fit(); onScroll(); };
      addEventListener('scroll',onScroll,{passive:true}); addEventListener('resize',onResize); deck();
      obs=[{disconnect:function(){ removeEventListener('scroll',onScroll); removeEventListener('resize',onResize); items.forEach(function(li){ li.style.transform=''; li.style.top=''; li.classList.remove('under'); }); }}];
    } else {
      // the band where a reader's eyes are, the middle of the screen
      var c=new IntersectionObserver(function(es){
        es.forEach(function(e){ e.target.classList.toggle('on',e.isIntersecting); });
        var on=light(items); st.classList.toggle('open',on>=0||!!(intro&&intro.classList.contains('on')));
      },{rootMargin:'-44% 0px -44% 0px'});
      items.concat(intro?[intro]:[]).forEach(function(el){ c.observe(el); }); obs=[c];
    }
  }
  bind();
  document.addEventListener('eb:content',bind);
  if(phone.addEventListener) phone.addEventListener('change',bind);
})();
