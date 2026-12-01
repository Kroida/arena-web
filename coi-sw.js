"use strict";

// Não força a ativação de uma atualização enquanto uma sessão antiga estiver aberta.
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  const scope = self.registration.scope;
  if (url.origin !== self.location.origin || !url.href.startsWith(scope)) return;
  if (!["GET", "HEAD"].includes(request.method)) return;
  if (request.cache === "only-if-cached" && request.mode !== "same-origin") return;

  event.respondWith((async () => {
    // Revalida a aplicação e o bundle; o runtime versionado usa cache HTTP normal.
    const versioned = url.pathname.startsWith(new URL("vendor/js-dos-8.5.4/", scope).pathname);
    const response = await fetch(request, versioned ? {} : { cache: "no-cache" });
    if (["opaque", "opaqueredirect", "error"].includes(response.type) || response.status === 0) return response;
    const headers = new Headers(response.headers);
    headers.set("Cross-Origin-Opener-Policy", "same-origin");
    headers.set("Cross-Origin-Embedder-Policy", "require-corp");
    // O fetch entrega o corpo descomprimido; não reaproveita esses cabeçalhos.
    headers.delete("Content-Encoding");
    headers.delete("Content-Length");
    const body = request.method === "HEAD" || [204, 205, 304].includes(response.status) ? null : response.body;
    return new Response(body, { status: response.status, statusText: response.statusText, headers });
  })());
});
