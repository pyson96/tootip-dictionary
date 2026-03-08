const TOOLTIP_ID = "sentence-translate-tooltip";
const TOOLTIP_TEXT_ID = "sentence-translate-tooltip-text";
const TOOLTIP_CLOSE_ID = "sentence-translate-tooltip-close";
const MIN_TEXT_LENGTH = 2;
const MAX_TEXT_LENGTH = 300;

let tooltipEl = null;
let tooltipTextEl = null;
let tooltipCloseEl = null;
let hideTimer = null;
let lastRequestToken = 0;

function ensureTooltip() {
  if (tooltipEl) {
    return tooltipEl;
  }

  tooltipEl = document.createElement("div");
  tooltipEl.id = TOOLTIP_ID;
  tooltipEl.innerHTML = `
    <div class="stt-header">
      <span class="stt-title">번역</span>
      <button id="${TOOLTIP_CLOSE_ID}" type="button" aria-label="닫기">×</button>
    </div>
    <div id="${TOOLTIP_TEXT_ID}" class="stt-text"></div>
  `;

  document.documentElement.appendChild(tooltipEl);

  tooltipTextEl = tooltipEl.querySelector(`#${TOOLTIP_TEXT_ID}`);
  tooltipCloseEl = tooltipEl.querySelector(`#${TOOLTIP_CLOSE_ID}`);

  tooltipCloseEl.addEventListener("click", (event) => {
    event.stopPropagation();
    hideTooltip();
  });

  tooltipEl.addEventListener("mousedown", (event) => {
    event.stopPropagation();
  });

  return tooltipEl;
}

function clearHideTimer() {
  if (hideTimer) {
    clearTimeout(hideTimer);
    hideTimer = null;
  }
}

function scheduleHide(delay = 1500) {
  clearHideTimer();
  hideTimer = window.setTimeout(() => {
    hideTooltip();
  }, delay);
}

function hideTooltip() {
  clearHideTimer();
  const el = ensureTooltip();
  el.style.display = "none";
}

function setTooltipText(text) {
  ensureTooltip();
  tooltipTextEl.textContent = text;
}

function positionTooltip(rect) {
  const el = ensureTooltip();

  const scrollX = window.scrollX || window.pageXOffset;
  const scrollY = window.scrollY || window.pageYOffset;
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;

  el.style.visibility = "hidden";
  el.style.display = "block";

  const tooltipRect = el.getBoundingClientRect();
  const margin = 8;

  let left = rect.left + scrollX;
  let top = rect.bottom + scrollY + 10;

  if (left + tooltipRect.width > scrollX + viewportWidth - margin) {
    left = scrollX + viewportWidth - tooltipRect.width - margin;
  }
  if (left < scrollX + margin) {
    left = scrollX + margin;
  }

  if (top + tooltipRect.height > scrollY + viewportHeight - margin) {
    top = rect.top + scrollY - tooltipRect.height - 10;
  }
  if (top < scrollY + margin) {
    top = scrollY + margin;
  }

  el.style.left = `${left}px`;
  el.style.top = `${top}px`;
  el.style.visibility = "visible";
}

function showTooltip(text, rect) {
  setTooltipText(text);
  positionTooltip(rect);
}

function getSelectionInfo() {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) {
    return null;
  }

  const text = selection.toString().trim();
  if (!text) {
    return null;
  }

  const range = selection.getRangeAt(0);
  const rect = range.getBoundingClientRect();

  if (!rect || (rect.width === 0 && rect.height === 0)) {
    return null;
  }

  return { text, rect };
}

function shouldTranslate(text) {
  if (!text) {
    return false;
  }
  if (text.length < MIN_TEXT_LENGTH) {
    return false;
  }
  if (text.length > MAX_TEXT_LENGTH) {
    return false;
  }
  return true;
}

async function requestTranslation(text) {
  return chrome.runtime.sendMessage({
    type: "TRANSLATE_TEXT",
    text
  });
}

async function handleSelectionTranslate() {
  const selectionInfo = getSelectionInfo();
  if (!selectionInfo) {
    hideTooltip();
    return;
  }

  const { text, rect } = selectionInfo;

  if (!shouldTranslate(text)) {
    hideTooltip();
    return;
  }

  const currentToken = ++lastRequestToken;
  showTooltip("번역 중...", rect);

  try {
    const response = await requestTranslation(text);

    if (currentToken !== lastRequestToken) {
      return;
    }

    if (!response || !response.success) {
      showTooltip("번역 실패", rect);
      scheduleHide(2000);
      return;
    }

    const translatedText = (response.translated_text || "").trim();
    if (!translatedText) {
      showTooltip("번역 결과가 없습니다.", rect);
      scheduleHide(2000);
      return;
    }

    showTooltip(translatedText, rect);
  } catch (error) {
    console.error("Tooltip translate error:", error);
    if (currentToken !== lastRequestToken) {
      return;
    }
    showTooltip("오류가 발생했습니다.", rect);
    scheduleHide(2000);
  }
}

function isClickInsideTooltip(target) {
  const el = ensureTooltip();
  return el.contains(target);
}

function setupEvents() {
  document.addEventListener("mousedown", (event) => {
    if (!isClickInsideTooltip(event.target)) {
      hideTooltip();
    }
  });

  document.addEventListener("mouseup", () => {
    window.setTimeout(() => {
      handleSelectionTranslate();
    }, 10);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      hideTooltip();
    }
  });

  window.addEventListener(
    "scroll",
    () => {
      hideTooltip();
    },
    true
  );

  window.addEventListener("blur", () => {
    hideTooltip();
  });
}

(function init() {
  ensureTooltip();
  setupEvents();
})();