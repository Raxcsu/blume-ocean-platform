document.addEventListener('DOMContentLoaded', () => {
    const swiper = new Swiper('.swiper', {
      loop: true,
      centeredSlides: true,
      slidesPerView: 'auto',
      spaceBetween: 30,
      autoplay: {
        delay: 3000, // cada 3s
        disableOnInteraction: false, // sigue después de clic o swipe
      },
      effect: 'coverflow',
      coverflowEffect: {
        rotate: 0,
        stretch: 0,
        depth: 120,
        modifier: 2,
        slideShadows: false,
      },
      grabCursor: true,
      speed: 800,
    });
  });
  