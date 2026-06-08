import { fetchWidgetConfig, startSession, sendMessage, setToken, getConversationId, connectSSE } from './services/api';
import { getStyles } from './components/styles';

const CHAT_ICON = `<svg viewBox="0 0 24 24"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/></svg>`;
const CLOSE_ICON = `<svg viewBox="0 0 24 24"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>`;
const SEND_ICON = `<svg viewBox="0 0 24 24"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>`;

function getSessionId(): string {
  let id = sessionStorage.getItem('__sw_sid');
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem('__sw_sid', id);
  }
  return id;
}

async function init(): Promise<void> {
  // Read config from script tag — works for both IIFE (currentScript) and module dev mode
  const script = (document.currentScript as HTMLScriptElement | null)
    ?? document.querySelector('script[data-client-id]');

  const clientId = script?.getAttribute('data-client-id')
    ?? new URLSearchParams(window.location.search).get('client_id')
    ?? '';
  const userId = script?.getAttribute('data-user-id') ?? undefined;
  const userEmail = script?.getAttribute('data-user-email') ?? undefined;

  if (!clientId) {
    console.error('[SaaSWidget] Missing data-client-id attribute');
    return;
  }

  // Fetch widget config
  let config: Awaited<ReturnType<typeof fetchWidgetConfig>>;
  try {
    config = await fetchWidgetConfig(clientId);
  } catch {
    console.error('[SaaSWidget] Failed to load widget config');
    return;
  }

  // Create Shadow DOM host
  const host = document.createElement('div');
  host.id = 'saas-widget-host';
  document.body.appendChild(host);

  const shadow = host.attachShadow({ mode: 'open' });

  // Inject styles
  const styleEl = document.createElement('style');
  styleEl.textContent = getStyles(config.primary_color);
  shadow.appendChild(styleEl);

  // Toggle button
  const btn = document.createElement('button');
  btn.className = 'widget-btn';
  btn.innerHTML = CHAT_ICON;
  btn.setAttribute('aria-label', 'Open chat');
  shadow.appendChild(btn);

  // Chat panel
  const panel = document.createElement('div');
  panel.className = 'widget-panel hidden';
  panel.innerHTML = `
    <div class="widget-header">
      <div class="widget-header-avatar">${config.bot_name[0].toUpperCase()}</div>
      <div class="widget-header-info">
        <div class="widget-header-name">${config.bot_name}</div>
        <div class="widget-header-status">Online</div>
      </div>
    </div>
    <div class="widget-messages" id="messages"></div>
    <div class="widget-input-area">
      <textarea class="widget-input" id="input" placeholder="${config.placeholder_text}" rows="1"></textarea>
      <button class="widget-send" id="send" aria-label="Send">${SEND_ICON}</button>
    </div>
  `;
  shadow.appendChild(panel);

  const messagesEl = shadow.getElementById('messages')!;
  const inputEl = shadow.getElementById('input') as HTMLTextAreaElement;
  const sendBtn = shadow.getElementById('send') as HTMLButtonElement;

  let isOpen = false;
  let sessionReady = false;
  let isWaiting = false;

  function addMessage(role: 'bot' | 'user' | 'agent', content: string): void {
    const wrap = document.createElement('div');

    if (role === 'user') {
      wrap.innerHTML = `<div class="msg msg-user">${escapeHtml(content)}</div>`;
    } else if (role === 'agent') {
      wrap.innerHTML = `<div class="msg msg-agent"><div class="msg-label">Agent</div>${escapeHtml(content)}</div>`;
    } else {
      wrap.innerHTML = `<div class="msg msg-bot">${escapeHtml(content)}</div>`;
    }

    messagesEl.appendChild(wrap);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function showTyping(): HTMLElement {
    const el = document.createElement('div');
    el.className = 'msg msg-bot';
    el.innerHTML = `<div class="typing"><span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span></div>`;
    messagesEl.appendChild(el);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return el;
  }

  function escapeHtml(s: string): string {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/\n/g, '<br>');
  }

  async function ensureSession(): Promise<void> {
    if (sessionReady) return;
    const sessionId = getSessionId();
    try {
      const { token, conversation_id } = await startSession({ clientId, sessionId, userId, userEmail });
      setToken(token, conversation_id);
      sessionReady = true;

      // Connect SSE for agent replies
      connectSSE((content) => {
        addMessage('agent', content);
      });
    } catch {
      addMessage('bot', 'Connection error. Please try again later.');
    }
  }

  async function handleSend(): Promise<void> {
    const text = inputEl.value.trim();
    if (!text || isWaiting) return;

    inputEl.value = '';
    inputEl.style.height = 'auto';
    isWaiting = true;
    sendBtn.disabled = true;

    addMessage('user', text);
    const typing = showTyping();

    try {
      const result = await sendMessage(text);
      typing.remove();
      addMessage('bot', result.message);

      if (result.escalation_message) {
        addMessage('bot', result.escalation_message);
      }
    } catch {
      typing.remove();
      const errEl = document.createElement('div');
      errEl.innerHTML = `<div class="msg msg-error">Failed to send. Please try again.</div>`;
      messagesEl.appendChild(errEl);
    } finally {
      isWaiting = false;
      sendBtn.disabled = false;
    }
  }

  // Toggle panel
  btn.addEventListener('click', async () => {
    isOpen = !isOpen;
    panel.classList.toggle('hidden', !isOpen);
    btn.innerHTML = isOpen ? CLOSE_ICON : CHAT_ICON;

    if (isOpen) {
      await ensureSession();
      if (messagesEl.children.length === 0) {
        addMessage('bot', config.welcome_message);
      }
      inputEl.focus();
    }
  });

  // Send on button click
  sendBtn.addEventListener('click', handleSend);

  // Send on Enter (Shift+Enter = newline)
  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  });

  // Auto-resize textarea
  inputEl.addEventListener('input', () => {
    inputEl.style.height = 'auto';
    inputEl.style.height = Math.min(inputEl.scrollHeight, 100) + 'px';
  });
}

// Bootstrap
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
