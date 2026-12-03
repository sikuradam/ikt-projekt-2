/* ============================================================
   Interactive Hungary map - behaviour
   ============================================================ */
(function () {
  "use strict";

  const DATA = window.HU_DATA;
  const MAX_COUNTY_POP = Math.max(...DATA.counties.map(c => c.pop));

  const svg       = document.querySelector("svg.hu-map");
  const layer     = svg && svg.querySelector(".map-layer");
  const tooltip   = document.getElementById("tooltip");
  const infoEmpty = document.getElementById("emptyState");
  const infoBody  = document.getElementById("infoContent");
  const infoName  = document.getElementById("infoName");
  const infoType  = document.getElementById("infoType");
  const infoPop   = document.getElementById("infoPop");
  const infoArea  = document.getElementById("infoArea");
  const infoSeat  = document.getElementById("infoSeat");
  const infoRegion= document.getElementById("infoRegion");
  const infoParent= document.getElementById("infoParent");
  const infoBar   = document.getElementById("infoBar");
  const infoBarLbl= document.getElementById("infoBarLabel");
  const infoBadge = document.getElementById("infoBadge");
  const rows = {
    area:   document.getElementById("infoAreaRow"),
    seat:   document.getElementById("infoSeatRow"),
    region: document.getElementById("infoRegionRow"),
    parent: document.getElementById("infoParentRow"),
  };
  const search     = document.getElementById("search");
  const resetBtn   = document.getElementById("resetBtn");
  const rankingList= document.getElementById("rankingList");
  const rankCountyR= document.getElementById("rankCounties");
  const rankCityR  = document.getElementById("rankCities");

  let selectedId = null;

  /* ---------- helpers ---------- */
  const fmt = n => n.toLocaleString("en-US");
  const regionById = id => layer.querySelector('.region[data-id="' + id + '"]');

  function dataFor(id) {
    return DATA.counties.find(c => c.id === id) ||
           DATA.cities.find(c => c.id === id);
  }

  /* ---------- tooltip ---------- */
  function showTooltip(el, e) {
    const d = dataFor(el.dataset.id);
    if (!d) return;
    let html = "<strong>" + escapeHtml(d.name) + "</strong>";
    if (d.type) html += "<br>" + escapeHtml(d.type);
    if (d.pop)  html += "<br>Pop. " + fmt(d.pop);
    tooltip.innerHTML = html;
    tooltip.classList.add("visible");
    moveTooltip(e);
  }
  function moveTooltip(e) {
    const rect = svg.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    tooltip.style.left = x + "px";
    tooltip.style.top  = y + "px";
  }
  function hideTooltip() { tooltip.classList.remove("visible"); }

  /* ---------- info panel ---------- */
  function showInfo(id) {
    const d = dataFor(id);
    if (!d) return;
    selectedId = id;
    // clear previous selection
    layer.querySelectorAll(".region.selected")
         .forEach(r => r.classList.remove("selected"));
    regionById(id).classList.add("selected");

    infoEmpty.classList.add("d-none");
    infoBody.classList.remove("d-none");
    infoBadge.textContent = d.type || "Region";
    infoBadge.className = "badge " +
      (d.id === "HUBU" ? "text-bg-danger"
       : (d.parent ? "text-bg-dark" : "text-bg-success"));

    infoName.textContent = d.name;
    infoType.textContent = d.type + (d.parent ? " — " + d.parent : "");

    infoPop.textContent = fmt(d.pop);

    // toggle optional rows
    if (d.area)   { rows.area.classList.remove("d-none");   infoArea.textContent = fmt(d.area) + " km²"; }
    else          { rows.area.classList.add("d-none"); }

    if (d.seat)   { rows.seat.classList.remove("d-none");   infoSeat.textContent = d.seat; }
    else          { rows.seat.classList.add("d-none"); }

    if (d.region) { rows.region.classList.remove("d-none"); infoRegion.textContent = d.region; }
    else          { rows.region.classList.add("d-none"); }

    if (d.parent) { rows.parent.classList.remove("d-none"); infoParent.textContent = d.parent; }
    else          { rows.parent.classList.add("d-none"); }

    // population bar (relative to biggest county)
    const pct = Math.round((d.pop / MAX_COUNTY_POP) * 100);
    infoBar.style.width = pct + "%";
    infoBar.className = "progress-bar " +
      (d.id === "HUBU" ? "bg-danger" : "bg-success");
    infoBarLbl.textContent = pct + "% of max";

    syncRankingActive(id);
  }

  function clearSelection() {
    selectedId = null;
    layer.querySelectorAll(".region.selected")
         .forEach(r => r.classList.remove("selected"));
    infoEmpty.classList.remove("d-none");
    infoBody.classList.add("d-none");
    infoBadge.textContent = "No selection";
    infoBadge.className = "badge text-bg-secondary";
    syncRankingActive(null);
  }

  /* ---------- wire up regions ---------- */
  layer.querySelectorAll(".region").forEach(r => {
    r.setAttribute("tabindex", "0");
    r.setAttribute("role", "button");
    r.setAttribute("aria-label", r.dataset.name);

    r.addEventListener("mouseenter", e => {
      showTooltip(r, e);
      // highlight parent county when hovering a city
      if (r.dataset.parent) {
        const parent = [...layer.querySelectorAll('.region.county')]
          .find(p => p.dataset.name === r.dataset.parent);
        if (parent) parent.classList.add("parent-of-hover");
      }
    });
    r.addEventListener("mousemove", moveTooltip);
    r.addEventListener("mouseleave", () => {
      hideTooltip();
      layer.querySelectorAll(".parent-of-hover")
           .forEach(p => p.classList.remove("parent-of-hover"));
    });
    r.addEventListener("click", () => showInfo(r.dataset.id));
    r.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        showInfo(r.dataset.id);
      }
    });
  });

  /* ---------- search ---------- */
  search.addEventListener("input", () => {
    const q = search.value.trim().toLowerCase();
    if (!q) {
      layer.classList.remove("search-active");
      layer.querySelectorAll(".region.match")
           .forEach(r => r.classList.remove("match"));
      return;
    }
    layer.classList.add("search-active");
    layer.querySelectorAll(".region").forEach(r => {
      const hit = (r.dataset.name || "").toLowerCase().includes(q) ||
                  (r.dataset.seat || "").toLowerCase().includes(q) ||
                  (r.dataset.parent || "").toLowerCase().includes(q);
      r.classList.toggle("match", hit);
    });
    // auto-select first match
    const first = layer.querySelector(".region.match");
    if (first) showInfo(first.dataset.id);
  });

  /* ---------- reset ---------- */
  resetBtn.addEventListener("click", () => {
    search.value = "";
    layer.classList.remove("search-active");
    layer.querySelectorAll(".region.match")
         .forEach(r => r.classList.remove("match"));
    clearSelection();
  });

  /* ---------- ranking ---------- */
  function renderRanking() {
    const list = rankCityR.checked ? DATA.cities : DATA.counties;
    const top = [...list].sort((a,b) => b.pop - a.pop).slice(0, 15);
    const max = top[0] ? top[0].pop : 1;
    rankingList.innerHTML = top.map((d, i) => `
      <button type="button" class="list-group-item list-group-item-action"
              data-id="${d.id}">
        <span class="rank-num">${i + 1}</span>
        <span class="rank-name">${escapeHtml(d.name)}</span>
        <span class="rank-bar"><span style="width:${(d.pop/max*100).toFixed(1)}%"></span></span>
        <span class="rank-pop">${fmt(d.pop)}</span>
      </button>
    `).join("");
    syncRankingActive(selectedId);
  }
  function syncRankingActive(id) {
    rankingList.querySelectorAll(".list-group-item").forEach(it => {
      it.classList.toggle("active", it.dataset.id === id);
    });
  }
  rankingList.addEventListener("click", e => {
    const btn = e.target.closest(".list-group-item");
    if (!btn) return;
    showInfo(btn.dataset.id);
    // scroll the map into view on small screens
    document.querySelector(".map-card").scrollIntoView({behavior:"smooth", block:"start"});
  });
  rankCountyR.addEventListener("change", renderRanking);
  rankCityR  .addEventListener("change", renderRanking);
  renderRanking();

  /* ---------- tiny util ---------- */
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({
      "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
    }[c]));
  }

  /* ---------- open Budapest by default so the panel isn't empty ---------- */
  showInfo("HUBU");
})();
