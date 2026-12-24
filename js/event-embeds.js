// Keep the original iframe markup available without JavaScript. With JS,
// observe the sized wrapper so off-screen players and maps don't start early.
(function () {
  'use strict';
  function mount(wrapper) {
    var markup = wrapper.querySelector('noscript.deferred-embed');
    var template = document.createElement('template');
    template.innerHTML = markup.textContent;
    markup.replaceWith(template.content.querySelector('iframe'));
  }

  var observer = 'IntersectionObserver' in window && new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      observer.unobserve(entry.target);
      mount(entry.target);
    });
  }, { rootMargin: '200px 0px' });

  document.querySelectorAll('noscript.deferred-embed').forEach(function (markup) {
    var wrapper = markup.parentElement;
    if (observer) observer.observe(wrapper);
    else mount(wrapper);
  });
})();
