// The Eyeblink Digital wing (/digital, 2 Dec): five glass layers beside their words. On a computer the stage is sticky: the layers
// open while their words are read and light the one in the middle of the screen. On a phone the stage sits above a row of five
// cards: it opens while the cards are on the screen, and the card in the middle of the row is the one lit. This only sets a class and a
// number on the stage; the movement is CSS (transform transitions). The words are drawn by render.js, again when the panel's
// arrive (eb:content), so it watches them anew each time.
(function(){
  var st=document.querySelector('.dw-stage'); if(!st||!('IntersectionObserver' in window)) return;
  var phone=matchMedia('(max-width:760px)'), top=st.closest('.dw-top'), obs=[];
  if(top) top.classList.add('live');   // from here the words out of the reader's sight may go quiet
  function light(items){ var on=items.findIndex(function(li){ return li.classList.contains('on'); });
    if(on>=0) st.dataset.on=on; else delete st.dataset.on; return on; }
  function bind(){
    obs.forEach(function(o){ o.disconnect(); }); obs=[];
    var intro=document.querySelector('.dw-intro'), row=document.querySelector('.dw-flow'), items=[].slice.call(document.querySelectorAll('.dw-ly')), cards=items.concat(intro?[intro]:[]);
    cards.forEach(function(el){ el.classList.remove('on'); });
    if(phone.matches){
      // the row holds the intro card then the five layers: the intro lights none, a layer lights its own
      // the layers open when their words come up on the screen (the stack itself already shows in the first screen, closed)
      var a=new IntersectionObserver(function(es){ es.forEach(function(e){ st.classList.toggle('open',e.isIntersecting); }); },{threshold:.3});
      var b=new IntersectionObserver(function(es){ es.forEach(function(e){ e.target.classList.toggle('on',e.isIntersecting); }); light(items); },{root:row,threshold:.6});
      a.observe(row); cards.forEach(function(el){ b.observe(el); }); obs=[a,b];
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
