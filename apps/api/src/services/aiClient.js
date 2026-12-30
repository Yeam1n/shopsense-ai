const AI_URL = process.env.AI_SERVICE_URL || 'http://127.0.0.1:8001';

export async function askAI(path, payload) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), path === "/visual-search" ? 90000 : 12000);
  try {
    const response = await fetch(`${AI_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    if (!response.ok) throw new Error(`AI service returned ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}
