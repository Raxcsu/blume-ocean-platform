document.addEventListener('DOMContentLoaded', () => {
    const trigger = document.getElementById('user-dropdown-trigger');
    const menu = document.getElementById('user-dropdown');

    if (trigger && menu) {
    trigger.addEventListener('click', () => {
        menu.classList.toggle('hidden');
    });

    document.addEventListener('click', (e) => {
        if (!trigger.contains(e.target) && !menu.contains(e.target)) {
        menu.classList.add('hidden');
        }
    });
    }
  });
  