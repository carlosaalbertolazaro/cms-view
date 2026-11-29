import { useCallback, useEffect, useRef, useState } from 'react';
import type { CmsDocument } from './types';

type SocketState = 'connecting' | 'connected' | 'reconnecting' | 'offline';

interface PreviewMessage {
  type?: string;
  session_id: string;
  rendered_preview_payload?: {
    document?: CmsDocument;
  };
}

export function usePreviewSocket(
  documentId: string,
  onSnapshot: (document: CmsDocument) => void,
) {
  const [state, setState] = useState<SocketState>('connecting');
  const socketRef = useRef<WebSocket | null>(null);
  const sessionRef = useRef('');
  const snapshotRef = useRef(onSnapshot);
  snapshotRef.current = onSnapshot;

  useEffect(() => {
    if (!documentId) {
      setState('offline');
      return;
    }

    let disposed = false;
    let reconnectTimer = 0;
    let attempts = 0;

    const connect = () => {
      if (disposed) return;
      setState(attempts ? 'reconnecting' : 'connecting');
      const configured = (import.meta.env.VITE_WS_URL || '').replace(/\/$/, '');
      const base = configured || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`;
      const socket = new WebSocket(`${base}/api/v1/documents/${documentId}/live-preview`);
      socketRef.current = socket;

      socket.onopen = () => {
        attempts = 0;
        setState('connected');
      };
      socket.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data) as PreviewMessage;
          if (message.session_id) sessionRef.current = message.session_id;
          const document = message.rendered_preview_payload?.document;
          if (document && !message.type) snapshotRef.current(document);
        } catch {
          setState('reconnecting');
        }
      };
      socket.onclose = () => {
        if (disposed) return;
        attempts += 1;
        setState(attempts >= 3 ? 'offline' : 'reconnecting');
        if (attempts < 3) reconnectTimer = window.setTimeout(connect, 1800);
      };
      socket.onerror = () => socket.close();
    };

    connect();
    return () => {
      disposed = true;
      window.clearTimeout(reconnectTimer);
      socketRef.current?.close();
      socketRef.current = null;
      sessionRef.current = '';
    };
  }, [documentId]);

  const sendDelta = useCallback((document: Pick<CmsDocument, 'canvas_blocks' | 'metadata_values'>) => {
    const socket = socketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN || !sessionRef.current) return false;
    socket.send(JSON.stringify({
      session_id: sessionRef.current,
      delta_canvas_blocks: document.canvas_blocks,
      delta_metadata_values: document.metadata_values,
    }));
    return true;
  }, []);

  return { state, sendDelta };
}
