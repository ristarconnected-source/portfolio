const mobileMenu = document.querySelector('#mobile-menu');
const mobileLayout = matchMedia('(max-width: 720px)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let closingMenu = false;
let menuSlide;

document.querySelector('.mobile-menu-toggle').addEventListener('click', () => {
  mobileMenu.showModal();
  if (!reducedMotion.matches) {
    menuSlide = mobileMenu.animate([
      { transform: 'translateY(-100%)' },
      { transform: 'translateY(0)' }
    ], { duration: 480, easing: 'cubic-bezier(.45, 0, .35, 1)' });
  }
});

async function closeMenu() {
  if (closingMenu || !mobileMenu.open) return;
  closingMenu = true;
  if (menuSlide && mobileLayout.matches && !reducedMotion.matches) {
    menuSlide.reverse();
    await menuSlide.finished.catch(() => {});
  }
  menuSlide?.cancel();
  menuSlide = undefined;
  mobileMenu.close();
  closingMenu = false;
}

mobileMenu.addEventListener('click', async (event) => {
  const sectionLink = event.target.closest('nav a[href^="#"]');
  if (sectionLink) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (closingMenu) return;
    await closeMenu();
    location.assign(sectionLink.href);
    return;
  }
  if (event.target.closest('a, .mobile-menu-close')) closeMenu();
});

mobileMenu.addEventListener('cancel', (event) => {
  event.preventDefault();
  closeMenu();
});

document.querySelector('.footer__top').addEventListener('click', (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  document.querySelector('.header__logo').focus({ preventScroll: true });
  document.getElementById('top').scrollIntoView({
    block: 'start',
    behavior: reducedMotion.matches ? 'instant' : 'smooth'
  });
});

const track = document.querySelector('.flavors__track');
const cards = [...track.children];
let pendingSteps = 0;
let sliding = false;

async function slide(step) {
  const edge = step > 0 ? track.firstElementChild : track.lastElementChild;
  const copy = edge.cloneNode(true);
  copy.setAttribute('aria-hidden', 'true');
  if (step > 0) track.append(copy);
  else track.prepend(copy);

  const distance = track.children[1].offsetLeft - track.children[0].offsetLeft;
  const shifted = 'translateX(-' + distance + 'px)';
  const frames = step > 0 ? ['none', shifted] : [shifted, 'none'];
  const movement = track.animate(frames.map(transform => ({ transform })), {
    duration: reducedMotion.matches ? 0 : 360,
    easing: 'ease-in-out'
  });
  await movement.finished.catch(() => {});
  copy.remove();
  if (step > 0) track.append(edge);
  else track.prepend(edge);
}

document.querySelectorAll('[data-flavor-step]').forEach(button => {
  button.addEventListener('click', async () => {
    pendingSteps += Number(button.dataset.flavorStep);
    if (sliding) return;
    sliding = true;
    while (pendingSteps && !mobileLayout.matches) {
      const step = Math.sign(pendingSteps);
      pendingSteps -= step;
      await slide(step);
    }
    sliding = false;
    if (mobileLayout.matches) track.replaceChildren(...cards);
  });
});

mobileLayout.addEventListener('change', () => {
  if (!mobileLayout.matches && mobileMenu.open) closeMenu();
  pendingSteps = 0;
  if (mobileLayout.matches && !sliding) track.replaceChildren(...cards);
});

function setupScrollReveals() {
  if (reducedMotion.matches || !('IntersectionObserver' in window)) return;

  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.dataset.reveal = 'running';
      observer.unobserve(target);
    }
  }, { threshold: 0.06 });

  const sequences = [
    ['#flavors-title', '.flavors__intro', '.flavors__viewport'],
    ['#benefits-title', '.benefit--one', '.benefit--two', '.benefit--three', '.benefit--four', '.benefit--five'],
    ['#about-title', '.about__copy p', '.about .cta'],
    ['#partners-title', '.partners__track'],
    ['#subscribe-title', '.subscribe__copy p', '.cta--telegram']
  ];

  for (const sequence of sequences) {
    let previousTop = -Infinity;
    let delay = 0;
    for (const selector of sequence) {
      const element = document.querySelector(selector);
      const bounds = element.getBoundingClientRect();
      if (!bounds.width || bounds.bottom <= 0) continue;

      // Stagger elements that enter together, including cards in the same row.
      delay = bounds.top - previousTop < 210 ? Math.min(delay + 85, 255) : 0;
      previousTop = bounds.top;

      element.style.setProperty('--reveal-delay', delay + 'ms');
      element.dataset.reveal = 'pending';
      observer.observe(element);
    }
  }

  reducedMotion.addEventListener('change', () => {
    if (!reducedMotion.matches) return;
    observer.disconnect();
    document.querySelectorAll('[data-reveal]').forEach(element => {
      delete element.dataset.reveal;
    });
  });
}

setupScrollReveals();

function setupSprayAnimation() {
  const spray = document.querySelector('.benefits__spray');
  if (reducedMotion.matches || !('IntersectionObserver' in window)) return;

  const image = spray.querySelector('img');
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) return;
  canvas.setAttribute('aria-hidden', 'true');
  spray.append(canvas);
  spray.dataset.spray = 'pending';
  let frame;
  let finished = false;

  function finish() {
    finished = true;
    cancelAnimationFrame(frame);
    observer.disconnect();
    delete spray.dataset.spray;
    canvas.remove();
    reducedMotion.removeEventListener('change', finish);
    image.removeEventListener('error', finish);
  }

  async function play() {
    try {
      await image.decode();
    } catch {
      finish();
      return;
    }
    if (finished) return;
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const width = canvas.width;
    const height = canvas.height;
    const start = performance.now();
    // This region follows the existing paint run below the dense spray centre.
    const drip = new Path2D();
    drip.moveTo(width * .50, height * .48);
    drip.lineTo(width * .60, height * .48);
    drip.lineTo(width * .59, height * .67);
    drip.lineTo(width * .49, height * .67);
    drip.closePath();
    spray.dataset.spray = 'running';

    function draw(now) {
      const elapsed = now - start;
      const burst = Math.min(elapsed / 780, 1);
      const flow = Math.min(Math.max((elapsed - 420) / 1500, 0), 1);
      context.clearRect(0, 0, width, height);
      context.globalCompositeOperation = 'source-over';
      context.drawImage(image, 0, 0);

      // A soft expanding mask reveals the original fine droplets at full resolution.
      context.globalCompositeOperation = 'destination-in';
      const radius = width * (.06 + 1.35 * burst);
      const mist = context.createRadialGradient(width * .54, height * .35, 0, width * .54, height * .35, radius);
      mist.addColorStop(0, 'rgba(0,0,0,' + Math.min(burst * 3, 1) + ')');
      mist.addColorStop(.8, 'rgba(0,0,0,' + Math.min(burst * 1.8, 1) + ')');
      mist.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = burst === 1 ? '#000' : mist;
      context.fillRect(0, 0, width, height);

      // Keep the tip back while wet paint gathers, then let it run down the wall.
      context.save();
      context.clip(drip);
      context.clearRect(0, 0, width, height);
      context.globalCompositeOperation = 'source-over';
      context.drawImage(image, 0, 0);
      context.globalCompositeOperation = 'destination-in';
      const tip = height * (.48 + .19 * Math.pow(flow, .72));
      const wetEdge = context.createLinearGradient(0, tip - height * .008, 0, tip + height * .008);
      wetEdge.addColorStop(0, '#000');
      wetEdge.addColorStop(1, 'transparent');
      context.fillStyle = wetEdge;
      context.globalAlpha = Math.min(burst * 2, 1);
      context.fillRect(0, 0, width, height);
      context.restore();
      if (elapsed < 2100) frame = requestAnimationFrame(draw);
      else finish();
    }
    frame = requestAnimationFrame(draw);
  }

  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    play();
  }, { threshold: .25 });
  observer.observe(spray);
  reducedMotion.addEventListener('change', finish);
  image.addEventListener('error', finish);
}

setupSprayAnimation();
