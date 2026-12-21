/* Sonner toasts — minimal dark toast host for copy confirmations. */
(() => {
  const HOST_ID = "sonner-host";
  let host;

  const ensureHost = () => {
    if (host?.isConnected) return host;
    host = document.getElementById(HOST_ID);
    if (!host) {
      host = document.createElement("div");
      host.id = HOST_ID;
      host.className = "sonner-host";
      host.setAttribute("aria-live", "polite");
      host.setAttribute("aria-relevant", "additions");
      document.body.appendChild(host);
    }
    return host;
  };

  const toast = (message, ms = 2200) => {
    const root = ensureHost();
    const el = document.createElement("div");
    el.className = "sonner-toast";
    el.setAttribute("role", "status");
    el.innerHTML = `<span class="sonner-toast__dot" aria-hidden="true"></span><p class="sonner-toast__msg"></p>`;
    el.querySelector(".sonner-toast__msg").textContent = message;
    root.appendChild(el);
    requestAnimationFrame(() => el.classList.add("is-in"));
    window.setTimeout(() => {
      el.classList.remove("is-in");
      window.setTimeout(() => el.remove(), 200);
    }, ms);
  };

  window.ZKSonner = { toast };
  document.addEventListener("zk:toast", (event) => {
    const msg = event?.detail?.message;
    if (typeof msg === "string" && msg.trim()) toast(msg.trim());
  });
})();
