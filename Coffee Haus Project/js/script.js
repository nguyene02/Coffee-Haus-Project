const nav = document.querySelector(".site-nav");
const navToggle = document.querySelector(".menu-toggle");
const navLabel = navToggle.querySelector(".sr-only");

navToggle.addEventListener("click", () => {
  const isOpen = nav.classList.toggle("is-open");
  navToggle.setAttribute("aria-expanded", String(isOpen));
  navLabel.textContent = isOpen ? "Close navigation" : "Open navigation";
});

function closeNavigation() {
  nav.classList.remove("is-open");
  navToggle.setAttribute("aria-expanded", "false");
  navLabel.textContent = "Open navigation";
}

nav.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    closeNavigation();
  });
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && nav.classList.contains("is-open")) {
    closeNavigation();
    navToggle.focus();
  }
});

document.addEventListener("click", (event) => {
  if (nav.classList.contains("is-open") && !nav.contains(event.target) && !navToggle.contains(event.target)) {
    closeNavigation();
  }
});

document.querySelectorAll(".menu-arrow").forEach((button) => {
  button.addEventListener("click", () => {
    const row = document.querySelector(`[data-menu-row-content="${button.dataset.menuRow}"]`);
    if (!row) return;

    if (window.matchMedia("(max-width: 760px)").matches) {
      const item = row.querySelector(".menu-item");
      if (!item) return;
      const gap = Number.parseFloat(getComputedStyle(row).columnGap) || 0;
      const distance = item.getBoundingClientRect().width + gap;
      row.scrollBy({
        left: button.dataset.direction === "next" ? distance : -distance,
        behavior: "smooth"
      });
      return;
    }

    const item = button.dataset.direction === "next" ? row.firstElementChild : row.lastElementChild;
    if (!item) return;

    if (button.dataset.direction === "next") {
      row.append(item);
    } else {
      row.prepend(item);
    }

    item.classList.remove("is-entering");
    void item.offsetWidth;
    item.classList.add("is-entering");
    item.addEventListener("animationend", () => item.classList.remove("is-entering"), { once: true });
  });
});

document.querySelectorAll(".hot-chocolate-sizes button").forEach((button) => {
  if (!button.hasAttribute("data-cart-add")) return;
  button.addEventListener("click", () => addCartItem(button));
});

const cartStorageKey = "coffee-haus-cart";
const taxPerItem = 0.25;
const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

function readCart() {
  const savedCart = localStorage.getItem(cartStorageKey);
  if (!savedCart) return [];

  let parsedCart;
  try {
    parsedCart = JSON.parse(savedCart);
  } catch (error) {
    console.error("Could not read the saved Coffee Haus cart.", error);
    return [];
  }

  if (!Array.isArray(parsedCart)) {
    console.error("The saved Coffee Haus cart is not a list.");
    return [];
  }

  return parsedCart.filter((item) =>
    item &&
    typeof item.id === "string" &&
    typeof item.name === "string" &&
    typeof item.image === "string" &&
    Number.isFinite(item.price) &&
    item.price >= 0 &&
    Number.isInteger(item.quantity) &&
    item.quantity > 0
  );
}

function saveCart(cart) {
  localStorage.setItem(cartStorageKey, JSON.stringify(cart));
}

function addCartItem(button) {
  const { cartId, cartName, cartPrice, cartImage } = button.dataset;
  const price = Number(cartPrice);
  if (!cartId || !cartName || !cartImage || !Number.isFinite(price) || price < 0) {
    console.error("A cart item is missing valid product information.", button);
    return;
  }

  const cart = readCart();
  const existingItem = cart.find((item) => item.id === cartId);
  if (existingItem) {
    existingItem.quantity += 1;
  } else {
    cart.push({ id: cartId, name: cartName, price, image: cartImage, quantity: 1 });
  }
  saveCart(cart);
  renderCart();

  const feedback = document.querySelector("[data-cart-feedback]");
  if (feedback) feedback.textContent = `${cartName} added to your cart.`;
}

function updateCartQuantity(itemId, change) {
  const cart = readCart();
  const item = cart.find((entry) => entry.id === itemId);
  if (!item) return;

  item.quantity += change;
  saveCart(cart.filter((entry) => entry.quantity > 0));
  renderCart();
}

function renderCart() {
  const cart = readCart();
  const itemList = document.querySelector("[data-cart-items]");
  const summaryList = document.querySelector("[data-cart-summary]");
  const emptyMessage = document.querySelector(".checkout-empty");
  const itemCount = cart.reduce((total, item) => total + item.quantity, 0);
  const subtotal = cart.reduce((total, item) => total + item.price * item.quantity, 0);
  const tax = itemCount * taxPerItem;

  document.querySelectorAll(".cart-link").forEach((link) => {
    link.setAttribute("aria-label", itemCount ? `Shopping cart, ${itemCount} ${itemCount === 1 ? "item" : "items"}` : "Shopping cart");
    link.dataset.itemCount = String(itemCount);
  });

  if (!itemList || !summaryList || !emptyMessage) return;
  emptyMessage.hidden = itemCount > 0;
  itemList.replaceChildren();
  summaryList.replaceChildren();

  cart.forEach((item) => {
    const row = document.createElement("article");
    row.className = "checkout-item";

    const image = document.createElement("img");
    image.src = item.image;
    image.alt = "";

    const name = document.createElement("h2");
    name.textContent = item.name;

    const quantity = document.createElement("div");
    quantity.className = "checkout-quantity";

    const decrease = document.createElement("button");
    decrease.type = "button";
    decrease.textContent = "−";
    decrease.setAttribute("aria-label", `Remove one ${item.name}`);
    decrease.addEventListener("click", () => updateCartQuantity(item.id, -1));

    const amount = document.createElement("span");
    amount.textContent = String(item.quantity);
    amount.setAttribute("aria-label", `Quantity ${item.quantity}`);

    const increase = document.createElement("button");
    increase.type = "button";
    increase.textContent = "+";
    increase.setAttribute("aria-label", `Add one ${item.name}`);
    increase.addEventListener("click", () => updateCartQuantity(item.id, 1));

    quantity.append(decrease, amount, increase);
    row.append(image, name, quantity);
    itemList.append(row);

    const summaryRow = document.createElement("p");
    summaryRow.className = "checkout-summary-line";
    const summaryName = document.createElement("span");
    summaryName.textContent = `${item.name} × ${item.quantity}`;
    const summaryPrice = document.createElement("span");
    summaryPrice.textContent = currency.format(item.price * item.quantity);
    summaryRow.append(summaryName, summaryPrice);
    summaryList.append(summaryRow);
  });

  document.querySelector("[data-cart-count]").textContent = String(itemCount);
  document.querySelector("[data-cart-tax]").textContent = currency.format(tax);
  document.querySelector("[data-cart-total]").textContent = currency.format(subtotal + tax);
}

renderCart();
