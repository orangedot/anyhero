import { useEffect, useRef, useState } from 'react';
import * as ml5 from 'ml5';

export function usePitchDetector(onPitchDetected, noiseThreshold = 0.005) {
  const [status, setStatus] = useState('initializing');
  
  // 1. Create a Ref to hold the latest callback function
  const callbackRef = useRef(onPitchDetected);
  const audioContextRef = useRef(null);
  const streamRef = useRef(null);
  const pitchRef = useRef(null);
  const analyserRef = useRef(null);
  const isRunning = useRef(false);

  const thresholdRef = useRef(noiseThreshold);

  // 2. Update the Ref whenever the parent passes a new function
  // This ensures the loop always calls the most recent version with current state
  useEffect(() => {
    callbackRef.current = onPitchDetected;
  }, [onPitchDetected]);

  useEffect(() => {
    thresholdRef.current = noiseThreshold;
  }, [noiseThreshold]);

  useEffect(() => {
    let active = true;

    async function startMic() {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        audioContextRef.current = new AudioContext();
        
        const stream = await navigator.mediaDevices.getUserMedia({ 
          audio: { 
            echoCancellation: true, 
            noiseSuppression: true, 
            autoGainControl: false 
          } 
        });
        if (!active) {
          stream.getTracks().forEach(t => t.stop());
          audioContextRef.current.close();
          return;
        }
        streamRef.current = stream;

        const analyser = audioContextRef.current.createAnalyser();
        analyser.fftSize = 256;
        const source = audioContextRef.current.createMediaStreamSource(stream);
        source.connect(analyser);
        analyserRef.current = analyser;

        // Note: We use a CDN here to ensure it works without local model files
        const pitch = await ml5.pitchDetection(
          'https://cdn.jsdelivr.net/gh/ml5js/ml5-data-and-models@main/models/pitch-detection/crepe',
          audioContextRef.current,
          stream,
          modelLoaded
        );

        function modelLoaded() {
          if (!active) return;
          console.log('Model Loaded');
          setStatus('ready');
          pitchRef.current = pitch;
          isRunning.current = true;
          loop();
        }
      } catch (err) {
        console.error(err);
        if (active) setStatus('error');
      }
    }

    function loop() {
      if (!isRunning.current || !pitchRef.current || !analyserRef.current) return;

      const bufferLength = analyserRef.current.fftSize;
      const dataArray = new Float32Array(bufferLength);
      analyserRef.current.getFloatTimeDomainData(dataArray);

      let sumSquares = 0;
      for (let i = 0; i < bufferLength; i++) {
        sumSquares += dataArray[i] * dataArray[i];
      }
      const rms = Math.sqrt(sumSquares / bufferLength);

      if (rms >= thresholdRef.current) {
        pitchRef.current.getPitch((err, frequency) => {
          if (frequency && isRunning.current) {
            if (callbackRef.current) {
              callbackRef.current(frequency);
            }
          } else if (isRunning.current) {
            if (callbackRef.current) callbackRef.current(0);
          }
          if (isRunning.current) requestAnimationFrame(loop);
        });
      } else {
        if (callbackRef.current) {
          callbackRef.current(0);
        }
        if (isRunning.current) requestAnimationFrame(loop);
      }
    }

    startMic();

    // Visibility handlers to prevent freezing on backgrounding
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        isRunning.current = false;
        if (audioContextRef.current && audioContextRef.current.state === 'running') {
          audioContextRef.current.suspend();
        }
      } else if (document.visibilityState === 'visible') {
        if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
          audioContextRef.current.resume().then(() => {
            if (pitchRef.current && !isRunning.current) {
              isRunning.current = true;
              loop();
            }
          });
        } else if (pitchRef.current && !isRunning.current) {
          isRunning.current = true;
          loop();
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);

    // Resume context on user gesture (bypasses browser autoplay blocks)
    const resumeContext = () => {
      if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
        audioContextRef.current.resume().then(() => {
          console.log("AudioContext resumed by user gesture.");
        });
      }
    };
    window.addEventListener('click', resumeContext);
    window.addEventListener('touchstart', resumeContext);

    return () => {
      active = false;
      isRunning.current = false;
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('click', resumeContext);
      window.removeEventListener('touchstart', resumeContext);
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
      if (audioContextRef.current) audioContextRef.current.close();
    };
  }, []); // Logic runs once on mount

  return { status };
}