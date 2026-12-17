const field = document.querySelector('output');
field.value = 'started';
fetch('/demo.json?v=2').then(r => r.json()).then(v => { field.value = v.label; });
