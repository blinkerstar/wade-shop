(() => {
  const cfg = window.WADE_CONFIG || {};
  if (!cfg.supabaseUrl || cfg.supabaseUrl.startsWith("PON_AQUI") ||
      !cfg.supabaseKey || cfg.supabaseKey.startsWith("PON_AQUI")) {
    console.warn("WADE SYSTEM: configura js/config.js con tu URL y clave pública de Supabase.");
    window.wadeReady = false;
    return;
  }
  window.supabaseClient = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
  window.wadeReady = true;
})();
