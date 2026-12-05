type Options = RequestInit & { timeoutMs?: number; retries?: number };

/** fetch com tempo limite e novas tentativas (com espera crescente) para falhas de rede e 5xx. */
export async function fetchWithRetry(url: string, { timeoutMs = 8000, retries = 2, ...init }: Options = {}) {
  for (let attempt = 0; ; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, { ...init, signal: controller.signal });
      if (response.status < 500 || attempt >= retries) {
        return response;
      }
    } catch (error) {
      if (attempt >= retries) {
        throw error;
      }
    } finally {
      clearTimeout(timer);
    }

    await new Promise((resolve) => setTimeout(resolve, 600 * 2 ** attempt));
  }
}
