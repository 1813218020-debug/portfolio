const artwork = document.querySelector('.judgment-art');
const activationThreshold = .55;

new IntersectionObserver(([entry]) => {
  artwork.classList.toggle('is-developing', entry.intersectionRatio >= activationThreshold);
}, { threshold: activationThreshold }).observe(artwork);
