/* arranque.js — activa .js antes del primer pintado con rescate a 4 s. */
(function () {
  var d = document.documentElement;
  d.classList.remove('no-js');
  d.classList.add('js');
  window.__rescate = setTimeout(function () { d.classList.remove('js'); }, 4000);
})();
