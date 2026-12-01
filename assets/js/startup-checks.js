// Verifica o pacote sem baixar o jogo duas vezes.
export async function checkBundle(url, {fetcher = fetch, timeoutMs = 15000} = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response;
  try {
    response = await fetcher(url, {method: "HEAD", cache: "no-cache", signal: controller.signal});
  } catch (error) {
    if (controller.signal.aborted) throw new Error("Tempo limite ao verificar o jogo. Tente novamente.");
    throw new Error("Não foi possível acessar o jogo. Verifique a conexão e tente novamente.", {cause: error});
  } finally {
    clearTimeout(timer);
  }
  if (response.status === 404) throw new Error("Pacote do Arena indisponível (HTTP 404). Tente novamente mais tarde.");
  if (!response.ok) throw new Error(`Servidor do jogo indisponível (HTTP ${response.status}). Tente novamente.`);
  const type = response.headers.get("Content-Type") ?? "";
  if (/^(text\/html|application\/xhtml\+xml)/i.test(type) || response.headers.get("Content-Length") === "0") {
    throw new Error("O servidor não retornou um pacote válido do Arena.");
  }
}
