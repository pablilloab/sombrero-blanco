(() => {
  'use strict';
  const form = document.getElementById('contact-form');
  const button = document.getElementById('contact-submit');
  const status = document.getElementById('contact-status');
  const preview = form.dataset.preview === 'true';
  const endpoint = form.dataset.endpoint;
  const sitekey = form.dataset.sitekey;
  let token = '', widget = null, sending = false;
  function setStatus(message, state = '') {
    status.textContent = message;
    status.dataset.state = state;
  }
  function refresh() { button.disabled = sending || (!preview && !token); }
  if (preview) {
    setStatus('Vista previa: no se envían mensajes ni se realiza ninguna conexión.');
    refresh();
  } else if (endpoint && sitekey && endpoint.startsWith('https://')) {
    setStatus('Cargando protección contra mensajes automatizados…');
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.onload = () => {
      try {
        widget = window.turnstile.render('#contact-challenge', {
          sitekey, action: 'contact', size: 'flexible',
          callback: value => { token = value; refresh(); setStatus(''); },
          'expired-callback': () => { token = ''; refresh(); setStatus('Verificación vencida. Reintentá.','error'); },
          'error-callback': () => { token = ''; refresh(); setStatus('No se pudo verificar. Podés contactarnos por correo.','error'); }
        });
      } catch { setStatus('No se pudo cargar la verificación. Usá el correo directo.','error'); }
    };
    script.onerror = () => setStatus('No se pudo cargar la verificación. Usá el correo directo.','error');
    document.head.append(script);
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (sending || !form.reportValidity()) return;
    const data = new FormData(form);
    const values = Object.fromEntries(['name','email','message'].map(key => [key, String(data.get(key) || '').trim()]));
    if (!values.name || values.message.length < 10) {
      setStatus('Completá el nombre y escribí al menos 10 caracteres.','error'); return;
    }
    if (preview) {
      setStatus('Simulación correcta. No se envió ningún correo.','success'); return;
    }
    if (!endpoint || !token) { setStatus('No se pudo verificar el formulario. Usá el correo directo.','error'); return; }
    sending = true; refresh(); setStatus('Enviando consulta…');
    try {
      const response = await fetch(endpoint, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({...values,token}), signal:AbortSignal.timeout(15000)});
      const result = await response.json();
      if (!response.ok || result.ok !== true) throw new Error('send');
      form.reset();
      setStatus('¡Gracias! Tu consulta fue recibida para su envío.','success');
    } catch {
      setStatus('No pudimos confirmar el envío. Reintentá o escribinos directamente por correo.','error');
    } finally {
      sending=false; token=''; if(widget!==null) window.turnstile.reset(widget); refresh();
    }
  });
})();
