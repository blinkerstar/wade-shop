window.WADE = {
  client() {
    if (!window.wadeReady || !window.supabaseClient) {
      alert("Primero configura Supabase en js/config.js.");
      throw new Error("Supabase no configurado");
    }
    return window.supabaseClient;
  },
  money(value, currency = "USD") {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(Number(value || 0));
  },
  escape(value = "") {
    return String(value).replace(/[&<>"']/g, c => ({
      "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
    }[c]));
  },
  cart() {
    try { return JSON.parse(localStorage.getItem("wade_cart") || "[]"); }
    catch { return []; }
  },
  saveCart(items) {
    localStorage.setItem("wade_cart", JSON.stringify(items));
    document.querySelectorAll("[data-cart-count]").forEach(el => el.textContent =
      items.reduce((n, item) => n + Number(item.quantity || 1), 0));
  },
  async isAdmin() {
    const db = this.client();
    const { data: { user } } = await db.auth.getUser();
    if (!user) return false;
    const { data } = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
    return data?.role === "admin";
  },
  async requireAdmin() {
    const db = this.client();
    const { data: { user } } = await db.auth.getUser();
    if (!user || !(await this.isAdmin())) {
      location.href = "login.html";
      return null;
    }
    return user;
  }
};
