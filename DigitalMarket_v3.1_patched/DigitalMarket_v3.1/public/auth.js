async function doRegister(name,email,password){
  const res = await fetch('/api/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,email,password})});
  return res.json();
}
async function doLogin(email,password){
  const res = await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password})});
  return res.json();
}
function setCurrentUser(user){ localStorage.setItem('dm_user', JSON.stringify(user)); }
function getCurrentUser(){ try { return JSON.parse(localStorage.getItem('dm_user')); } catch(e){ return null; } }
function logoutUser(){ localStorage.removeItem('dm_user'); }
if (document.getElementById('btn-do-register')){
  document.getElementById('btn-do-register').addEventListener('click', async ()=>{
    const name = document.getElementById('reg-name').value;
    const email = document.getElementById('reg-email').value;
    const password = document.getElementById('reg-password').value;
    const msg = document.getElementById('auth-msg');
    msg.style.color='green';
    const data = await doRegister(name,email,password);
    if (data.ok){ setCurrentUser(data.user); msg.textContent='Cuenta creada. Redirigiendo...'; setTimeout(()=>location.href='/',800); }
    else { msg.style.color='red'; msg.textContent = data.error || 'Error al crear cuenta'; }
  });
}
if (document.getElementById('btn-do-login')){
  document.getElementById('btn-do-login').addEventListener('click', async ()=>{
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    const msg = document.getElementById('auth-msg');
    msg.style.color='green';
    const data = await doLogin(email,password);
    if (data.ok){ setCurrentUser(data.user); msg.textContent='Acceso correcto. Redirigiendo...'; setTimeout(()=>location.href='/',600); }
    else { msg.style.color='red'; msg.textContent = data.error || 'Error al iniciar sesión'; }
  });
}
