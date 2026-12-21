/* File Tree — expandable folder explorer from JSON tree data. */
(() => {
  const parseTree = (raw) => {
    try {
      const data = JSON.parse(raw);
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  };

  const renderNodes = (nodes) => {
    const ul = document.createElement("ul");
    nodes.forEach((node) => {
      const li = document.createElement("li");
      const isDir = Array.isArray(node.children);
      if (isDir) {
        li.className = "file-tree__item";
        if (node.open) li.classList.add("is-open");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.setAttribute("aria-expanded", node.open ? "true" : "false");
        btn.innerHTML = `<span class="file-tree__chev" aria-hidden="true">▸</span><span></span><span class="file-tree__kind">dir</span>`;
        btn.children[1].textContent = node.name || "folder";
        btn.addEventListener("click", () => {
          const open = !li.classList.contains("is-open");
          li.classList.toggle("is-open", open);
          btn.setAttribute("aria-expanded", open ? "true" : "false");
        });
        li.append(btn, renderNodes(node.children));
      } else {
        const row = document.createElement("div");
        row.className = "file-tree__file";
        row.innerHTML = `<span aria-hidden="true">·</span><span></span><span class="file-tree__kind">file</span>`;
        row.children[1].textContent = node.name || "file";
        li.append(row);
      }
      ul.appendChild(li);
    });
    return ul;
  };

  const mount = (root) => {
    if (root.dataset.ftMounted === "1") return;
    root.dataset.ftMounted = "1";
    const tree = parseTree(root.dataset.tree || "[]");
    const title = root.dataset.title || "Repository";
    const head = document.createElement("div");
    head.className = "file-tree__head";
    head.innerHTML = `<span></span><span>Explorer</span>`;
    head.children[0].textContent = title;
    const list = renderNodes(tree);
    list.className = "file-tree__list";
    root.replaceChildren(head, list);
  };

  document.querySelectorAll("[data-file-tree]").forEach(mount);
})();
