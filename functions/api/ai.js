
const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  }
});

export async function onRequestPost({ request, env }) {
  try {
    if (!env.DEEPSEEK_API_KEY) {
      return json({ error: "服务器尚未配置 AI 密钥" }, 503);
    }

    const contentType = request.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      return json({ error: "请求格式不正确" }, 415);
    }

    const body = await request.json();
    const prompt = typeof body.prompt === "string" ? body.prompt : "";

    if (!prompt.trim()) return json({ error: "缺少分析内容" }, 400);
    if (prompt.length > 40000) {
      return json({ error: "提交内容过长，请减少作答记录后重试" }, 413);
    }

    const upstream = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${env.DEEPSEEK_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.7,
        max_tokens: 2200
      })
    });

    const result = await upstream.json().catch(() => ({}));

    if (!upstream.ok) {
      console.error("DeepSeek error", upstream.status);
      return json({
        error: upstream.status === 429
          ? "AI 请求较频繁，请稍后再试"
          : "AI 服务暂时不可用，请稍后重试"
      }, 502);
    }

    const text = result?.choices?.[0]?.message?.content;
    if (typeof text !== "string" || !text.trim()) {
      return json({ error: "AI 没有返回有效内容" }, 502);
    }

    return json({ text });
  } catch (error) {
    console.error("AI function error", error);
    return json({ error: "服务器处理请求时出错，请稍后重试" }, 500);
  }
}
