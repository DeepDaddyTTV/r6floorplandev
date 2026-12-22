"use strict";
const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const finder = $("finder"),
  drawer = $("drawer"),
  photo = $("photo");
const query = $("query"),
  results = $("results"),
  count = $("result-label");
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
if (isMac) $("search").querySelector("kbd").textContent = "⌘ K";

function showTheme() {
  const label =
    root.dataset.theme === "light" ? "Use dark theme" : "Use light theme";
  $("theme").title = label;
  $("theme").setAttribute("aria-label", label);
}
showTheme();
$("theme").onclick = () => {
  root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
  try {
    localStorage.setItem("floorplan-wiki-theme", root.dataset.theme);
  } catch {}
  showTheme();
};

const chapters =
  $("guide-index")?.content.querySelector("nav") ||
  document.querySelector(".chapters");
$("drawer-links").append(chapters.cloneNode(true));
$("menu").onclick = () => {
  drawer.showModal();
  drawer.querySelector("[aria-current]")?.scrollIntoView({ block: "center" });
};
matchMedia("(min-width:821px)").addEventListener("change", (e) => {
  if (e.matches) drawer.close();
});
for (const dialog of [drawer, finder, photo]) {
  dialog.querySelector(".close").onclick = () => dialog.close();
  dialog.addEventListener("click", (event) => {
    const r = dialog.getBoundingClientRect();
    if (
      event.target.closest("a") ||
      (event.target === dialog &&
        (event.clientX < r.left ||
          event.clientX > r.right ||
          event.clientY < r.top ||
          event.clientY > r.bottom))
    )
      dialog.close();
  });
}

const aliases = {
  "sessions#join":
    "join lobby invitation online mobile guest team multiplayer link app",
  "sessions#host": "host room tunnel link multiplayer invite",
  "sessions#phone":
    "safari mobile iphone ios android webkit touch gestures tablet phone mobile",
  "help#unable-to-open":
    "safari reload refresh invitation error cannot reconnect disconnect",
  "library#versions": "revert recover rollback version history restore backups",
  "library#find": "open saved strategies filter by map pools",
  "library#folders": "folder organize group collection",
  "library#record": "win loss rate results stats score",
  "export#replays": "rec replay import matchreplay demo recording",
  "export#whole-strategy": "pdf print all phases document",
  "phases#play": "animate animation playback play movement speed",
  "drawing#screenshots": "image picture photo camera pin paste",
  "squad#bans": "ban banned notes comments",
  "squad#weapons": "gun loadout primary weapon",
  "gadgets#gadget-routes": "drone path gadget path route",
  "surfaces#hatches":
    "reinforce from below overhead upstairs above open hatch hatch arrows",
  "surfaces#wall-options":
    "rotates softwall holes destruction orientation walk vault crouch",
  "gadgets#coverage":
    "jammer coverage gadget range radius mute kaid electroclaw",
  "workspace#shortcuts":
    "hotkeys keyboard shortcuts keybinds keys list cheatsheet",
  "workspace#arrange-panels":
    "docks docking tabs float sidebar dockable panels",
  "squad#remove-operator": "delete marker remove player placement keep utility",
  "maps#sites-floors": "change switch floor upstairs downstairs basement",
  "drawing#cones": "pov field of view fov vision hide cone",
  "drawing#ruler": "ruler measurement calibration metres meters distance",
  "attack#defuser": "diffuser defuse plant bomb defuser",
  "export#formats": "download share screenshot image png zip discord export",
};
let pending,
  selected = 0;
const popular = [
  "quickstart#map",
  "sessions#join",
  "workspace#shortcuts",
  "gadgets#utility-counts",
  "library#versions",
];
const normalize = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}]+/gu, " ")
    .trim();
function getIndex() {
  if (!pending)
    pending = fetch("search.json")
      .then((r) => {
        if (!r.ok) throw Error("Search unavailable");
        return r.json();
      })
      .then((rows) =>
        rows.map(([path, page, title, text]) => ({
          path,
          page,
          title,
          text,
          fields: [title, aliases[path] || "", page, text].map(normalize),
        })),
      )
      .catch((error) => {
        pending = null;
        throw error;
      });
  return pending;
}
function rank(item, phrase, terms) {
  const weights = [18, 12, 5, 2];
  let score = 0;
  for (const t of terms) {
    let best = 0;
    item.fields.forEach((field, n) => {
      if (field.includes(t))
        best = Math.max(
          best,
          (" " + field + " ").includes(" " + t + " ")
            ? weights[n] * 2
            : weights[n],
        );
    });
    if (!best) return 0;
    score += best;
  }
  item.fields.forEach((field, n) => {
    if (field.includes(phrase)) score += weights[n] * 2;
  });
  return score;
}
function snippet(s, terms) {
  const match = terms
    .map((t) => s.toLowerCase().indexOf(t))
    .filter((i) => i >= 0);
  let start = match.length ? Math.max(Math.min(...match) - 30, 0) : 0;
  if (start > 0) start = s.lastIndexOf(" ", start) + 1;
  const text = s.slice(start, start + 124);
  return (start ? "…" : "") + text.trim() + (s.length > start + 124 ? "…" : "");
}
function make(tag, text, terms = []) {
  const el = document.createElement(tag);
  if (!terms.length) {
    el.textContent = text;
    return el;
  }
  const re = new RegExp("(" + terms.join("|") + ")", "gi");
  text
    .split(re)
    .forEach((piece, i) => el.append(i % 2 ? make("mark", piece) : piece));
  return el;
}
function choose(n, scroll) {
  const len = results.children.length;
  if (!len) return;
  selected = (n + len) % len;
  const row = results.children[selected];
  results.querySelector(".current")?.classList.remove("current");
  row.classList.add("current");
  if (scroll) row.scrollIntoView({ block: "nearest" });
}
async function find() {
  const value = query.value;
  let data;
  try {
    data = await getIndex();
  } catch {
    count.textContent =
      "Search couldn’t load. Reopen search to retry or choose a guide.";
    results.replaceChildren(
      ...Array.from(chapters.querySelectorAll("div a"), (a) =>
        a.cloneNode(true),
      ),
    );
    return;
  }
  if (value !== query.value) return;
  const phrase = normalize(value).slice(0, 90);
  let terms = phrase
    .split(" ")
    .filter(
      (t) =>
        t &&
        ![
          "how",
          "do",
          "does",
          "i",
          "the",
          "a",
          "an",
          "my",
          "can",
          "to",
          "for",
          "on",
          "is",
        ].includes(t),
    );
  if (!terms.length && phrase) terms = [phrase];
  const matches = phrase
    ? data
        .map((row) => [rank(row, phrase, terms), row])
        .filter(([score]) => score > 0)
        .sort((a, b) => b[0] - a[0])
        .map((m) => m[1])
    : popular.map((path) => data.find((d) => d.path === path)).filter(Boolean);
  results.replaceChildren();
  count.textContent = phrase
    ? matches.length
      ? matches.length +
        (matches.length === 1 ? " matching section" : " matching sections")
      : "No matches. Try a shorter phrase or an operator’s name."
    : "Popular topics";
  matches.forEach((item) => {
    const link = document.createElement("a");
    link.href = item.path.replace("#", ".html#");
    link.append(make("span", item.page), make("strong", item.title, terms));
    if (phrase) link.append(make("small", snippet(item.text, terms), terms));
    results.append(link);
  });
  results.scrollTop = 0;
  choose(0, false);
}
function openSearch() {
  if (photo.open) photo.close();
  if (drawer.open) drawer.close();
  query.value = "";
  results.replaceChildren();
  count.textContent = "Loading guides…";
  finder.showModal();
  query.focus();
  find();
}
$("search").onclick = openSearch;
query.maxLength = 90;
query.oninput = find;
query.onkeydown = (e) => {
  if (e.isComposing) return;
  if (e.key === "Escape") {
    e.preventDefault();
    finder.close();
    return;
  }
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    choose(selected + (e.key === "ArrowDown" ? 1 : -1), true);
  } else if (e.key === "Enter") {
    e.preventDefault();
    results.children[selected]?.click();
  }
};
document.addEventListener("keydown", (e) => {
  if (
    ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") ||
    (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && !finder.open)
  ) {
    e.preventDefault();
    if (!finder.open) openSearch();
    else query.select();
  }
});

const image = photo.querySelector("img"),
  pan = photo.querySelector(".pan");
document.querySelectorAll(".shot").forEach((link) => {
  link.addEventListener("click", (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    image.src = link.href;
    image.alt = link.querySelector("img").alt;
    photo.querySelector("p").textContent = image.alt;
    photo.classList.remove("full");
    photo.showModal();
    pan.scrollTo(0, 0);
  });
});
function zoom(e) {
  const r = image.getBoundingClientRect();
  const x = e.target === image ? (e.clientX - r.left) / r.width : 0.5;
  const y = e.target === image ? (e.clientY - r.top) / r.height : 0.5;
  const full = photo.classList.toggle("full");
  if (full)
    pan.scrollTo(
      image.width * x - pan.clientWidth / 2,
      image.height * y - pan.clientHeight / 2,
    );
}
image.onclick = photo.querySelector(".enlarge").onclick = zoom;
const anchors = [...document.querySelectorAll(".anchor")];
let toast;
anchors.forEach((anchor) =>
  anchor.addEventListener("click", async (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    try {
      await navigator.clipboard.writeText(anchor.href);
      $("status").textContent = "Link copied";
    } catch {
      location.hash = anchor.hash;
      $("status").textContent = "Copy the address to share this section";
    }
    clearTimeout(toast);
    toast = setTimeout(() => ($("status").textContent = ""), 2400);
  }),
);
for (const link of document.querySelectorAll(".local a")) {
  link.addEventListener("click", () => {
    link.closest("details").open = false;
  });
}
const toc = [...document.querySelectorAll('.toc a[href^="#"]:not(.top)')];
if (toc.length) {
  let last;
  function update() {
    const next =
      toc
        .filter((a) => $(a.hash.slice(1)).getBoundingClientRect().top <= 148)
        .pop() || toc[0];
    if (next !== last) {
      last?.removeAttribute("aria-current");
      next.setAttribute("aria-current", "location");
      last = next;
    }
  }
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  update();
}
