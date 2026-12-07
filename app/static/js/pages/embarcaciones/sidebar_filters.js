document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.region-tag').forEach(tag => {
      tag.addEventListener('click', () => {
        tag.classList.toggle('selected');
      });
    });
  });
  