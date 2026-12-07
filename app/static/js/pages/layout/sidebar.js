document.addEventListener('DOMContentLoaded', () => {
    const sidebar = document.getElementById('sidebar');
    const toggleBtn = document.getElementById('sidebar-toggle');
    const toggleIcon = document.getElementById('toggle-icon');

    // Cargar estado previo si existe
    const isCollapsed = localStorage.getItem('sidebarCollapsed') === 'true';
    if (isCollapsed) {
        sidebar.classList.add('collapsed');
        toggleIcon.classList.remove('fa-chevron-left');
        toggleIcon.classList.add('fa-chevron-right');
    }

    toggleBtn.addEventListener('click', () => {
        sidebar.classList.toggle('collapsed');
        const isCollapsed = sidebar.classList.contains('collapsed');

        // Actualizar el icono
        if (isCollapsed) {
            toggleIcon.classList.remove('fa-chevron-left');
            toggleIcon.classList.add('fa-chevron-right');
        } else {
            toggleIcon.classList.remove('fa-chevron-right');
            toggleIcon.classList.add('fa-chevron-left');
        }

        // Guardar estado en localStorage
        localStorage.setItem('sidebarCollapsed', isCollapsed);

        // Forzar redimensionamiento del mapa si existe
        setTimeout(() => {
            if (window.dron_map && typeof window.dron_map.resize === 'function') {
                window.dron_map.resize();
            }
        }, 300); // pequeño delay para que el layout se haya ajustado
    });


});