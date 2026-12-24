(function () {
  var M = window.Motion;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var items = document.querySelectorAll("[data-reveal]");

  // Footer crab (PixiJS): only downloaded when the footer gets close.
  var crabHost = document.querySelector(".crab");
  if (crabHost && "IntersectionObserver" in window) {
    var crabIO = new IntersectionObserver(
      function (entries) {
        if (!entries[0].isIntersecting) return;
        crabIO.disconnect();
        import("./crab.js?v=5")
          .then(function (m) { return m.mountCrab(crabHost); })
          .catch(function () { crabHost.classList.add("failed"); });
      },
      { rootMargin: "400px 0px" }
    );
    crabIO.observe(crabHost);
  }

  // Background parallax: hex grid scrolls at 35% of page speed.
  var hex = document.querySelector(".bg-hex");
  if (hex && !reduce) {
    var ticking = false;
    var update = function () {
      ticking = false;
      hex.style.setProperty("--py", -((window.scrollY * 0.35) % 72).toFixed(2) + "px");
    };
    window.addEventListener("scroll", function () {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    }, { passive: true });
    update();
  }

  function show(el) {
    el.classList.add("is-revealed");
  }

  if (!M || reduce) {
    items.forEach(show);
    return;
  }

  // Project rows: soft fade-up per category as it scrolls into view.
  document.querySelectorAll(".cat").forEach(function (cat) {
    var rows = cat.querySelectorAll("[data-reveal]");
    M.inView(
      cat,
      function () {
        rows.forEach(show);
        M.animate(
          rows,
          { opacity: [0, 1], transform: ["translateY(12px)", "none"] },
          { duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: M.stagger(0.06) }
        );
      },
      { amount: 0.2 }
    );
  });

  // Pixel guy: a little hop on hover/tap.
  var guy = document.querySelector(".guy");
  if (guy) {
    var hop = function () {
      M.animate(
        guy,
        { transform: ["translateY(0px)", "translateY(-8px)", "translateY(0px)"] },
        { duration: 0.4, ease: "easeOut" }
      );
    };
    guy.addEventListener("mouseenter", hop);
    guy.addEventListener("click", hop);
  }
})();
