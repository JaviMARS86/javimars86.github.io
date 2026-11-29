/* English by default, Spanish with ?lang=es (shared with the rest of the site). Elements carry their Spanish in data-es. */
(function(){
  const q = new URLSearchParams(location.search).get('lang');
  let lang = 'en'; try { lang = q === 'es' || q === 'en' ? q : (localStorage.getItem('lang') === 'es' ? 'es' : 'en'); if (q) localStorage.setItem('lang', q); } catch(e){}
  const orig = new Map(), titleEn = document.title, titleEs = document.documentElement.dataset.titleEs || titleEn;
  function apply(){ document.documentElement.lang = lang; document.title = lang === 'es' ? titleEs : titleEn;
    for (const el of document.querySelectorAll('[data-es]')){ if (!orig.has(el)) orig.set(el, el.innerHTML); el.innerHTML = lang === 'es' ? el.dataset.es : orig.get(el); }
    const b = document.getElementById('lang'); if (b) b.textContent = lang === 'es' ? 'EN' : 'ES';
    for (const a of document.querySelectorAll('a[data-site]')) a.href = a.getAttribute('data-site') + '?lang=' + lang; }
  const b = document.getElementById('lang'); if (b) b.onclick = () => { lang = lang === 'es' ? 'en' : 'es'; try { localStorage.setItem('lang', lang); } catch(e){} apply(); };
  apply();
})();
