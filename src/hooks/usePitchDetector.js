import { useEffect, useRef, useState } from 'react';
import useGameStore from '../store/gameStore';

export function usePitchDetector(onPitchDetected, noiseThreshold = 0.005) {
  const [status, setStatus] = useState('idle');
  const gameState = useGameStore(s => s.gameState);

  const callbackRef = useRef(onPitchDetected);
  const audioContextRef = useRef(null);
  const streamRef = useRef(null);
  const analyserRef = useRef(null);
  const isRunning = useRef(false);
  const isStartingRef = useRef(false);
  const activeRef = useRef(true);
  const rafRef = useRef(null);
  const thresholdRef = useRef(noiseThreshold);

  useEffect(() => {
    callbackRef.current = onPitchDetected;
  }, [onPitchDetected]);

  useEffect(() => {
    thresholdRef.current = noiseThreshold;
  }, [noiseThreshold]);

  useEffect(() => {
    activeRef.current = true;
    const { setMicStatus, setMicStarter } = useGameStore.getState().actions;

    const updateStatus = (nextStatus, errorMsg = null) => {
      if (!activeRef.current) return;
      setStatus(nextStatus);
      setMicStatus(nextStatus, errorMsg);
    };

    function loop() {
      if (!isRunning.current || !analyserRef.current || !audioContextRef.current) return;

      const bufferLength = analyserRef.current.frequencyBinCount;
      const dataArray = new Float32Array(bufferLength);
      analyserRef.current.getFloatFrequencyData(dataArray);

      const sampleRate = audioContextRef.current.sampleRate;
      const fftSize = analyserRef.current.fftSize;

      // Scan for peaks in the frequency range of the Kalimba (100Hz to 2000Hz)
      const minBin = Math.floor(100 * fftSize / sampleRate);
      const maxBin = Math.min(bufferLength - 1, Math.ceil(2000 * fftSize / sampleRate));

      const peaks = [];
      const thresholdDB = useGameStore.getState().decibelThreshold || -46;

      for (let i = minBin; i <= maxBin; i++) {
        const val = dataArray[i];
        if (val > thresholdDB && val > dataArray[i - 1] && val > dataArray[i + 1]) {
          const alpha = dataArray[i - 1];
          const beta = dataArray[i];
          const gamma = dataArray[i + 1];
          const denom = alpha - 2 * beta + gamma;
          const p = denom !== 0 ? (0.5 * (alpha - gamma)) / denom : 0;
          const interpBin = i + p;
          const freq = interpBin * sampleRate / fftSize;

          if (!peaks.some(pk => Math.abs(pk.freq - freq) < 12)) {
            peaks.push({ freq, db: val });
          }
        }
      }

      peaks.sort((a, b) => b.db - a.db);
      const topPeaks = peaks.slice(0, 3);
      const topPitches = topPeaks.map(p => p.freq);
      const dominantFreq = topPeaks[0]?.freq || 0;
      const dominantDb = topPeaks[0]?.db ?? -100;

      if (callbackRef.current && isRunning.current) {
        callbackRef.current(dominantFreq, topPitches, dominantDb, topPeaks);
      }

      if (isRunning.current) {
        rafRef.current = requestAnimationFrame(loop);
      }
    }

    async function startMic() {
      // Resume if already initialized
      if (streamRef.current && audioContextRef.current) {
        if (audioContextRef.current.state === 'suspended') {
          await audioContextRef.current.resume().catch(() => {});
        }
        if (!isRunning.current) {
          isRunning.current = true;
          loop();
        }
        updateStatus('ready');
        return;
      }

      if (isStartingRef.current) return;
      isStartingRef.current = true;

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        isStartingRef.current = false;
        updateStatus('error', 'Microphone requires HTTPS or localhost.');
        return;
      }

      updateStatus('initializing');

      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        const localCtx = new AudioContext();
        if (localCtx.state === 'suspended') {
          localCtx.resume().catch(() => {});
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false
          }
        });

        if (!activeRef.current) {
          stream.getTracks().forEach(t => t.stop());
          localCtx.close().catch(() => {});
          isStartingRef.current = false;
          return;
        }

        audioContextRef.current = localCtx;
        streamRef.current = stream;

        const analyser = localCtx.createAnalyser();
        analyser.fftSize = 2048;
        analyser.smoothingTimeConstant = 0.4;
        const source = localCtx.createMediaStreamSource(stream);
        source.connect(analyser);
        analyserRef.current = analyser;

        isStartingRef.current = false;
        updateStatus('ready');
        isRunning.current = true;
        loop();
      } catch (err) {
        isStartingRef.current = false;
        const isPermission =
          err?.name === 'NotAllowedError' ||
          err?.name === 'PermissionDeniedError' ||
          err?.name === 'SecurityError';
        if (isPermission) {
          console.warn('Microphone permission not granted:', err.message);
          updateStatus('denied', err.message);
        } else {
          console.warn('Microphone initialization failed:', err);
          updateStatus('error', err?.message || 'Microphone unavailable');
        }
      }
    }

    setMicStarter(startMic);

    // Auto-start silently only if microphone permission was already granted
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions
        .query({ name: 'microphone' })
        .then((perm) => {
          if (!activeRef.current) return;
          if (perm.state === 'granted') {
            startMic();
          } else if (perm.state === 'denied') {
            updateStatus('denied', 'Microphone permission is blocked in browser settings.');
          }
          perm.onchange = () => {
            if (!activeRef.current) return;
            if (perm.state === 'granted') startMic();
            else if (perm.state === 'denied') updateStatus('denied', 'Microphone permission is blocked.');
          };
        })
        .catch(() => {});
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        isRunning.current = false;
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        if (audioContextRef.current && audioContextRef.current.state === 'running') {
          audioContextRef.current.suspend().catch(() => {});
        }
      } else if (document.visibilityState === 'visible' && analyserRef.current) {
        if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
          audioContextRef.current.resume().then(() => {
            if (activeRef.current && !isRunning.current) {
              isRunning.current = true;
              loop();
            }
          }).catch(() => {});
        } else if (!isRunning.current) {
          isRunning.current = true;
          loop();
        }
      }
    };

    const resumeContext = () => {
      if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
        audioContextRef.current.resume().catch(() => {});
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('click', resumeContext);
    window.addEventListener('touchstart', resumeContext);

    return () => {
      activeRef.current = false;
      isRunning.current = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      setMicStarter(null);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('click', resumeContext);
      window.removeEventListener('touchstart', resumeContext);
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
      if (audioContextRef.current) audioContextRef.current.close().catch(() => {});
    };
  }, []);

  // Auto-prompt once when entering tuning or playing while still idle
  useEffect(() => {
    const micStatus = useGameStore.getState().micStatus;
    if ((gameState === 'tuning' || gameState === 'playing') && micStatus === 'idle') {
      useGameStore.getState().actions.requestMic();
    }
  }, [gameState]);

  return { status };
}
