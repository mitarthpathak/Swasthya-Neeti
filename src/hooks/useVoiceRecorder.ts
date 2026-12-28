import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';

export type VoiceStatus = 'idle' | 'recording' | 'transcribing';
/** Codes, not sentences, so the screen can show them in the chosen language. */
export type VoiceNote =
  'recording' | 'transcribing' | 'voiceAdded' | 'tooShort' | 'notHeard' | 'micBlocked' | 'micUnsupported';

const MIN_RECORDING_MS = 1200;
const MAX_RECORDING_MS = 90_000;
const MIME_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];

export function useVoiceRecorder({ language, onText }: { language: string; onText: (text: string) => void }) {
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [note, setNote] = useState<VoiceNote | null>(null);
  const [error, setError] = useState('');
  const recorderRef = useRef<MediaRecorder | null>(null);
  const startingRef = useRef(false);
  const mountedRef = useRef(true);
  const latest = useRef({ language, onText });
  latest.current = { language, onText };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      const recorder = recorderRef.current;
      if (!recorder) return;
      recorder.onstop = null;
      if (recorder.state !== 'inactive') recorder.stop();
      recorder.stream.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    if (status !== 'idle' || !(note || error)) return;
    const timer = setTimeout(() => {
      setNote(null);
      setError('');
    }, 6000);
    return () => clearTimeout(timer);
  }, [status, note, error]);

  const finish = async (audio: Blob, durationMs: number) => {
    if (durationMs < MIN_RECORDING_MS) {
      setStatus('idle');
      setNote('tooShort');
      return;
    }
    setStatus('transcribing');
    setNote('transcribing');
    const extension = audio.type.includes('mp4') ? 'mp4' : audio.type.includes('ogg') ? 'ogg' : 'webm';
    try {
      const text = await api.transcribe(audio, `recording.${extension}`, latest.current.language);
      if (!mountedRef.current) return;
      if (text) latest.current.onText(text);
      setNote(text ? 'voiceAdded' : 'notHeard');
    } catch (problem) {
      if (!mountedRef.current) return;
      setNote(null);
      setError((problem as Error).message);
    }
    setStatus('idle');
  };

  const start = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setNote('micUnsupported');
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setNote('micBlocked');
      return;
    }
    const release = () => stream.getTracks().forEach((track) => track.stop());
    if (!mountedRef.current) return release(); // Left the page while the permission box was open.

    const mimeType = MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    const chunks: Blob[] = [];
    const startedAt = Date.now();
    const limit = setTimeout(() => recorder.state === 'recording' && recorder.stop(), MAX_RECORDING_MS);
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    // Also runs when the phone takes the microphone away, for example for a call.
    recorder.onstop = () => {
      clearTimeout(limit);
      release();
      recorderRef.current = null;
      void finish(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }), Date.now() - startedAt);
    };
    recorder.start(250);
    recorderRef.current = recorder;
    setStatus('recording');
    setNote('recording');
  };

  const toggle = async () => {
    if (status === 'recording') return recorderRef.current?.stop();
    if (status !== 'idle' || startingRef.current) return;
    startingRef.current = true; // A double tap must not open two recordings.
    await start();
    startingRef.current = false;
  };

  return { status, note, error, toggle };
}
