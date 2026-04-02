const chatWindow = document.getElementById("chatWindow");
const askForm = document.getElementById("askForm");
const questionInput = document.getElementById("question");
const submitBtn = document.getElementById("submitBtn");
const clearBtn = document.getElementById("clearBtn");
const assistantToggle = document.getElementById("assistantToggle");
const assistantPanel = document.getElementById("assistantPanel");
const assistantClose = document.getElementById("assistantClose");
const apiBaseInput = document.getElementById("apiBase");
const maxResultsInput = document.getElementById("maxResults");
const chipButtons = document.querySelectorAll(".chip");

const API_BASE_STORAGE_KEY = "portfolio-rag-api-base";

function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function appendMessage(role, text, sources = []) {
  const msg = document.createElement("article");
  msg.className = role === "user" ? "msg user-msg" : "msg bot-msg";

  const formatted = escapeHtml(text).replaceAll("\n", "<br />");
  msg.innerHTML = `<p>${formatted}</p>`;

  if (sources.length > 0) {
    const sourceWrap = document.createElement("div");
    sourceWrap.className = "sources";

    sources.forEach((source) => {
      const tag = document.createElement("span");
      tag.textContent = source;
      sourceWrap.appendChild(tag);
    });

    msg.appendChild(sourceWrap);
  }

  chatWindow.appendChild(msg);
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

function formatSource(doc) {
  const metadata = doc && doc.metadata ? doc.metadata : {};
  const filename = metadata.filename || metadata.fileName || metadata.source || doc.id || "document";
  const score = typeof doc.score === "number" ? `score ${doc.score.toFixed(3)}` : "score -";
  return `${filename} | ${score}`;
}

function setSubmitting(isSubmitting) {
  submitBtn.disabled = isSubmitting;
  submitBtn.textContent = isSubmitting ? "질문 중..." : "질문하기";
}

function initApiBase() {
  const saved = localStorage.getItem(API_BASE_STORAGE_KEY);
  if (saved) {
    apiBaseInput.value = saved;
  }
}

function saveApiBase() {
  localStorage.setItem(API_BASE_STORAGE_KEY, apiBaseInput.value.trim());
}

apiBaseInput.addEventListener("change", saveApiBase);

function openAssistant() {
  assistantPanel.classList.remove("hidden");
  assistantToggle.setAttribute("aria-expanded", "true");
  assistantToggle.setAttribute("aria-label", "LLM Assistant 닫기");
  questionInput.focus();
}

function closeAssistant() {
  assistantPanel.classList.add("hidden");
  assistantToggle.setAttribute("aria-expanded", "false");
  assistantToggle.setAttribute("aria-label", "LLM Assistant 열기");
}

assistantToggle.addEventListener("click", () => {
  const isHidden = assistantPanel.classList.contains("hidden");
  if (isHidden) {
    openAssistant();
  } else {
    closeAssistant();
  }
});

assistantClose.addEventListener("click", closeAssistant);

chipButtons.forEach((button) => {
  button.addEventListener("click", () => {
    questionInput.value = button.textContent || "";
    questionInput.focus();
  });
});

clearBtn.addEventListener("click", () => {
  chatWindow.innerHTML = "";
});

askForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const query = questionInput.value.trim();
  if (!query) {
    return;
  }

  const apiBase = apiBaseInput.value.trim().replace(/\/$/, "");
  const maxResults = Number(maxResultsInput.value) || 3;

  appendMessage("user", query);
  questionInput.value = "";
  setSubmitting(true);

  try {
    const response = await fetch(`${apiBase}/api/v1/rag/query`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query,
        userId: "portfolio-web",
        maxResults,
      }),
    });

    let payload;
    try {
      payload = await response.json();
    } catch (parseError) {
      throw new Error("서버 응답을 JSON으로 읽지 못했습니다.");
    }

    if (!response.ok || !payload.success) {
      const errorMessage = payload && payload.error ? payload.error : "질의 처리에 실패했습니다.";
      throw new Error(errorMessage);
    }

    const answer = payload.data && payload.data.answer ? payload.data.answer : "응답이 비어 있습니다.";
    const documents = payload.data && payload.data.relevantDocuments ? payload.data.relevantDocuments : [];
    const sources = documents.slice(0, 5).map(formatSource);

    appendMessage("bot", answer, sources);
  } catch (error) {
    appendMessage("bot", `요청 실패: ${error.message}`);
  } finally {
    setSubmitting(false);
  }
});

initApiBase();
appendMessage("bot", "안녕하세요. 포트폴리오에 대해 질문해보세요. 예: 'CorkCharge에서 성능을 어떻게 개선했어?'");
