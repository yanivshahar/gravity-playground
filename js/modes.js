/* Shared mode registry and navigation renderer for Gravity Playground.
 * To add a new simulation mode in the future, append an entry to MODES
 * and include <nav class="mode-switcher" data-active-mode="your-id"></nav>
 * plus <script src="js/modes.js"></script> in the new page.
 */
(() => {
  "use strict";

  const MODES = [
    {
      id: "planetary-jump",
      label: "Planetary Jump",
      badge: "2D",
      href: "index.html",
      description: "Compare jumping across Solar System & Sci-Fi gravities"
    },
    {
      id: "flat-disc",
      label: "Flat Disc World",
      badge: "3D",
      href: "disc.html",
      description: "Walk & jump on a rotating finite flat disc with real edge gravity"
    }
  ];

  const STORAGE_KEY = "gp_active_world_id";

  function getSavedWorldId() {
    try {
      return window.localStorage.getItem(STORAGE_KEY) || "earth";
    } catch {
      return "earth";
    }
  }

  function saveWorldId(worldId) {
    if (!worldId) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, worldId);
    } catch {
      // Ignore storage errors in private browsing modes
    }
  }

  function renderModeSwitchers() {
    const containers = document.querySelectorAll(".mode-switcher");
    containers.forEach((nav) => {
      const activeId = nav.getAttribute("data-active-mode") || "";
      nav.innerHTML = "";

      MODES.forEach((mode) => {
        const link = document.createElement("a");
        link.className = "mode-tab" + (mode.id === activeId ? " active" : "");
        link.href = mode.href;
        link.title = mode.description;
        if (mode.id === activeId) {
          link.setAttribute("aria-current", "page");
        }
        link.innerHTML = `
          <span class="mode-tab-badge">${mode.badge}</span>
          <span class="mode-tab-label">${mode.label}</span>
        `;
        nav.appendChild(link);
      });
    });
  }

  window.GRAVITY_PLAYGROUND_MODES = {
    MODES,
    getSavedWorldId,
    saveWorldId,
    renderModeSwitchers
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", renderModeSwitchers);
  } else {
    renderModeSwitchers();
  }
})();
