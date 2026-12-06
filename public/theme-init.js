try {
  var saved = localStorage.getItem('color-scheme');
  if (saved === 'light' || saved === 'dark') {
    document.querySelector('meta[name="color-scheme"]').content = saved;
  }
} catch (e) {}
