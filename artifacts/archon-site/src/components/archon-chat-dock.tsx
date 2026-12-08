import { useEffect, useId, useRef } from "react";
import { Clipboard, Mic, MicOff, Send, Trash2, X } from "lucide-react";
import type { MobileInputModality } from "@/prototypes/day27/mobile-prompt-bridge";

export type ArchonChatMessage = {
  id: string;
  ledgerId?: string;
  receiptId?: string;
  rawOutput?: string | null;
  role: "user" | "assistant";
  text: string;
  detail?: string;
  copyStatus?: "copied" | "error" | null;
};

export interface ArchonChatDockProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  messages: ArchonChatMessage[];
  draft: string;
  onDraftChange: (draft: string) => void;
  onPromptModality: (modality: MobileInputModality) => void;
  onSubmit: () => void;
  onClear: () => void;
  onExportLedger: () => void;
  onCopy: (messageId: string) => void;
  ledgerCount: number;
  canSend: boolean;
  busy: boolean;
  modelReady: boolean;
  status: string;
  error: string | null;
  promptByteCount: number;
  promptByteLimit: number;
  speechSupported: boolean;
  speechConsent: boolean;
  listening: boolean;
  speechStatus: string;
  onSpeechConsentChange: (consented: boolean) => void;
  onSpeechToggle: () => void;
}

export function ArchonChatDock({
  open,
  onOpenChange,
  messages,
  draft,
  onDraftChange,
  onPromptModality,
  onSubmit,
  onClear,
  onExportLedger,
  onCopy,
  ledgerCount,
  canSend,
  busy,
  modelReady,
  status,
  error,
  promptByteCount,
  promptByteLimit,
  speechSupported,
  speechConsent,
  listening,
  speechStatus,
  onSpeechConsentChange,
  onSpeechToggle,
}: ArchonChatDockProps) {
  const instanceId = useId().replace(/:/g, "");
  const launcherRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const previouslyOpenRef = useRef(false);
  const titleId = `${instanceId}-title`;
  const promptId = `${instanceId}-prompt`;
  const speechWarningId = `${instanceId}-speech-warning`;
  const noRemoteId = `${instanceId}-no-remote`;

  useEffect(() => {
    if (open && !previouslyOpenRef.current) {
      headingRef.current?.focus();
      requestAnimationFrame(() => {
        document.getElementById("archon-chat")?.scrollIntoView({ block: "start", behavior: "instant" });
      });
    }
    if (!open && previouslyOpenRef.current) launcherRef.current?.focus();
    previouslyOpenRef.current = open;
  }, [open]);

  useEffect(() => {
    const transcript = transcriptRef.current;
    if (transcript) transcript.scrollTop = transcript.scrollHeight;
  }, [messages]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (canSend && !busy) onSubmit();
  };

  const handlePromptKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      if (canSend && !busy) onSubmit();
    }
  };

  return (
    <aside id="archon-chat" className="archon-chat-dock" data-testid="archon-chat-dock">
      {!open ? (
        <button
          ref={launcherRef}
          type="button"
          className="archon-chat-launch"
          onClick={() => onOpenChange(true)}
          aria-label="Open local chat"
          aria-expanded={false}
          aria-controls={`${instanceId}-panel`}
          data-testid="button-chat-open"
        >
          <span className="archon-chat-launch-mark" aria-hidden="true">A</span>
          <span className="archon-chat-launch-label">Open local chat</span>
          <span className="archon-chat-launch-label-short" aria-hidden="true">Chat</span>
          <span className="archon-chat-live-dot" aria-hidden="true" />
        </button>
      ) : (
        <section
          id={`${instanceId}-panel`}
          className="archon-chat-panel"
          aria-labelledby={titleId}
          data-testid="panel-archon-chat"
        >
          <header className="archon-chat-header">
            <div className="archon-chat-heading">
              <span className="archon-chat-kicker">LOCAL TEST INSTRUMENT</span>
               <h2 id={titleId} ref={headingRef} tabIndex={-1}>Archon chat</h2>
              <p className="archon-chat-model-state" data-testid="status-model-ready">
                <span className={modelReady ? "archon-chat-live-dot" : "archon-chat-live-dot is-offline"} aria-hidden="true" />
                {modelReady ? "Local model ready" : "Local model not ready"}
              </p>
            </div>
            <button
              type="button"
              className="archon-chat-icon-button"
              onClick={() => onOpenChange(false)}
              aria-label="Close Archon chat"
              data-testid="button-chat-close"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </header>

          <div className="archon-chat-notes">
            <p id={noRemoteId} className="archon-chat-note">
              <strong>Local inference only.</strong> If the model is unavailable, this demo does not send your prompt to a remote model.
            </p>
            <p className="archon-chat-note">
              This chat uses the public 94,528-parameter BPE pilot, not the unbuilt 2B model. It stores experimental 8-bit weights but dequantizes them for floating-point computation.
            </p>
            <p className="archon-chat-warning">
              Local receipts save full SHA-256 digests, not prompt text. A digest is not secrecy: do not enter sensitive prompts.
            </p>
            <p id={speechWarningId} className="archon-chat-warning">
              Browser speech recognition may send audio to your browser or its vendor and may not work offline. Archon does not store that audio.
            </p>
            <nav className="archon-chat-nav" aria-label="Related Archon tests">
              <a href="#g4lo-math" className="archon-chat-link">G4LO math check</a>
              <a href="#benchmark-lab" className="archon-chat-link">Timing and manual battery tests</a>
            </nav>
          </div>

          <div
            className="archon-chat-status"
            role="status"
            aria-live="polite"
            aria-atomic="true"
            data-testid="status-chat-live"
          >
            {busy ? `A local model task is in progress. ${status}` : status}
          </div>
          {!modelReady && (
            <p className="archon-chat-note px-4 pb-2" data-testid="chat-load-guidance">
              Load both verified model files before running chat.{" "}
              <a href="#shared-model-loader" className="archon-chat-link">Go to the Device Lab model loader</a>.
              Nothing downloads automatically.
            </p>
          )}

          {error && (
            <p className="archon-chat-error" role="alert" data-testid="status-chat-error">
              {error}
            </p>
          )}

          <div
            ref={transcriptRef}
            className="archon-chat-transcript"
            role="log"
            aria-label="Conversation"
            aria-relevant="additions text"
            data-testid="list-chat-messages"
          >
            {messages.length === 0 ? (
              <div className="archon-chat-empty" data-testid="status-chat-empty">
                <span className="archon-chat-empty-index" aria-hidden="true">00</span>
                <p>No messages yet.</p>
                <span>Ask a short question, then inspect the raw output.</span>
              </div>
            ) : (
              messages.map((message) => (
                <article
                  key={message.id}
                  className={`archon-chat-message ${message.role === "user" ? "is-user" : "is-assistant"}`}
                  data-testid={`message-chat-${message.id}`}
                >
                  <div className="archon-chat-message-topline">
                    <span className="archon-chat-role">{message.role === "user" ? "YOU" : "ARCHON / RAW OUTPUT"}</span>
                    <button
                      type="button"
                      className="archon-chat-copy"
                      onClick={() => onCopy(message.id)}
                      aria-label={`Copy ${message.role === "user" ? "your" : "Archon's"} message`}
                      data-testid={`button-copy-message-${message.id}`}
                    >
                      <Clipboard size={14} aria-hidden="true" />
                      <span>Copy</span>
                    </button>
                  </div>
                  <p className="archon-chat-message-text">{message.text}</p>
                  {message.detail && (
                    <p className="archon-chat-message-detail" data-testid={`detail-chat-message-${message.id}`}>
                      {message.detail}
                    </p>
                  )}
                  {message.copyStatus && (
                    <p
                      className={`archon-chat-copy-result ${message.copyStatus === "error" ? "is-error" : ""}`}
                      role={message.copyStatus === "error" ? "alert" : "status"}
                      data-testid={`status-copy-message-${message.id}`}
                    >
                      {message.copyStatus === "copied" ? "Copied to clipboard." : "Copy failed. Select and copy the text manually."}
                    </p>
                  )}
                </article>
              ))
            )}
          </div>

          <div className="archon-chat-tools">
            <div className="archon-chat-speech">
              <label className="archon-chat-consent" htmlFor={`${instanceId}-speech-consent`}>
                <input
                  id={`${instanceId}-speech-consent`}
                  type="checkbox"
                  checked={speechConsent}
                  disabled={!speechSupported}
                  onChange={(event) => onSpeechConsentChange(event.currentTarget.checked)}
                  data-testid="input-speech-consent"
                />
                <span>Allow browser speech recognition</span>
              </label>
              <button
                type="button"
                className="archon-chat-speech-button"
                onClick={onSpeechToggle}
                disabled={!speechSupported || !speechConsent}
                aria-pressed={listening}
                aria-describedby={speechWarningId}
                data-testid="button-speech-toggle"
              >
                {listening ? <MicOff size={16} aria-hidden="true" /> : <Mic size={16} aria-hidden="true" />}
                {listening ? "Stop listening" : "Start listening"}
              </button>
              <p className="archon-chat-speech-status" role="status" aria-live="polite" data-testid="status-speech">
                {!speechSupported ? "Speech recognition is not available in this browser." : speechStatus}
              </p>
            </div>
          </div>

          <form className="archon-chat-composer" onSubmit={handleSubmit}>
            <label htmlFor={promptId} className="archon-chat-prompt-label">Prompt</label>
            <textarea
              id={promptId}
              className="archon-chat-textarea"
              value={draft}
              onChange={(event) => {
                const nativeEvent = event.nativeEvent as InputEvent;
                onPromptModality(
                  nativeEvent.inputType === "insertFromPaste"
                    ? "native-paste"
                    : "unknown",
                );
                onDraftChange(event.currentTarget.value);
              }}
              onKeyDown={handlePromptKeyDown}
              placeholder="Write a prompt…"
              rows={3}
              maxLength={undefined}
              aria-describedby={`${noRemoteId} ${instanceId}-byte-count`}
              data-testid="input-chat-prompt"
            />
            <div className="archon-chat-composer-meta">
              <span id={`${instanceId}-byte-count`} data-testid="status-prompt-byte-count">
                {promptByteCount} / {promptByteLimit} bytes
              </span>
              <span>Typing, paste, and keyboard dictation use this native field. The source stays unknown unless the browser reports paste or optional speech.</span>
            </div>
            <div className="archon-chat-actions">
              <button
                type="button"
                className="archon-chat-clear"
                onClick={onClear}
                disabled={messages.length === 0 || busy}
                data-testid="button-chat-clear"
              >
                <Trash2 size={15} aria-hidden="true" />
                Clear
              </button>
              <button
                type="button"
                className="archon-chat-export"
                onClick={onExportLedger}
                disabled={ledgerCount === 0 || busy}
                data-testid="button-chat-export-ledger"
              >
                Export metadata ({ledgerCount})
              </button>
              <span className="archon-chat-shortcut">⌘/Ctrl + Enter to send</span>
              <button
                type="submit"
                className="archon-chat-send"
                disabled={!canSend || busy}
                data-testid="button-chat-submit"
              >
                <Send size={15} aria-hidden="true" />
                {busy ? "Working…" : "RUN"}
              </button>
            </div>
          </form>
        </section>
      )}
      <style>{`
        .archon-chat-dock {
          --chat-page: var(--morgan-page, #11120f);
          --chat-panel: var(--morgan-panel, #1b1c18);
          --chat-ink: var(--morgan-ink, #f4f0df);
          --chat-muted: var(--morgan-muted, #b7b5a8);
          --chat-line: var(--morgan-line, #57584e);
          --chat-cyan: var(--c64-cyan, #70a4b2);
          --chat-yellow: var(--c64-yellow, #b8c76f);
          --chat-blue: var(--c64-blue, #352879);
          position: relative;
          z-index: auto;
          display: flex;
          width: min(100%, 1440px);
          justify-content: flex-end;
          margin: 1.25rem auto;
          padding-right: max(1rem, env(safe-area-inset-right));
          padding-left: max(1rem, env(safe-area-inset-left));
          color: var(--chat-ink);
          font-family: var(--app-font-sans, system-ui, sans-serif);
        }
        .archon-chat-dock *, .archon-chat-dock *::before, .archon-chat-dock *::after { box-sizing: border-box; }
        .archon-chat-dock button, .archon-chat-dock textarea, .archon-chat-dock input { font: inherit; }
        .archon-chat-dock button { color: inherit; cursor: pointer; }
        .archon-chat-dock button:disabled { cursor: not-allowed; opacity: .52; }
        .archon-chat-dock button:focus-visible, .archon-chat-dock textarea:focus-visible, .archon-chat-dock input:focus-visible {
          outline: 3px solid var(--chat-yellow);
          outline-offset: 3px;
        }
        .archon-chat-launch {
          display: inline-flex; min-height: 52px; align-items: center; gap: .7rem;
          border: 1px solid var(--chat-cyan); border-radius: 2px; background: var(--chat-blue);
          padding: .55rem 1rem; font-size: .95rem; font-weight: 700;
          box-shadow: 4px 4px 0 var(--chat-line); transition: transform .16s ease, box-shadow .16s ease;
        }
        .archon-chat-launch:hover { transform: translate(-1px, -1px); box-shadow: 5px 5px 0 var(--chat-line); }
        .archon-chat-launch-mark {
          display: grid; width: 29px; height: 29px; place-items: center;
          border: 1px solid var(--chat-cyan); color: var(--chat-yellow);
          font-family: var(--app-font-mono, monospace); font-size: .85rem;
        }
        .archon-chat-launch-label-short { display: none; }
        .archon-chat-live-dot { display: inline-block; width: 8px; height: 8px; flex: 0 0 8px; border-radius: 50%; background: var(--chat-yellow); }
        .archon-chat-live-dot.is-offline { background: var(--chat-line); }
        .archon-chat-panel {
          display: flex; flex-direction: column; width: min(440px, calc(100vw - 2rem));
          max-height: min(760px, calc(100dvh - 2rem - env(safe-area-inset-top)));
          overflow: hidden; border: 1px solid var(--chat-cyan); border-top: 3px solid var(--chat-yellow);
          background: var(--chat-panel); box-shadow: 8px 8px 0 rgb(0 0 0 / .42);
          padding-bottom: env(safe-area-inset-bottom);
          animation: archon-chat-enter .18s ease-out both;
        }
        .archon-chat-header { display: flex; justify-content: space-between; gap: 1rem; align-items: flex-start; padding: 1rem 1rem .8rem; border-bottom: 1px solid var(--chat-line); }
        .archon-chat-kicker { font-family: var(--app-font-mono, monospace); font-size: .68rem; letter-spacing: .13em; color: var(--chat-yellow); }
        .archon-chat-heading h2 { margin: .15rem 0 0; font-family: var(--app-font-sans, system-ui, sans-serif); font-size: 1.5rem; line-height: 1.2; letter-spacing: -.03em; }
        .archon-chat-model-state { display: flex; align-items: center; gap: .5rem; margin: .45rem 0 0; color: var(--chat-muted); font-size: .82rem; }
        .archon-chat-icon-button { display: grid; width: 44px; height: 44px; flex: 0 0 44px; place-items: center; border: 1px solid var(--chat-line); background: transparent; }
        .archon-chat-icon-button:hover { color: var(--chat-yellow); border-color: var(--chat-yellow); }
        .archon-chat-notes { display: grid; gap: .55rem; padding: .75rem 1rem; border-bottom: 1px solid var(--chat-line); }
        .archon-chat-note, .archon-chat-warning { margin: 0; color: var(--chat-muted); font-size: .8rem; line-height: 1.5; }
        .archon-chat-note strong { color: var(--chat-cyan); }
        .archon-chat-link { color: var(--chat-yellow); text-decoration: underline; text-underline-offset: 3px; }
        .archon-chat-warning { border-left: 2px solid var(--chat-yellow); padding-left: .6rem; }
        .archon-chat-nav { display: flex; flex-wrap: wrap; gap: .35rem 1rem; font-size: .76rem; }
        .archon-chat-status { min-height: 38px; padding: .55rem 1rem; color: var(--chat-yellow); font-family: var(--app-font-mono, monospace); font-size: .76rem; }
        .archon-chat-error { margin: 0 .8rem .5rem; border-left: 3px solid #d38a79; background: rgb(211 138 121 / .1); padding: .55rem .65rem; color: #f0b4a1; font-size: .85rem; }
        .archon-chat-transcript { display: flex; min-height: 0; flex: 1 1 auto; flex-direction: column; gap: .7rem; overflow-y: auto; overscroll-behavior: contain; padding: .25rem 1rem .8rem; }
        .archon-chat-empty { display: grid; grid-template-columns: 2.3rem 1fr; column-gap: .8rem; align-content: center; min-height: 100px; border: 1px dashed var(--chat-line); padding: .85rem; color: var(--chat-muted); }
        .archon-chat-empty-index { grid-row: span 2; align-self: center; color: var(--chat-yellow); font-family: var(--app-font-mono, monospace); font-size: 1.1rem; }
        .archon-chat-empty p { margin: 0; color: var(--chat-ink); font-weight: 650; }
        .archon-chat-empty span:last-child { font-size: .8rem; }
        .archon-chat-message { border: 1px solid var(--chat-line); padding: .7rem .75rem; }
        .archon-chat-message.is-user { border-left: 3px solid var(--chat-yellow); background: color-mix(in srgb, var(--chat-yellow) 6%, transparent); }
        .archon-chat-message.is-assistant { border-left: 3px solid var(--chat-cyan); background: color-mix(in srgb, var(--chat-cyan) 7%, transparent); }
        .archon-chat-message-topline { display: flex; justify-content: space-between; align-items: center; gap: .5rem; }
        .archon-chat-role { color: var(--chat-cyan); font-family: var(--app-font-mono, monospace); font-size: .68rem; letter-spacing: .08em; }
        .archon-chat-copy { display: inline-flex; min-height: 44px; align-items: center; gap: .4rem; border: 1px solid transparent; background: transparent; padding: .35rem .5rem; color: var(--chat-muted) !important; font-size: .78rem; }
        .archon-chat-copy:hover { border-color: var(--chat-line); color: var(--chat-yellow) !important; }
        .archon-chat-message-text { margin: .25rem 0 0; white-space: pre-wrap; overflow-wrap: anywhere; font-size: .94rem; line-height: 1.55; }
        .archon-chat-message-detail { margin: .45rem 0 0; border-top: 1px solid var(--chat-line); padding-top: .35rem; color: var(--chat-muted); font-family: var(--app-font-mono, monospace); font-size: .7rem; line-height: 1.45; }
        .archon-chat-copy-result { margin: .45rem 0 0; color: var(--chat-yellow); font-size: .78rem; }
        .archon-chat-copy-result.is-error { color: #f0b4a1; }
        .archon-chat-tools { padding: .65rem 1rem; border-top: 1px solid var(--chat-line); }
        .archon-chat-speech { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: .25rem .6rem; }
        .archon-chat-consent { display: flex; min-height: 44px; align-items: center; gap: .55rem; font-size: .82rem; }
        .archon-chat-consent input { width: 18px; height: 18px; margin: 0; accent-color: var(--chat-yellow); }
        .archon-chat-speech-button { display: inline-flex; min-height: 44px; align-items: center; justify-content: center; gap: .4rem; border: 1px solid var(--chat-cyan); background: transparent; padding: .35rem .6rem; color: var(--chat-cyan) !important; font-size: .78rem; }
        .archon-chat-speech-button:hover:not(:disabled) { background: var(--chat-blue); }
        .archon-chat-speech-status { grid-column: 1 / -1; margin: 0; color: var(--chat-muted); font-size: .76rem; }
        .archon-chat-composer { border-top: 1px solid var(--chat-line); padding: .75rem 1rem 1rem; }
        .archon-chat-prompt-label { display: block; margin-bottom: .35rem; color: var(--chat-yellow); font-family: var(--app-font-mono, monospace); font-size: .75rem; letter-spacing: .08em; text-transform: uppercase; }
        .archon-chat-textarea { display: block; width: 100%; min-height: 82px; resize: vertical; border: 1px solid var(--chat-line); border-radius: 0; background: var(--chat-page); padding: .7rem; color: var(--chat-ink); font-size: 16px !important; line-height: 1.45; }
        .archon-chat-textarea::placeholder { color: var(--chat-muted); opacity: .8; }
        .archon-chat-composer-meta { display: flex; justify-content: space-between; flex-wrap: wrap; gap: .15rem .7rem; padding-top: .35rem; color: var(--chat-muted); font-size: .72rem; }
        .archon-chat-composer-meta span:first-child { color: var(--chat-cyan); font-family: var(--app-font-mono, monospace); }
        .archon-chat-actions { display: flex; align-items: center; gap: .5rem; margin-top: .65rem; }
        .archon-chat-clear, .archon-chat-export, .archon-chat-send { display: inline-flex; min-height: 46px; align-items: center; justify-content: center; gap: .45rem; border: 1px solid var(--chat-line); padding: .55rem .75rem; font-size: .86rem; font-weight: 650; }
        .archon-chat-clear { background: transparent; color: var(--chat-muted) !important; }
        .archon-chat-clear:hover:not(:disabled) { border-color: var(--chat-yellow); color: var(--chat-yellow) !important; }
        .archon-chat-export { background: transparent; color: var(--chat-cyan) !important; font-size: .75rem; }
        .archon-chat-export:hover:not(:disabled) { border-color: var(--chat-cyan); color: var(--chat-ink) !important; }
        .archon-chat-shortcut { flex: 1; text-align: center; color: var(--chat-muted); font-family: var(--app-font-mono, monospace); font-size: .65rem; }
        .archon-chat-send { border-color: var(--chat-yellow); background: var(--chat-yellow); color: var(--chat-page) !important; }
        .archon-chat-send:hover:not(:disabled) { filter: brightness(1.08); }
        @keyframes archon-chat-enter { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        @media (max-width: 520px) {
          .archon-chat-dock { margin-block: 1rem; }
          .archon-chat-launch { min-height: 48px; gap: .45rem; padding: .45rem .6rem; }
          .archon-chat-launch-label { display: none; }
          .archon-chat-launch-label-short { display: inline; }
          .archon-chat-panel {
            width: calc(100vw - 1.3rem);
            height: min(760px, calc(100dvh - 1.3rem - env(safe-area-inset-top) - env(safe-area-inset-bottom)));
            max-height: min(760px, calc(100dvh - 1.3rem - env(safe-area-inset-top) - env(safe-area-inset-bottom)));
          }
          .archon-chat-notes { max-height: min(30vh, 240px); overflow-y: auto; overscroll-behavior: contain; }
          .archon-chat-shortcut { display: none; }
          .archon-chat-actions { justify-content: space-between; }
          .archon-chat-clear, .archon-chat-export, .archon-chat-send { flex: 1; }
        }
        @media (prefers-reduced-motion: reduce) {
          .archon-chat-panel, .archon-chat-launch { animation: none; transition: none; }
        }
      `}</style>
    </aside>
  );
}

export default ArchonChatDock;
