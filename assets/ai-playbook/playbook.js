(function(){
  // Repoint checkout here if this product moves to its own funnel.
  var PRODUCT = { fn: "ms-ai-ebook", page: "/ai-playbook/" };
  var cfg = window.MFM_CONFIG || {};
  var qs = new URLSearchParams(location.search);
  function call(body){
    return fetch(cfg.SUPABASE_URL + "/functions/v1/" + PRODUCT.fn, {
      method: "POST", headers: { "Content-Type": "application/json", apikey: cfg.SUPABASE_ANON_KEY }, body: JSON.stringify(body)
    }).then(function(r){ return r.json(); });
  }
  window.AIPlaybook = { call: call, qs: qs, product: PRODUCT };
  var btns = document.querySelectorAll("[data-buy]");
  btns.forEach(function(b){
    b.dataset.label = b.textContent;
    b.addEventListener("click", function(){
      var err = document.getElementById("buyErr");
      if (err) err.hidden = true;
      btns.forEach(function(x){ x.disabled = true; x.textContent = "Opening Secure Checkout..."; });
      var a = window.mfmGetAdAttribution && window.mfmGetAdAttribution();
      call({ action: "checkout", r: qs.get("r") || "", day: Number(qs.get("d") || 0), ad: (a && a.ad) || qs.get("ad") || "" })
        .then(function(d){ if (d && d.ok && d.url) { location.href = d.url; return; } throw new Error(); })
        .catch(function(){
          btns.forEach(function(x){ x.disabled = false; x.textContent = x.dataset.label; });
          if (err) { err.hidden = false; err.scrollIntoView({ block: "center" }); }
        });
    });
  });
  window.addEventListener("pageshow", function(){ btns.forEach(function(x){ x.disabled = false; x.textContent = x.dataset.label; }); });
})();
