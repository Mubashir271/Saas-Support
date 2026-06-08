export function getStyles(primaryColor: string): string {
  return `
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }

    .widget-btn {
      position: fixed;
      bottom: 24px;
      right: 24px;
      width: 56px;
      height: 56px;
      border-radius: 50%;
      background: ${primaryColor};
      border: none;
      cursor: pointer;
      box-shadow: 0 4px 16px rgba(0,0,0,0.2);
      display: flex;
      align-items: center;
      justify-content: center;
      transition: transform 0.2s, box-shadow 0.2s;
      z-index: 9999;
    }
    .widget-btn:hover { transform: scale(1.05); box-shadow: 0 6px 20px rgba(0,0,0,0.25); }
    .widget-btn svg { width: 28px; height: 28px; fill: white; }

    .widget-panel {
      position: fixed;
      bottom: 90px;
      right: 24px;
      width: 360px;
      height: 520px;
      background: #fff;
      border-radius: 16px;
      box-shadow: 0 8px 40px rgba(0,0,0,0.18);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      z-index: 9999;
      transition: opacity 0.2s, transform 0.2s;
    }
    .widget-panel.hidden { opacity: 0; pointer-events: none; transform: translateY(12px); }

    .widget-header {
      background: ${primaryColor};
      color: white;
      padding: 16px;
      display: flex;
      align-items: center;
      gap: 10px;
      flex-shrink: 0;
    }
    .widget-header-avatar {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: rgba(255,255,255,0.3);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
      font-weight: bold;
    }
    .widget-header-info { flex: 1; }
    .widget-header-name { font-weight: 600; font-size: 15px; }
    .widget-header-status { font-size: 12px; opacity: 0.8; }

    .widget-messages {
      flex: 1;
      overflow-y: auto;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .msg {
      max-width: 80%;
      padding: 10px 13px;
      border-radius: 14px;
      font-size: 14px;
      line-height: 1.45;
      word-break: break-word;
    }
    .msg-bot, .msg-agent {
      align-self: flex-start;
      background: #f1f1f1;
      color: #222;
      border-bottom-left-radius: 4px;
    }
    .msg-agent { background: #e8f4ff; }
    .msg-user {
      align-self: flex-end;
      background: ${primaryColor};
      color: white;
      border-bottom-right-radius: 4px;
    }
    .msg-label { font-size: 11px; opacity: 0.6; margin-bottom: 3px; }
    .msg-error { background: #fff0f0; color: #cc0000; border: 1px solid #ffcccc; }

    .widget-input-area {
      padding: 12px;
      border-top: 1px solid #eee;
      display: flex;
      gap: 8px;
      flex-shrink: 0;
    }
    .widget-input {
      flex: 1;
      border: 1px solid #ddd;
      border-radius: 20px;
      padding: 8px 14px;
      font-size: 14px;
      outline: none;
      resize: none;
      line-height: 1.4;
      max-height: 100px;
    }
    .widget-input:focus { border-color: ${primaryColor}; }
    .widget-send {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: ${primaryColor};
      border: none;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      align-self: flex-end;
      transition: opacity 0.2s;
    }
    .widget-send:disabled { opacity: 0.5; cursor: not-allowed; }
    .widget-send svg { width: 18px; height: 18px; fill: white; }

    .typing { display: flex; gap: 4px; align-items: center; padding: 10px 13px; }
    .typing-dot { width: 7px; height: 7px; background: #999; border-radius: 50%; animation: bounce 1.2s infinite; }
    .typing-dot:nth-child(2) { animation-delay: 0.2s; }
    .typing-dot:nth-child(3) { animation-delay: 0.4s; }
    @keyframes bounce { 0%, 80%, 100% { transform: scale(0.8); opacity: 0.5; } 40% { transform: scale(1.1); opacity: 1; } }

    @media (max-width: 400px) {
      .widget-panel { width: calc(100vw - 16px); right: 8px; bottom: 80px; }
      .widget-btn { right: 16px; bottom: 16px; }
    }
  `;
}
