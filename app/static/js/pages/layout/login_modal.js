document.addEventListener('DOMContentLoaded', () => {
  // Verificar si acabamos de hacer login para evitar reapertura del modal
  const justLoggedIn = sessionStorage.getItem('justLoggedIn');
  const loginTimestamp = sessionStorage.getItem('loginTimestamp');
  const now = Date.now();
  
  // Si el login fue hace menos de 5 segundos, bloquear modal
  if (justLoggedIn || (loginTimestamp && (now - parseInt(loginTimestamp)) < 5000)) {
    sessionStorage.removeItem('justLoggedIn');
    console.log('✅ User just logged in - preventing modal behavior');
    
    // Bloquear temporalmente cualquier intento de mostrar el modal
    window.loginModalBlocked = true;
    
    // Extender el bloqueo si es muy reciente
    const blockTime = loginTimestamp ? Math.max(3000 - (now - parseInt(loginTimestamp)), 1000) : 3000;
    setTimeout(() => {
      window.loginModalBlocked = false;
      sessionStorage.removeItem('loginTimestamp');
    }, blockTime);
    
    return; // No ejecutar lógica de modal si acabamos de loguearnos
  }

  const modal = document.getElementById('auth-modal');
  const openBtn = document.getElementById('open-login');

  // Proteger el modal de aperturas no deseadas
  const originalShowModal = () => {
    if (window.loginModalBlocked) {
      console.log('🛡️ Modal opening blocked - user just logged in');
      return;
    }
    modal.classList.remove('hidden');
    toggleAuthMode('login');
  };

  // Override cualquier función global que pueda abrir el modal
  window.showLoginModal = originalShowModal;
  window.openLoginModal = originalShowModal;

  // Secciones
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const title = document.getElementById('auth-title');

  // Botones
  const loginBtn = document.getElementById('login-submit');
  const registerBtn = document.getElementById('register-submit');

  // Errores
  const loginError = document.getElementById('login-error');
  const registerError = document.getElementById('register-error');

  // Mostrar modal con protección
  if (openBtn) {
    openBtn.addEventListener('click', () => {
      if (window.loginModalBlocked) {
        console.log('🛡️ Modal opening blocked via button - user just logged in');
        return;
      }
      console.log('📱 Modal opened via button click');
      modal.classList.remove('hidden');
      toggleAuthMode('login');
    });
  }

  // Interceptar cambios en el modal para detectar aperturas no deseadas
  if (modal) {
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.attributeName === 'class') {
          const isHidden = modal.classList.contains('hidden');
          if (!isHidden && window.loginModalBlocked) {
            console.log('🚨 MODAL FORCED OPEN - Blocking and closing immediately');
            console.trace('Stack trace of forced opening:');
            modal.classList.add('hidden');
          } else if (!isHidden && !window.loginModalBlocked) {
            console.log('📱 Modal opened normally');
          }
        }
      });
    });
    
    observer.observe(modal, { attributes: true, attributeFilter: ['class'] });
  }

  // Cerrar al hacer clic fuera del modal
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      modal.classList.add('hidden');
    }
  });

  async function cargarEmpresas() {
    const selectEmpresa = document.getElementById('register-company');
    if (!selectEmpresa) return;
  
    selectEmpresa.innerHTML = '<option value="">Cargando empresas...</option>';
  
    try {
      const res = await fetch('/ajax-empresas/');
      if (!res.ok) throw new Error('Error al cargar empresas');
  
      const empresas = await res.json();
      selectEmpresa.innerHTML = '<option value="">Selecciona una empresa</option>';
  
      empresas.forEach(emp => {
        const option = document.createElement('option');
        option.value = emp.id;
        option.textContent = emp.name;
        selectEmpresa.appendChild(option);
      });
    } catch (error) {
      console.error('Error al cargar empresas:', error);
      selectEmpresa.innerHTML = '<option value="">No se pudieron cargar</option>';
    }
  }
  

  // Cambio de modo login/registro
  window.toggleAuthMode = function(mode) {
    if (mode === 'register') {
      loginForm.classList.add('hidden');
      registerForm.classList.remove('hidden');
      title.textContent = 'Crear cuenta';

      cargarEmpresas();
    } else {
      registerForm.classList.add('hidden');
      loginForm.classList.remove('hidden');
      title.textContent = 'Iniciar sesión';
    }
    loginError?.classList.add('hidden');
    registerError?.classList.add('hidden');
  }

  // Función para manejar el login
  async function handleLogin() {
    const username = document.getElementById('login-username').value;
    const password = document.getElementById('login-password').value;

    // Validar campos
    if (!username || !password) {
      loginError.textContent = 'Por favor, completa todos los campos';
      loginError.classList.remove('hidden');
      return;
    }

    // Referencias visuales
    const btnText = loginBtn.querySelector('.btn-text');
    const btnSpinner = loginBtn.querySelector('.btn-spinner');
    btnText.textContent = 'Entrando...';
    btnSpinner.classList.remove('hidden');
    loginBtn.disabled = true;
    
    // Ocultar errores previos
    loginError.classList.add('hidden');

    try {
      const res = await fetch(window.ajaxLoginUrl, {
        method: "POST",
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': getCookie('csrftoken')
        },
        body: JSON.stringify({ username, password })
      });

      if (res.ok) {
        const data = await res.json();
        console.log('Login successful:', data);
        
        // 1. Marcar inmediatamente el bloqueo
        window.loginModalBlocked = true;
        sessionStorage.setItem('justLoggedIn', 'true');
        sessionStorage.setItem('loginTimestamp', Date.now().toString());
        
        // 2. Ocultar el modal inmediatamente
        modal.classList.add('hidden');
        
        // 3. Deshabilitar todos los event listeners temporalmente
        const tempHandler = (e) => {
          e.preventDefault();
          e.stopPropagation();
          console.log('🛡️ Event blocked during login process');
        };
        
        document.addEventListener('click', tempHandler, true);
        document.addEventListener('keydown', tempHandler, true);
        
        // 4. Delay más largo antes de recargar
        setTimeout(() => {
          document.removeEventListener('click', tempHandler, true);
          document.removeEventListener('keydown', tempHandler, true);
          window.location.reload();
        }, 500);

      } else {
        // Manejar errores del servidor
        const errorData = await res.json().catch(() => ({ error: 'Error de servidor' }));
        console.error('Login failed:', errorData);
        
        loginError.textContent = errorData.error || 'Credenciales incorrectas';
        loginError.classList.remove('hidden');
        
        // Restaurar botón
        btnText.textContent = 'Entrar';
        btnSpinner.classList.add('hidden');
        loginBtn.disabled = false;
      }
      
    } catch (error) {
      console.error('Login error:', error);
      
      loginError.textContent = 'Error de conexión. Intenta nuevamente.';
      loginError.classList.remove('hidden');
      
      // Restaurar botón
      btnText.textContent = 'Entrar';
      btnSpinner.classList.add('hidden');
      loginBtn.disabled = false;
    }
  }

  // Login AJAX - Click en botón
  loginBtn?.addEventListener('click', async (e) => {
    e.preventDefault();
    await handleLogin();
  });

  // Login AJAX - Enter en campos de entrada
  const loginUsernameField = document.getElementById('login-username');
  const loginPasswordField = document.getElementById('login-password');
  
  [loginUsernameField, loginPasswordField].forEach(field => {
    field?.addEventListener('keypress', async (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        await handleLogin();
      }
    });
  });

  // Función para manejar el registro
  async function handleRegister() {
    const data = {
      username: document.getElementById('register-username').value,
      name: document.getElementById('register-name').value,
      password: document.getElementById('register-password').value,
      role: document.getElementById('register-role').value,
      company_id: document.getElementById('register-company').value
    };

    // Validar campos básicos
    if (!data.username || !data.name || !data.password || !data.role || !data.company_id) {
      registerError.textContent = 'Por favor, completa todos los campos';
      registerError.classList.remove('hidden');
      return;
    }

    const btnText = registerBtn.querySelector('.btn-text');
    const btnSpinner = registerBtn.querySelector('.btn-spinner');
    btnText.textContent = 'Registrando...';
    btnSpinner.classList.remove('hidden');
    registerBtn.disabled = true;
    
    // Ocultar errores previos
    registerError.classList.add('hidden');

    try {
      const res = await fetch(window.ajaxRegisterUrl, {
        method: "POST",
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': getCookie('csrftoken')
        },
        body: JSON.stringify(data)
      });

      if (res.ok) {
        const responseData = await res.json();
        console.log('Register successful:', responseData);
        
        // 1. Primero ocultar el modal
        modal.classList.add('hidden');
        
        // 2. Marcar que el usuario está autenticado
        sessionStorage.setItem('justLoggedIn', 'true');
        
        // 3. Pequeño delay antes de recargar
        setTimeout(() => {
          window.location.reload();
        }, 300);

      } else {
        // Manejar errores del servidor
        const errorData = await res.json().catch(() => ({ error: 'Error de servidor' }));
        console.error('Register failed:', errorData);
        
        registerError.textContent = errorData.error || 'Error al crear la cuenta';
        registerError.classList.remove('hidden');
        
        // Restaurar botón
        btnText.textContent = 'Crear cuenta';
        btnSpinner.classList.add('hidden');
        registerBtn.disabled = false;
      }
      
    } catch (error) {
      console.error('Register error:', error);
      
      registerError.textContent = 'Error de conexión. Intenta nuevamente.';
      registerError.classList.remove('hidden');
      
      // Restaurar botón
      btnText.textContent = 'Crear cuenta';
      btnSpinner.classList.add('hidden');
      registerBtn.disabled = false;
    }
  }

  // Registro AJAX - Click en botón
  registerBtn?.addEventListener('click', async (e) => {
    e.preventDefault();
    await handleRegister();
  });

  // Registro AJAX - Enter en campos de entrada
  const registerFields = [
    'register-username',
    'register-name', 
    'register-password',
    'register-role',
    'register-company'
  ];
  
  registerFields.forEach(fieldId => {
    const field = document.getElementById(fieldId);
    field?.addEventListener('keypress', async (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        await handleRegister();
      }
    });
  });

  // CSRF helper
  function getCookie(name) {
    let cookieValue = null;
    if (document.cookie && document.cookie !== '') {
      const cookies = document.cookie.split(';');
      for (let i = 0; i < cookies.length; i++) {
        const cookie = cookies[i].trim();
        if (cookie.substring(0, name.length + 1) === (name + '=')) {
          cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
          break;
        }
      }
    }
    return cookieValue;
  }
});
