/* Site footer enhancements — gliding underline + Bengaluru IST clock. */
(() => {
  const enhanceFooter = (footer) => {
    if (!footer || footer.dataset.footerEnhanced === "1") return;
    footer.dataset.footerEnhanced = "1";
    footer.classList.add("site-footer");
    const links = [...footer.querySelectorAll("a")].filter((a) => a.textContent.trim());
    if (!links.length) return;

    const rail = document.createElement("span");
    rail.className = "site-footer__glide";
    rail.setAttribute("aria-hidden", "true");
    footer.appendChild(rail);

    const moveTo = (link) => {
      const footerBox = footer.getBoundingClientRect();
      const box = link.getBoundingClientRect();
      rail.style.width = `${Math.max(box.width, 12)}px`;
      rail.style.transform = `translateX(${box.left - footerBox.left}px)`;
      rail.classList.add("is-on");
    };

    const hide = () => rail.classList.remove("is-on");

    links.forEach((link) => {
      link.addEventListener("pointerenter", (event) => {
        if (event.pointerType !== "mouse") return;
        if (!(window.matchMedia?.("(hover: hover) and (pointer: fine)").matches)) return;
        moveTo(link);
      });
      link.addEventListener("focus", () => moveTo(link));
      link.addEventListener("blur", hide);
    });
    footer.addEventListener("pointerleave", (event) => {
      if (event.pointerType !== "mouse") return;
      hide();
    });
  };

  const formatIst = (date = new Date()) => {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).formatToParts(date);
    const hour = parts.find((part) => part.type === "hour")?.value || "00";
    const minute = parts.find((part) => part.type === "minute")?.value || "00";
    return `${hour}:${minute}`;
  };

  const mountClock = (el) => {
    if (!el || el.dataset.istMounted === "1") return;
    el.dataset.istMounted = "1";
    const paint = () => {
      el.textContent = `Bengaluru · ${formatIst()} IST · Open to SDE / DevOps`;
    };
    paint();
    const now = new Date();
    const msToNextMinute = (60 - now.getSeconds()) * 1000 - now.getMilliseconds();
    window.setTimeout(() => {
      paint();
      window.setInterval(paint, 60_000);
    }, Math.max(msToNextMinute, 250));
  };

  const idle = (fn) => {
    if (window.requestIdleCallback) window.requestIdleCallback(fn, { timeout: 900 });
    else window.setTimeout(fn, 1);
  };
  idle(() => {
    document.querySelectorAll("footer, footer.article-footer").forEach(enhanceFooter);
    document.querySelectorAll("[data-ist-clock]").forEach(mountClock);
  });
})();
