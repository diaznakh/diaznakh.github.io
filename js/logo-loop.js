/* Logo Loop — ported from React Bits (https://reactbits.dev/animations/logo-loop), MIT + Commons Clause, Copyright (c) 2026 David Haz.
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, and distribute the Software as part of
 * an application, website, or product, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * Commons Clause Restriction: You may use this Software, including for any
 * commercial purpose, so long as you do not sell, sublicense, or redistribute
 * the components themselves — whether alone, in a bundle, or as a ported version.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.
 *
 * Seamless CSS marquee of core stack badges. Pause on hover. No WebGL.
 * prefers-reduced-motion is handled in logo-loop.css (static wrap, no scroll).
 */
(() => {
  const ICONS = {
    cpp: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5.5 4 12l4.5 6.5M15.5 5.5 20 12l-4.5 6.5M10.2 14.2c.7 1.1 1.9 1.8 3.3 1.8 2.1 0 3.8-1.7 3.8-3.9s-1.7-3.9-3.8-3.9c-1.4 0-2.6.7-3.3 1.8"/></svg>',
    linux: '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="8.2" rx="3.4" ry="3.6"/><path d="M8.4 11.2c-1.6 1.4-2.6 3.4-2.6 5.5 0 1.2.6 2.3 2.1 2.3h8.2c1.5 0 2.1-1.1 2.1-2.3 0-2.1-1-4.1-2.6-5.5M10.2 7.2h.1M13.7 7.2h.1M10 9.2c.5.5 1.2.8 2 .8s1.5-.3 2-.8"/></svg>',
    docker: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 13.5h2v2h-2zm3.2 0h2v2h-2zm3.2 0h2v2h-2zm3.2 0h2v2h-2zm-6.4-3.2h2v2h-2zm3.2 0h2v2h-2zm3.2 0h2v2h-2zm-3.2-3.2h2v2h-2z"/><path d="M3 17.2c1.8 2.4 4.4 3.3 8.2 3.3 5.2 0 8.8-2.3 10.3-6.2H8.4C6.7 14.3 4.8 15.4 3 17.2z"/></svg>',
    redis: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.2 12 4.5l8 3.7-8 3.7z"/><path d="M4 12.2 12 16l8-3.8"/><path d="M4 15.8 12 19.5l8-3.7"/></svg>',
    aws: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 15.5c1.8 1.4 4.4 2.2 7.1 2.2 2.4 0 4.7-.6 6.4-1.7"/><path d="M8 8.5h2.2l1.1 5.2L13.5 8.5H16l-2.2 7H11.4zm8.4 0H19v7h-2.6z"/></svg>',
    nginx: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 18 12 4l7 14H5z"/><path d="M12 9.5v5.2"/></svg>',
    gha: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="7" r="2.2"/><circle cx="8" cy="17" r="2.2"/><path d="M10.2 7H16a2 2 0 0 1 2 2v2.2M10.2 17H14"/><circle cx="17.5" cy="12.2" r="2.2"/></svg>',
    mysql: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 16.5c1.2 1.3 3.1 2 5.4 2 4.2 0 7.1-2.2 7.1-5.4S14.6 7.7 10.8 7.7c-1.6 0-2.9.3-3.8.8"/><path d="M14.5 6.5c.8-1 2-1.6 3.5-1.6 2.3 0 3.5 1.4 3.5 3.4v8.2"/></svg>',
    python: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5c-3.2 0-3 1.4-3 3.1v2.2h6.1c1.8 0 3.4 1 3.4 3.2v1.5c0 2.2-1.5 3.5-3.5 3.5H11v-1.8c0-1.8-1.5-3.2-3.3-3.2H4.8V12c0-3.3 1.4-5.2 5-5.5.5 0 2.2 0 2.2 0z"/><path d="M12 20.5c3.2 0 3-1.4 3-3.1v-2.2H8.9c-1.8 0-3.4-1-3.4-3.2V10.5c0-2.2 1.5-3.5 3.5-3.5H13v1.8c0 1.8 1.5 3.2 3.3 3.2h2.9V12c0 3.3-1.4 5.2-5 5.5-.5 0-2.2 0-2.2 0z"/><circle cx="9.4" cy="6.4" r="0.7" fill="currentColor" stroke="none"/><circle cx="14.6" cy="17.6" r="0.7" fill="currentColor" stroke="none"/></svg>',
    bash: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="m8 10 2.5 2L8 14M12.5 14H16"/></svg>',
    ansible: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.2"/><path d="m10.2 16.2 2-8.4h1.5l2.6 8.4h-1.7l-.5-1.8h-2.8l-.5 1.8zm1.2-3.2h1.9l-.9-3.3z"/></svg>',
    prometheus: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 4.5v2.2M12 17.3v2.2M4.5 12h2.2M17.3 12h2.2M6.7 6.7l1.6 1.6M15.7 15.7l1.6 1.6M17.3 6.7l-1.6 1.6M8.3 15.7l-1.6 1.6"/></svg>',
    grafana: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16.5c1.8-4.2 4-7.2 6-8.8 1.4 2.2 3.4 5.5 6 8.8"/><path d="M5 18.5h14"/><circle cx="12" cy="7.2" r="1.4"/></svg>'
  };

  const ITEMS = [
    { label: "C++17", icon: "cpp" },
    { label: "Linux", icon: "linux" },
    { label: "Docker", icon: "docker" },
    { label: "Redis", icon: "redis" },
    { label: "AWS", icon: "aws" },
    { label: "NGINX", icon: "nginx" },
    { label: "GitHub Actions", icon: "gha" },
    { label: "MySQL", icon: "mysql" },
    { label: "Python", icon: "python" },
    { label: "Bash", icon: "bash" },
    { label: "Ansible", icon: "ansible" },
    { label: "Prometheus", icon: "prometheus" },
    { label: "Grafana", icon: "grafana" }
  ];

  const makeItem = (item) => {
    const el = document.createElement("span");
    el.className = "logo-loop__item";
    el.innerHTML = `<span class="logo-loop__icon">${ICONS[item.icon] || ""}</span><span>${item.label}</span>`;
    return el;
  };

  const mount = (root) => {
    if (root.dataset.logoLoopMounted === "1") return;
    root.dataset.logoLoopMounted = "1";
    root.classList.add("logo-loop");
    root.setAttribute("aria-label", root.getAttribute("aria-label") || "Core stack");

    const track = document.createElement("div");
    track.className = "logo-loop__track";
    track.setAttribute("aria-hidden", "true");

    const fragment = document.createDocumentFragment();
    ITEMS.forEach((item) => fragment.appendChild(makeItem(item)));
    track.appendChild(fragment);

    const clone = track.cloneNode(true);
    clone.setAttribute("data-logo-loop-clone", "");
    Array.from(clone.children).forEach((child) => child.setAttribute("data-logo-loop-clone", ""));
    // Flatten clone children into the same track for a seamless -50% loop.
    while (clone.firstChild) track.appendChild(clone.firstChild);

    root.replaceChildren(track);
  };

  const boot = () => {
    document.querySelectorAll("[data-logo-loop]").forEach(mount);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
