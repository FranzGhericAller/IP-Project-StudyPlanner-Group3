// ============================================================================
// lib/callApi.js  (browser)
// The one function the pages and buttons use to call our own API.
//
//   const { ok, data } = await callApi("/api/tasks", "POST", { title: "Read ch. 3" });
//   if (!ok) show(data.message or data.errors)
//
// It ALWAYS returns { ok, data } and never throws, even if the server is off,
// so every caller can handle errors the same way.
// ============================================================================
export async function callApi(url, method, body) {
  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    // Some responses have no JSON body; treat those as {}.
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, data }; // res.ok is true for status 200-299
  } catch {
    // fetch itself failed: the server is off or there is no internet.
    return { ok: false, data: { message: "Could not reach the server. Try again." } };
  }
}
