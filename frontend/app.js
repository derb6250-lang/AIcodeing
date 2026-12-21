/*
 * AI 聊天助手 - 前端逻辑
 *
 * 关于 axios / fetch 的说明：
 *   浏览器里的 axios 基于 XHR，无法读取流式响应体；而聊天需要打字机效果，
 *   所以「发送消息」用原生 fetch + ReadableStream 读取 SSE 流。
 *   axios 用于健康检查等普通请求（见 pingHealth）。
 *   API_BASE 留空表示同源（由 Flask 托管）；若直接双击打开 index.html，
 *   请改成 "http://127.0.0.1:5000"。
 */
const API_BASE = "";

const chatArea = document.getElementById("chatArea");
const input = document.getElementById("input");
const sendBtn = document.getElementById("sendBtn");
const clearBtn = document.getElementById("clearBtn");
const welcome = document.querySelector(".welcome");
const statusEl = document.querySelector(".status");

let messages = []; // 会话历史 {role, content}
let streaming = false;

function scrollToBottom() {
  chatArea.scrollTop = chatArea.scrollHeight;
}

function setStatus(text, online) {
  statusEl.innerHTML = `<i class="status-dot${online ? "" : " off"}"></i>${text}`;
}

function appendMessage(role, content) {
  if (welcome) welcome.style.display = "none";
  const row = document.createElement("div");
  row.className = `msg msg-${role}`;

  if (role === "assistant") {
    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.textContent = "🤖";
    row.appendChild(avatar);
  }

  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = content;
  row.appendChild(bubble);

  chatArea.appendChild(row);
  scrollToBottom();
  return bubble;
}

function setSending(on) {
  sendBtn.disabled = on;
  sendBtn.textContent = on ? "回复中…" : "发送";
}

function autoResize() {
  input.style.height = "auto";
  input.style.height = Math.min(input.scrollHeight, 160) + "px";
}

async function sendMessage() {
  const text = input.value.trim();
  if (!text || streaming) return;

  messages.push({ role: "user", content: text });
  appendMessage("user", text);
  input.value = "";
  autoResize();

  const bubble = appendMessage("assistant", "");
  bubble.classList.add("typing");
  let full = "";
  streaming = true;
  setSending(true);

  try {
    const res = await fetch(API_BASE + "/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `请求失败（${res.status}）`);
    }

    bubble.classList.remove("typing");
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop();
      for (const line of lines) {
        const t = line.trim();
        if (!t.startsWith("data:")) continue;
        const payload = t.slice(5).trim();
        if (payload === "[DONE]") continue;
        try {
          const json = JSON.parse(payload);
          if (json.error) {
            throw new Error(json.error);
          }
          const delta = json.choices?.[0]?.delta?.content;
          if (delta) {
            full += delta;
            bubble.textContent = full;
            scrollToBottom();
          }
        } catch (e) {
          if (e instanceof SyntaxError) continue; // 忽略解析失败的片段
          throw e;
        }
      }
    }
  } catch (err) {
    bubble.textContent = full
      ? `${full}\n\n（出错了：${err.message}）`
      : `出错了：${err.message}`;
    bubble.classList.remove("typing");
    scrollToBottom();
  } finally {
    bubble.classList.remove("typing");
    streaming = false;
    setSending(false);
    if (full) messages.push({ role: "assistant", content: full });
    input.focus();
  }
}

// axios 健康检查（后端是否在线）
async function pingHealth() {
  try {
    const { data } = await axios.get(API_BASE + "/api/health");
    if (data?.status === "ok") setStatus("GLM 在线", true);
  } catch {
    setStatus("后端未连接", false);
  }
}

sendBtn.addEventListener("click", sendMessage);

input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

input.addEventListener("input", autoResize);

clearBtn.addEventListener("click", () => {
  if (streaming) return;
  messages = [];
  chatArea.querySelectorAll(".msg").forEach((n) => n.remove());
  if (welcome) welcome.style.display = "";
  input.focus();
});

pingHealth();
