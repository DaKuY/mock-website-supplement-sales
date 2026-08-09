const STORAGE_KEY = "mock-supplement-catalog-v1";

const DEFAULT_PRODUCTS = [
  {
    id: "vitamin-d3",
    name: "Vitamin D3 5000 IU",
    type: "individual",
    price: 22.99,
    blurb: "Daily sunshine support for bones & immunity.",
  },
  {
    id: "omega-3",
    name: "Omega-3 Fish Oil",
    type: "individual",
    price: 26.5,
    blurb: "EPA/DHA softgels for heart & brain health.",
  },
  {
    id: "vitamin-c",
    name: "Vitamin C 1000mg",
    type: "individual",
    price: 18.0,
    blurb: "Antioxidant support with sustained release.",
  },
  {
    id: "probiotic",
    name: "Probiotic Complex",
    type: "individual",
    price: 32.0,
    blurb: "10-strain blend for digestion & balance.",
  },
  {
    id: "daily-wellness",
    name: "Daily Wellness bundle",
    type: "bundle",
    price: 54.99,
    blurb: "Morning stack: D3, Omega-3, and Probiotic.",
    items: ["Vitamin D3 5000 IU", "Omega-3 Fish Oil", "Probiotic Complex"],
  },
];

const els = {
  grid: document.getElementById("product-grid"),
  count: document.getElementById("product-count"),
  form: document.getElementById("prompt-form"),
  input: document.getElementById("prompt-input"),
  status: document.getElementById("prompt-status"),
  log: document.getElementById("activity-log"),
  reset: document.getElementById("reset-catalog"),
};

let products = loadProducts();
let activity = [];

function loadProducts() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_PRODUCTS);
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length ? parsed : structuredClone(DEFAULT_PRODUCTS);
  } catch {
    return structuredClone(DEFAULT_PRODUCTS);
  }
}

function saveProducts() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(products));
}

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 48);
}

function formatPrice(value) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
}

function findProduct(query) {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  return (
    products.find((p) => p.name.toLowerCase() === q) ||
    products.find((p) => p.name.toLowerCase().includes(q)) ||
    products.find((p) => p.id === slugify(query))
  );
}

function parsePrice(text) {
  const match = text.match(/\$?\s*(\d+(?:\.\d{1,2})?)/);
  return match ? Number.parseFloat(match[1]) : null;
}

function extractBetween(text, startIdx, endPattern) {
  const slice = text.slice(startIdx);
  const end = slice.search(endPattern);
  const chunk = end === -1 ? slice : slice.slice(0, end);
  return chunk.trim().replace(/^["']|["']$/g, "");
}

function parsePrompt(raw) {
  const text = raw.trim();
  if (!text) return { ok: false, message: "Enter a prompt first." };

  const lower = text.toLowerCase();

  if (/^(reset|restore)\b/.test(lower)) {
    return { ok: true, action: "reset" };
  }

  const addMatch = text.match(
    /^add\s+(.+?)\s+(?:supplement|product|item)\s+for\s+(.+)$/i
  );
  if (addMatch) {
    const name = addMatch[1].trim();
    const price = parsePrice(addMatch[2]);
    if (!name) return { ok: false, message: "Could not read a product name to add." };
    if (price == null || Number.isNaN(price)) return { ok: false, message: "Include a price like $24.99." };
    return { ok: true, action: "add", name, price };
  }

  const removeMatch =
    text.match(/^(.+?)\s+(?:is\s+)?no longer for sale.*$/i) ||
    text.match(/^remove\s+(.+?)\s+from\s+(?:the\s+)?website\.?$/i) ||
    text.match(/^delete\s+(.+?)(?:\s+from\s+the\s+catalog)?\.?$/i);
  if (removeMatch) {
    const query = removeMatch[1].replace(/,?\s*remove it from the website\.?$/i, "").trim();
    return { ok: true, action: "remove", query };
  }

  const priceMatch =
    text.match(/^(?:set|update|change)\s+(.+?)\s+price\s+to\s+(.+)$/i) ||
    text.match(/^change\s+(.+?)\s+to\s+(.+)$/i);
  if (priceMatch) {
    const query = priceMatch[1].trim();
    const price = parsePrice(priceMatch[2]);
    if (price == null || Number.isNaN(price)) return { ok: false, message: "Include a valid price." };
    return { ok: true, action: "price", query, price };
  }

  const rebrandMatch = text.match(/^rebrand\s+(.+?)\s+(?:to|as)\s+(.+)$/i);
  if (rebrandMatch) {
    return {
      ok: true,
      action: "rebrand",
      query: rebrandMatch[1].trim(),
      newName: rebrandMatch[2].trim(),
    };
  }

  const bundleMatch = text.match(/^bundle\s+(.+?)\s+(?:as|into)\s+(.+?)\s+for\s+(.+)$/i);
  if (bundleMatch) {
    const parts = bundleMatch[1].split(/\s+and\s+|,\s*/i).map((s) => s.trim()).filter(Boolean);
    const bundleName = bundleMatch[2].trim();
    const price = parsePrice(bundleMatch[3]);
    if (parts.length < 2) return { ok: false, message: "List at least two products to bundle (use “and” or commas)." };
    if (!bundleName) return { ok: false, message: "Name the bundle." };
    if (price == null || Number.isNaN(price)) return { ok: false, message: "Include a bundle price." };
    return { ok: true, action: "bundle", parts, bundleName, price };
  }

  return {
    ok: false,
    message:
      "Try: add X supplement for $XX.XX · remove X from the website · set X price to $XX · rebrand X to Y · bundle A and B as Pack for $XX",
  };
}

function applyPrompt(parsed) {
  switch (parsed.action) {
    case "reset": {
      products = structuredClone(DEFAULT_PRODUCTS);
      saveProducts();
      return "Restored the demo catalog.";
    }
    case "add": {
      if (findProduct(parsed.name)) {
        return `“${parsed.name}” is already in the catalog. Use a price update instead.`;
      }
      products.push({
        id: slugify(parsed.name),
        name: parsed.name,
        type: "individual",
        price: parsed.price,
        blurb: "Added via prompt — customize copy anytime.",
      });
      saveProducts();
      return `Added ${parsed.name} at ${formatPrice(parsed.price)}.`;
    }
    case "remove": {
      const target = findProduct(parsed.query);
      if (!target) return `No product matched “${parsed.query}”.`;
      products = products.filter((p) => p.id !== target.id);
      saveProducts();
      return `Removed ${target.name} from the website.`;
    }
    case "price": {
      const target = findProduct(parsed.query);
      if (!target) return `No product matched “${parsed.query}”.`;
      const old = target.price;
      target.price = parsed.price;
      saveProducts();
      return `Updated ${target.name} from ${formatPrice(old)} to ${formatPrice(parsed.price)}.`;
    }
    case "rebrand": {
      const target = findProduct(parsed.query);
      if (!target) return `No product matched “${parsed.query}”.`;
      const previous = target.name;
      target.name = parsed.newName;
      target.id = slugify(parsed.newName);
      saveProducts();
      return `Rebranded “${previous}” to “${parsed.newName}”.`;
    }
    case "bundle": {
      const resolved = [];
      for (const part of parsed.parts) {
        const item = findProduct(part);
        if (!item) return `Could not find “${part}” to bundle.`;
        resolved.push(item.name);
      }
      const existing = findProduct(parsed.bundleName);
      if (existing) {
        existing.type = "bundle";
        existing.price = parsed.price;
        existing.items = resolved;
        existing.blurb = `Bundle: ${resolved.join(", ")}.`;
      } else {
        products.push({
          id: slugify(parsed.bundleName),
          name: parsed.bundleName,
          type: "bundle",
          price: parsed.price,
          blurb: `Bundle: ${resolved.join(", ")}.`,
          items: resolved,
        });
      }
      saveProducts();
      return `Created bundle “${parsed.bundleName}” at ${formatPrice(parsed.price)}.`;
    }
    default:
      return "Nothing changed.";
  }
}

function renderProducts() {
  const visible = products.filter((p) => p.type !== "archived");
  els.count.textContent = `${visible.length} product${visible.length === 1 ? "" : "s"} available`;

  els.grid.innerHTML = visible
    .map((product) => {
      const isBundle = product.type === "bundle";
      const bundleList =
        isBundle && product.items?.length
          ? `<ul class="bundle-items">${product.items.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul>`
          : "";
      return `
        <article class="product-card${isBundle ? " is-bundle" : ""}" data-id="${escapeHtml(product.id)}">
          <div class="product-media">
            ${isBundle ? '<span class="badge">Bundle</span>' : '<span class="badge">Individual</span>'}
          </div>
          <div class="product-body">
            <h3>${escapeHtml(product.name)}</h3>
            <p class="product-meta">${escapeHtml(product.blurb || "")}</p>
            ${bundleList}
            <p class="product-price">${formatPrice(product.price)}</p>
          </div>
        </article>
      `;
    })
    .join("");
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function pushLog(message) {
  const entry = { at: new Date(), message };
  activity.unshift(entry);
  activity = activity.slice(0, 8);
  els.log.innerHTML = activity
    .map(
      (item) =>
        `<div class="log-entry"><time>${item.at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time>${escapeHtml(item.message)}</div>`
    )
    .join("");
}

function setStatus(message, kind = "") {
  els.status.textContent = message;
  els.status.className = `prompt-status${kind ? ` ${kind}` : ""}`;
}

els.form.addEventListener("submit", (event) => {
  event.preventDefault();
  const parsed = parsePrompt(els.input.value);
  if (!parsed.ok) {
    setStatus(parsed.message, "err");
    return;
  }
  const result = applyPrompt(parsed);
  const success = !result.startsWith("No product") && !result.startsWith("Could not") && !result.includes("already in");
  setStatus(result, success ? "ok" : "err");
  if (success) pushLog(result);
  renderProducts();
});

document.querySelectorAll(".example-chip").forEach((button) => {
  button.addEventListener("click", () => {
    els.input.value = button.dataset.prompt || "";
    els.input.focus();
  });
});

els.reset.addEventListener("click", () => {
  const result = applyPrompt({ action: "reset" });
  pushLog(result);
  setStatus(result, "ok");
  renderProducts();
});

renderProducts();
