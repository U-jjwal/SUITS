const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (!reducedMotion) {
  document.body.classList.add("motion-ready");

  document.querySelectorAll(".headline-word").forEach((word, index) => {
    word.style.setProperty("--word-index", index);
  });

  const revealCards = document.querySelectorAll(".reveal-card");
  const chartCard = document.querySelector(".chart-card");
  chartCard?.querySelectorAll(".bar i").forEach((bar, index) => {
    bar.style.setProperty("--bar-index", index);
  });

  if ("IntersectionObserver" in window) {
    // Reveal each card once; the chart bars start when their card enters view.
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        if (entry.target === chartCard) entry.target.classList.add("bars-visible");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12 });

    revealCards.forEach((card) => revealObserver.observe(card));
  } else {
    revealCards.forEach((card) => card.classList.add("is-visible"));
    chartCard?.classList.add("bars-visible");
  }

  const hero = document.querySelector(".hero");
  let parallaxFrame = 0;

  function updateParallax() {
    parallaxFrame = 0;
    if (!hero) return;
    const scrolledThroughHero = Math.min(Math.max(-hero.getBoundingClientRect().top, 0), hero.offsetHeight);
    hero.querySelector(".statue")?.style.setProperty("--parallax-y", `${scrolledThroughHero * 0.08}px`);
  }

  function requestParallaxUpdate() {
    if (!parallaxFrame) parallaxFrame = window.requestAnimationFrame(updateParallax);
  }

  updateParallax();
  window.addEventListener("scroll", requestParallaxUpdate, { passive: true });
  window.addEventListener("resize", requestParallaxUpdate);
}
