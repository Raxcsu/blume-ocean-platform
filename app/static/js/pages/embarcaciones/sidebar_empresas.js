class EmpresasCarousel {
  constructor() {
    this.trackContainer = document.querySelector('.carousel-track-container');
    this.track = document.getElementById('carousel-track');
    this.prevBtn = document.querySelector('.btn-prev');
    this.nextBtn = document.querySelector('.btn-next');
    this.searchInput = document.getElementById('search-empresa');
    this.detallesContainer = document.getElementById('empresa-detalles');

    // Variables para drag
    this.isDragging = false;
    this.startX = 0;
    this.scrollLeft = 0;

    // Guardamos la data actual filtrada
    this.currentEmpresas = [];

    this.init();
  }

  init() {
    this.renderEmpresas(EMPRESAS_DATA);
    this.addEventListeners();
  }

  addEventListeners() {
    // Flechas
    this.prevBtn.addEventListener('click', () => this.navigate('prev'));
    this.nextBtn.addEventListener('click', () => this.navigate('next'));

    // Búsqueda
    this.searchInput.addEventListener('input', this.debounce(e => this.handleSearch(e), 300));

    // Drag / Scroll
    this.addDragListeners();

    // Scroll -> Mostrar/ocultar flechas
    this.trackContainer.addEventListener('scroll', () => this.updateButtons());
    window.addEventListener('resize', () => this.updateButtons());
  }

  /* ====================
     LÓGICA DE DRAG
  ==================== */
  addDragListeners() {
    const handleDrag = (e) => {
      e.preventDefault(); 
      const clientX = e.type.includes('touch')
        ? e.touches[0].clientX
        : e.clientX;

      switch (e.type) {
        case 'mousedown':
        case 'touchstart':
          this.isDragging = true;
          this.startX = clientX - this.trackContainer.offsetLeft;
          this.scrollLeft = this.trackContainer.scrollLeft;
          this.track.classList.add('dragging');
          break;

        case 'mousemove':
        case 'touchmove':
          if (!this.isDragging) return;
          const x = clientX - this.trackContainer.offsetLeft;
          const walk = (x - this.startX) * 2; // factor de velocidad
          this.trackContainer.scrollLeft = this.scrollLeft - walk;
          break;

        case 'mouseleave':
        case 'mouseup':
        case 'touchend':
          this.isDragging = false;
          this.track.classList.remove('dragging');
          break;
      }
    };

    // Escuchas de mouse
    this.trackContainer.addEventListener('mousedown', handleDrag, { passive: false });
    this.trackContainer.addEventListener('mousemove', handleDrag, { passive: false });
    this.trackContainer.addEventListener('mouseup', handleDrag);
    this.trackContainer.addEventListener('mouseleave', handleDrag);

    // Escuchas de touch
    this.trackContainer.addEventListener('touchstart', handleDrag, { passive: false });
    this.trackContainer.addEventListener('touchmove', handleDrag, { passive: false });
    this.trackContainer.addEventListener('touchend', handleDrag);
  }

  /* ====================
     CREACIÓN DE TARJETAS
  ==================== */
  renderEmpresas(empresas) {
    this.currentEmpresas = [...empresas];
    this.track.innerHTML = empresas
      .map(empresa => `
        <div class="empresa-card">
          <div class="empresa-header">
            <div class="avatar" style="background: ${empresa.color}">
              ${empresa.nombre.charAt(0).toUpperCase()}
            </div>
            <div>
              <h3>${empresa.nombre}</h3>
              <small>${empresa.sector || 'Sin sector'}</small>
            </div>
          </div>
        </div>
      `)
      .join('');

    // Attach listeners
    this.attachCardListeners();
    // Reset scroll al renderizar
    this.trackContainer.scrollLeft = 0;
    this.updateButtons();
  }

  attachCardListeners() {
    const cards = this.track.querySelectorAll('.empresa-card');
    cards.forEach((card) => {
      const empresaNombre = card.querySelector('h3')?.textContent?.trim();
      const empresa = this.currentEmpresas.find(e => e.nombre === empresaNombre);

      if (!empresa) return;

      card.addEventListener('click', () => this.handleCardClick(card, empresa));
    });
  }

  handleCardClick(card, empresa) {
    // Remover clase active de todas
    this.track.querySelectorAll('.empresa-card').forEach(c => c.classList.remove('active'));
    // Añadir a la clickeada
    card.classList.add('active');
    this.showEmpresaDetails(empresa);
  }

  /* ====================
     MOSTRAR DETALLES
  ==================== */
  showEmpresaDetails(empresa) {
    // De ejemplo, generamos HTML para detalles:
    this.detallesContainer.innerHTML = `
      <div class="detalles-content active">
        <div class="empresa-info-header">
          <div class="avatar-lg" style="background:${empresa.color}">
            ${empresa.nombre.charAt(0)}
          </div>
          <div class="empresa-info-titulo">
            <h2>${empresa.nombre}</h2>
            <div class="empresa-meta">
              <span class="sector-badge">${empresa.sector || 'General'}</span>
            </div>
          </div>
        </div>
        <div class="empresa-info-body">
          <div class="detalle-seccion">
            <h4>Descripción</h4>
            <p class="empresa-desc">Aquí descripción ejemplo</p>
          </div>
        </div>
      </div>
    `;
  }

  /* ====================
     NAVEGACIÓN FLECHAS
  ==================== */
  navigate(direction) {
    const scrollAmount = this.trackContainer.clientWidth * 0.8; 
    // Se puede cambiar a un cardWidth * #tarjetasVisibles

    if (direction === 'next') {
      this.trackContainer.scrollLeft += scrollAmount;
    } else {
      this.trackContainer.scrollLeft -= scrollAmount;
    }
  }

  updateButtons() {
    const scrollLeft = this.trackContainer.scrollLeft;
    const maxScrollLeft = this.trackContainer.scrollWidth - this.trackContainer.clientWidth;

    // Deshabilita el botón "prev" si no hay nada a la izquierda
    if (scrollLeft <= 0) {
      this.prevBtn.classList.add('disabled');
    } else {
      this.prevBtn.classList.remove('disabled');
    }

    // Deshabilita el botón "next" si no hay nada a la derecha
    if (scrollLeft >= maxScrollLeft - 2) {
      this.nextBtn.classList.add('disabled');
    } else {
      this.nextBtn.classList.remove('disabled');
    }
  }

  /* ====================
     BÚSQUEDA
  ==================== */
  handleSearch(e) {
    const query = e.target.value.toLowerCase();
    const filtered = EMPRESAS_DATA.filter(emp =>
      emp.nombre.toLowerCase().includes(query) ||
      (emp.sector && emp.sector.toLowerCase().includes(query))
    );
    this.renderEmpresas(filtered);
  }

  /* ====================
     UTILIDAD: DEBOUNCE
  ==================== */
  debounce(func, wait) {
    let timeout;
    return (...args) => {
      clearTimeout(timeout);
      timeout = setTimeout(() => func.apply(this, args), wait);
    };
  }
}

// Inicializar
document.addEventListener("DOMContentLoaded", () => {
  new EmpresasCarousel();
});