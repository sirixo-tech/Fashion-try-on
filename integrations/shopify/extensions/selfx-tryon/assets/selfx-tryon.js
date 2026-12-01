(function () {
  if (window.selfxTryOnWidgetInstalled) return;
  window.selfxTryOnWidgetInstalled = true;

  function showState(button, ready, message, retry) {
    var block = button.closest(".selfx-tryon-block");
    var editor = block.dataset.selfxDesignMode === "true";
    button.dataset.selfxReady = ready ? "true" : "false";
    button.disabled = !ready;
    block.hidden = !ready && !editor;
    var status = block.querySelector(".selfx-tryon-status");
    if (status) {
      status.textContent = message || "";
      status.hidden = !message;
    }
    var retryButton = block.querySelector(".selfx-tryon-retry");
    if (retryButton) retryButton.hidden = !retry;
  }

  function check(button) {
    if (button.selfxChecking) return;
    showState(
      button,
      false,
      "Checking Try-On availability for this product...",
      false,
    );
    if (!button.dataset.selfxProductId && !button.dataset.selfxProductHandle) {
      showState(
        button,
        false,
        "Choose a product page to preview SelfX, or select a Product in this block.",
        false,
      );
      return;
    }
    var url;
    try {
      url = new URL(button.dataset.selfxLaunchUrl, window.location.origin);
      if (url.origin !== window.location.origin)
        throw new Error("Invalid launch URL");
    } catch {
      showState(
        button,
        false,
        "Clear the custom SelfX launch URL, or use a URL on this store.",
        false,
      );
      return;
    }
    url.searchParams.set("productId", button.dataset.selfxProductId || "");
    url.searchParams.set(
      "productHandle",
      button.dataset.selfxProductHandle || "",
    );
    url.searchParams.set("availability", "1");
    button.selfxChecking = true;
    var controller = new AbortController();
    var timeout = window.setTimeout(function () {
      controller.abort();
    }, 10000);
    fetch(url.toString(), {
      credentials: "same-origin",
      cache: "no-store",
      signal: controller.signal,
    })
      .then(function (response) {
        if (!response.ok) throw new Error("Availability check failed");
        return response.json();
      })
      .then(function (result) {
        if (result.available === true) {
          showState(button, true, "", false);
        } else {
          showState(
            button,
            false,
            "Try-On is unavailable for this product. In SelfX, confirm the Store is connected, sync the catalog, enable a supported clothing or jewellery product, and check available credits or PAYG.",
            true,
          );
        }
      })
      .catch(function () {
        showState(
          button,
          false,
          "SelfX could not verify this product. Check the Store connection and retry. The storefront button stays hidden until verification succeeds.",
          true,
        );
      })
      .finally(function () {
        window.clearTimeout(timeout);
        button.selfxChecking = false;
      });
  }
  window.selfxCheckTryOnButton = check;

  function initialize() {
    document
      .querySelectorAll(".selfx-tryon-button:not([data-selfx-checked])")
      .forEach(function (button) {
        button.dataset.selfxChecked = "true";
        check(button);
      });
  }
  function refresh() {
    if (document.visibilityState !== "hidden")
      document.querySelectorAll(".selfx-tryon-button").forEach(check);
  }
  initialize();
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", initialize, { once: true });
  window.addEventListener("focus", refresh);
  document.addEventListener("visibilitychange", refresh);
  document.addEventListener("shopify:section:load", refresh);
  document.addEventListener("click", function (event) {
    if (!(event.target instanceof Element)) return;
    var retry = event.target.closest(".selfx-tryon-retry");
    if (retry) {
      check(
        retry
          .closest(".selfx-tryon-block")
          .querySelector(".selfx-tryon-button"),
      );
      return;
    }
    var button = event.target.closest(".selfx-tryon-button");
    if (!button || button.disabled || button.dataset.selfxReady !== "true")
      return;
    var url = new URL(button.dataset.selfxLaunchUrl, window.location.origin);
    if (url.origin !== window.location.origin) return;
    url.searchParams.set("shop", button.dataset.selfxShop);
    url.searchParams.set("productId", button.dataset.selfxProductId || "");
    url.searchParams.set(
      "productHandle",
      button.dataset.selfxProductHandle || "",
    );
    url.searchParams.set("locale", button.dataset.selfxLocale || "en");
    window.open(url.toString(), "_blank", "noopener,noreferrer");
  });
})();
