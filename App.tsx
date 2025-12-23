
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import React, { useState, useEffect, useRef } from 'react';
import { ArrowRight, Loader2, AlertTriangle } from 'lucide-react';
import RoutePlanner from './components/RoutePlanner';
import StoryPlayer from './components/StoryPlayer';
import MapBackground from './components/MapBackground';
import Explore from './components/Explore';
import ModeSwitcher from './components/ModeSwitcher';
import { AppState, RouteDetails, AudioStory } from './types';
import { generateSegment, generateSegmentAudio, calculateTotalSegments, generateStoryOutline } from './services/geminiService';

declare global {
  interface Window {
    webkitAudioContext: typeof AudioContext;
  }
}

// Helper to prevent infinite hangs on network requests
const withTimeout = <T,>(promise: Promise<T>, ms: number, errorMsg: string): Promise<T> => {
    let timer: any;
    const timeoutPromise = new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(errorMsg)), ms);
    });
    return Promise.race([
        promise.then(val => { clearTimeout(timer); return val; }),
        timeoutPromise
    ]);
};

function App() {
  const [appState, setAppState] = useState<AppState>(AppState.PLANNING);
  const [route, setRoute] = useState<RouteDetails | null>(null);
  const [story, setStory] = useState<AudioStory | null>(null);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [scriptError, setScriptError] = useState<string | null>(null);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [mode, setMode] = useState<'journey' | 'explore'>('journey');

  // --- Buffering Engine State ---
  const isGeneratingRef = useRef<boolean>(false);
  const [isBackgroundGenerating, setIsBackgroundGenerating] = useState(false);
  // Track which segment the user is currently listening to (fed back from StoryPlayer)
  const [currentPlayingIndex, setCurrentPlayingIndex] = useState<number>(0);

  // --- Google Maps Bootstrap ---
  useEffect(() => {
    const SCRIPT_ID = 'google-maps-script';
    
    const apiKey = process.env.API_KEY;

    if (!apiKey) {
        setScriptError("API Key is missing. Please set your GEMINI_API_KEY in the .env.local file and restart the development server.");
        console.error("Critical: process.env.API_KEY is missing or empty.");
        return;
    }
    
    if (document.getElementById(SCRIPT_ID) || window.google?.maps) return;

    const script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&loading=async&v=weekly&libraries=places`;
    script.async = true;
    script.defer = true;
    script.onerror = () => setScriptError("Google Maps script failed to load. Please check your internet connection.");
    // @ts-ignore
    window.gm_authFailure = () => {
      setScriptError("Google Maps authentication failed. This is often caused by an invalid API key or a key that is not enabled for the 'Maps JavaScript API'.");
    };
    document.head.appendChild(script);
  }, []);

  // --- Continuous Buffering Engine ---
  // Keeps 2 segments ahead of the current playback position
  useEffect(() => {
      if (mode !== 'journey' || !story || !route || appState < AppState.READY_TO_PLAY) return;

      const totalGenerated = story.segments.length;
      // We use index + 1 because playingIndex is 0-based, but segment count is 1-based total
      const neededBufferIndex = currentPlayingIndex + 3; 

      if (totalGenerated < neededBufferIndex && totalGenerated < story.totalSegmentsEstimate && !isGeneratingRef.current) {
          generateNextSegment(totalGenerated + 1);
      }
  }, [story, route, appState, currentPlayingIndex, mode]);

  const generateNextSegment = async (index: number) => {
      if (!route || !story || isGeneratingRef.current) return;
      
      try {
          isGeneratingRef.current = true;
          setIsBackgroundGenerating(true);
          console.log(`[Buffering] Starting generation for Segment ${index}...`);

          const allPreviousText = story.segments.map(s => s.text).join(" ").slice(-3000);
          const segmentOutline = story.outline[index - 1] || "Continue the journey towards the final destination, wrapping up any loose narrative threads.";

          const segmentData = await withTimeout(
              generateSegment(route, index, story.totalSegmentsEstimate, segmentOutline, allPreviousText),
              60000,
              `Text generation timed out for segment ${index}`
          );
          
          const AudioContextClass = window.AudioContext || window.webkitAudioContext;
          const tempCtx = new AudioContextClass();
          const audioBuffer = await withTimeout(
              generateSegmentAudio(segmentData.text, tempCtx),
              100000,
              `Audio generation timed out for segment ${index}`
          );
          await tempCtx.close();

          setStory(prev => {
              if (!prev) return null;
              if (prev.segments.some(s => s.index === index)) return prev;
              return {
                  ...prev,
                  segments: [...prev.segments, { ...segmentData, audioBuffer }].sort((a, b) => a.index - b.index)
              };
          });
          console.log(`[Buffering] Segment ${index} ready.`);

      } catch (e) {
          console.error(`Failed to generate segment ${index}`, e);
      } finally {
          isGeneratingRef.current = false;
          setIsBackgroundGenerating(false);
      }
  };

  // --- Handlers ---
  const handleGenerateStory = async (details: RouteDetails) => {
    setRoute(details);
    setGenerationError(null);
    
    try {
      setAppState(AppState.GENERATING_INITIAL_SEGMENT);
      window.scrollTo({ top: 0, behavior: 'smooth' });

      const totalSegmentsEstimate = calculateTotalSegments(details.durationSeconds);
      setLoadingMessage("Crafting story arc... 1-2 minutes");

      const outline = await withTimeout(
          generateStoryOutline(details, totalSegmentsEstimate),
          60000, "Story outline generation timed out"
      );

      setLoadingMessage("Writing first chapter... 1 minute");

      const firstOutlineBeat = outline[0] || "Begin the journey.";
      const seg1Data = await withTimeout(
          generateSegment(details, 1, totalSegmentsEstimate, firstOutlineBeat, ""),
          60000, "Initial text generation timed out"
      );
      
      setLoadingMessage("Preparing audio stream... 30 seconds");
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      const tempCtx = new AudioContextClass();
      const seg1Audio = await withTimeout(
          generateSegmentAudio(seg1Data.text, tempCtx),
          100000, "Initial audio generation timed out"
      );
      await tempCtx.close();

      setStory({
          totalSegmentsEstimate,
          outline,
          segments: [{ ...seg1Data, audioBuffer: seg1Audio }]
      });

      setAppState(AppState.READY_TO_PLAY);

    } catch (error: any) {
      console.error("Initial generation failed:", error);
      setAppState(AppState.PLANNING);
      
      let message = "Failed to start story stream. Please check your locations/connection and try again.";
      if (error.message && (error.message.includes("timed out") || error.message.includes("timeout"))) {
          message = "Story generation timed out. It might be that your journey is too long. Please try again.";
      }
      
      setGenerationError(message);
    }
  };

  const handleReset = () => {
      setAppState(AppState.PLANNING);
      setRoute(null);
      setStory(null);
      setCurrentPlayingIndex(0);
      setGenerationError(null);
      isGeneratingRef.current = false;
      setIsBackgroundGenerating(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // --- Render Helpers ---
  const isHeroVisible = mode === 'journey' && appState < AppState.READY_TO_PLAY;

  if (scriptError) {
    const isMissingKeyError = scriptError.includes("missing");

    return (
      <div className="min-h-screen bg-editorial-100 flex items-center justify-center p-6">
        <div className="bg-white p-8 rounded-[2rem] shadow-xl max-w-lg text-center space-y-6 border-2 border-red-100 animate-fade-in">
          <AlertTriangle size={40} className="text-red-500 mx-auto" />
          <h2 className="text-2xl font-serif text-editorial-900">
            {isMissingKeyError ? "Configuration Error" : "Map Service Error"}
          </h2>
          <p className="text-stone-600 font-medium">{scriptError}</p>
          
          {isMissingKeyError ? (
            <div className="text-left bg-stone-50 p-4 rounded-xl text-stone-700 text-sm space-y-2 border border-stone-200">
              <p className="font-bold">How to fix this:</p>
              <ol className="list-decimal list-inside space-y-2 pl-2">
                <li>Find your Gemini API Key from <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" className="text-accent underline font-medium">Google AI Studio</a>.</li>
                <li>In the project's root directory, create a file named <code>.env.local</code> (if it doesn't exist).</li>
                <li>Add the following line to the file, replacing `YOUR_API_KEY_HERE` with your actual key: <br /><code className="block bg-stone-200 p-2 rounded-md mt-1 text-xs">GEMINI_API_KEY="YOUR_API_KEY_HERE"</code></li>
                <li>Restart the development server for the changes to take effect.</li>
              </ol>
            </div>
          ) : (
             <div className="text-left bg-stone-50 p-4 rounded-xl text-stone-700 text-sm space-y-2 border border-stone-200">
                  <p className="font-bold">How to fix this:</p>
                  <ul className="list-disc list-inside space-y-1 pl-2">
                      <li>Make sure your API key is correct and has no typos.</li>
                      <li>In the Google Cloud Console, ensure the <strong>"Maps JavaScript API"</strong> is enabled for your key.</li>
                      <li>If you use API key restrictions, check that they allow this app's URL. For development, you might need to add `localhost` or remove restrictions.</li>
                  </ul>
              </div>
          )}

          {!isMissingKeyError && (
              <a 
                  href="https://console.cloud.google.com/google/maps-apis/credentials" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="inline-block bg-editorial-900 text-white px-6 py-3 rounded-full font-bold hover:bg-stone-800 transition-colors"
              >
                  Check API Key Settings
              </a>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-editorial-100 text-editorial-900 relative selection:bg-stone-200">
      <MapBackground route={route} />

      <main className="relative z-10 max-w-7xl mx-auto px-4 md:px-6 pt-8 md:pt-16 pb-32">
        <ModeSwitcher mode={mode} onModeChange={setMode} />

        {/* Hero Section */}
        <div className={`transition-all duration-700 origin-top ease-in-out max-w-4xl mx-auto ${isHeroVisible ? 'opacity-100 translate-y-0 mt-8 mb-8 md:mb-16' : 'opacity-0 -translate-y-10 h-0 overflow-hidden mb-0'}`}>
            <h1 className="text-5xl md:text-7xl font-serif leading-[1.05] tracking-tight mb-8">
                Turn your journey into <br/> <span className="italic text-stone-500">a living story.</span>
            </h1>
            <p className="text-xl text-stone-600 max-w-xl leading-relaxed font-light">
                Enter your route, and we'll generate a continuous, adaptive audio narrative that moves with you.
            </p>
        </div>
        
        {mode === 'journey' && (
          <>
            {/* Stage 1: Planning */}
            <div className={`max-w-4xl mx-auto transition-all duration-700 ${appState > AppState.GENERATING_INITIAL_SEGMENT ? 'hidden' : 'block'}`}>
                <RoutePlanner 
                  onRouteFound={handleGenerateStory} 
                  appState={appState} 
                  externalError={generationError}
                />
            </div>

            {/* Stage 3: Loading Initial Segment */}
            {appState === AppState.GENERATING_INITIAL_SEGMENT && (
                <div className="mt-16 flex flex-col items-center justify-center space-y-8 animate-fade-in text-center py-12 max-w-4xl mx-auto">
                    <Loader2 size={48} className="animate-spin text-editorial-900" />
                    <h3 className="text-3xl font-serif text-editorial-900">{loadingMessage}</h3>
                </div>
            )}

            {/* Stage 4: Final Player */}
            {appState >= AppState.READY_TO_PLAY && story && route && (
                <div className="mt-8 animate-fade-in">
                    <StoryPlayer 
                        story={story} 
                        route={route} 
                        onSegmentChange={(index) => setCurrentPlayingIndex(index)}
                        isBackgroundGenerating={isBackgroundGenerating}
                    />
                    
                    <div className="mt-24 text-center border-t border-stone-200 pt-12">
                        <button
                            onClick={handleReset}
                            className="group bg-white hover:bg-stone-50 text-editorial-900 px-8 py-4 rounded-full font-bold flex items-center gap-3 mx-auto transition-all border-2 border-stone-100 hover:border-stone-200 shadow-sm"
                        >
                            End Journey & Start New
                            <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
                        </button>
                    </div>
                </div>
            )}
          </>
        )}

        {mode === 'explore' && (
          <div className="mt-8">
            <Explore />
          </div>
        )}

      </main>
    </div>
  );
}

export default App;
