/* Scroll-reveal for .reveal elements (no dependencies). */
(function(){
  var els=[].slice.call(document.querySelectorAll(".reveal"));
  if(!els.length)return;
  document.documentElement.classList.add("js-reveal");
  if(!("IntersectionObserver" in window)){els.forEach(function(e){e.classList.add("in")});return}
  var io=new IntersectionObserver(function(en){en.forEach(function(x){if(x.isIntersecting){x.target.classList.add("in");io.unobserve(x.target)}})},{threshold:.12});
  els.forEach(function(e,i){e.style.transitionDelay=(i%3)*80+"ms";io.observe(e)});
})();
