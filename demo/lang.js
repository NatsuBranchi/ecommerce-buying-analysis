// Language of the case pages, set before anything is drawn. Same rule and same memory as the home (src/i18n/lang.ts): ?lang=it, else the last choice.
{ const K = 'nlab-lang', q = new URLSearchParams(location.search).get('lang'); let k = q;
  try { if (q) localStorage.setItem(K, q === 'it' ? 'it' : 'en'); else k = localStorage.getItem(K); } catch { /* private window */ }
  window.IT = k === 'it'; window.T = (en, it) => (IT ? it : en); document.documentElement.lang = IT ? 'it' : 'en';
  if (IT) document.documentElement.classList.add('wait'); }
