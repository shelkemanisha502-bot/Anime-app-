import React, { useState, useRef, useCallback } from 'react';
import { extractFirstFrame, downloadVideo } from './utils/videoUtils';
import { analyzeVideoFrame, generateInitialVideo, extendVideo } from './services/geminiService';
import ApiKeySelector from './components/ApiKeySelector';
import VideoPlayer from './components/VideoPlayer';
import { GenerationStatus, VideoState } from './types';

function App() {
  const [keyReady, setKeyReady] = useState(false);
  const [status, setStatus] = useState<GenerationStatus>(GenerationStatus.IDLE);
  const [state, setState] = useState<VideoState>({
    originalFile: null,
    extractedFrame: null,
    generatedPrompt: '',
    steps: [],
    currentVideoObject: null,
    isGenerating: false,
    targetDuration: 60, // Default 60 seconds
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setStatus(GenerationStatus.ANALYZING);
      
      try {
        const frame = await extractFirstFrame(file);
        
        // Optimistically show frame
        setState(prev => ({
          ...prev,
          originalFile: file,
          extractedFrame: frame,
          steps: [],
          currentVideoObject: null
        }));

        // Analyze extracted frame
        const prompt = await analyzeVideoFrame(frame);
        
        setState(prev => ({
          ...prev,
          generatedPrompt: prompt,
        }));
        setStatus(GenerationStatus.IDLE);

      } catch (error) {
        console.error("Error processing file:", error);
        setStatus(GenerationStatus.ERROR);
        alert("Failed to process video file. Please use a standard format (mp4/mov).");
      }
    }
  };

  const startGeneration = async () => {
    if (!state.extractedFrame || !state.generatedPrompt) return;

    setStatus(GenerationStatus.GENERATING);
    setState(prev => ({ ...prev, isGenerating: true, steps: [] }));

    try {
      // Step 1: Initial Generation
      const initialStepId = 'init-' + Date.now();
      addStep(initialStepId, "Generating initial anime clip...");

      const { videoUri, videoObject } = await generateInitialVideo(state.generatedPrompt, state.extractedFrame);
      
      updateStep(initialStepId, "completed", "Initial clip generated!", videoUri);
      
      setState(prev => ({
        ...prev,
        currentVideoObject: videoObject
      }));

      // Step 2: Extension Loop
      // If user requested more than default length.
      // Note: Veo generation is slow. 60s might take 10+ minutes.
      // We will loop until we reach ~targetDuration. Each clip is roughly ~5-7s.
      // Since we don't know the exact length of the initial clip (usually ~5s), we assume 5s.
      // Extensions add 7s.
      
      let currentDurationEstimate = 5; 
      let iteration = 1;

      while (currentDurationEstimate < state.targetDuration && state.isGenerating) {
        // Check if user cancelled (by checking a ref or similar if we implemented cancel)
        // For now, we rely on component mounted state logic mainly.
        
        setStatus(GenerationStatus.EXTENDING);
        const stepId = `ext-${iteration}-${Date.now()}`;
        addStep(stepId, `Extending video (Segment ${iteration})...`);

        // We use the latest video object to extend
        const previousVideo = state.currentVideoObject; 
        
        try {
            const { videoUri: nextUri, videoObject: nextObj } = await extendVideo(previousVideo, state.generatedPrompt);
            
            // Update state with new video
            // Note: The new video URI represents the *entire* concatenated video so far + new segment? 
            // Or just the result? Veo extensions usually return the *extended* result which includes the history if managed correctly, 
            // OR it returns the new full sequence.
            // Based on docs "Extend a video by adding 7s at the end of it", the result usually contains the full playable asset.
            
            updateStep(stepId, "completed", `Segment ${iteration} added (+7s)`, nextUri);
            
            setState(prev => ({
                ...prev,
                currentVideoObject: nextObj
            }));
            
            currentDurationEstimate += 7;
            iteration++;
        } catch (extError) {
            console.error("Extension failed", extError);
            updateStep(stepId, "failed", "Extension failed. Stopping here.");
            break;
        }
      }

      setStatus(GenerationStatus.COMPLETED);

    } catch (error) {
      console.error("Generation failed:", error);
      setStatus(GenerationStatus.ERROR);
      alert("Generation failed. Please try again or check your API quota.");
    } finally {
      setState(prev => ({ ...prev, isGenerating: false }));
    }
  };

  const addStep = (id: string, message: string) => {
    setState(prev => ({
      ...prev,
      steps: [...prev.steps, { id, status: 'processing', message }]
    }));
  };

  const updateStep = (id: string, status: 'completed' | 'failed', message: string, videoUri?: string) => {
    setState(prev => ({
      ...prev,
      steps: prev.steps.map(s => s.id === id ? { ...s, status, message, videoUri } : s)
    }));
  };

  const handleDownload = (uri: string) => {
    downloadVideo(uri, `anime_video_${Date.now()}.mp4`);
  };

  return (
    <div className="min-h-screen pb-20">
      <ApiKeySelector onKeySelected={() => setKeyReady(true)} />
      
      {/* Header */}
      <header className="bg-slate-900 border-b border-slate-800 p-6 sticky top-0 z-40 bg-opacity-90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-500/30">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6 text-white">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.59 14.37a6 6 0 01-5.84 7.38v-4.8m5.84-2.58a14.98 14.98 0 006.16-12.12A14.98 14.98 0 009.631 8.41m5.96 5.96a14.926 14.926 0 01-5.841 2.58m-.119-8.54a6 6 0 00-7.381 5.84h4.8m2.581-5.84a14.927 14.927 0 00-2.58 5.84m2.699 2.7c-.103.021-.207.041-.311.06a15.09 15.09 0 01-2.448-2.448 14.9 14.9 0 01.06-.312m-2.24 2.39a4.493 4.493 0 00-1.757 4.306 4.493 4.493 0 004.306-1.758M16.5 9a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0z" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">AnimeVideo<span className="text-indigo-500">Gen</span></h1>
          </div>
          <div className="text-sm text-slate-400 hidden sm:block">
            Powered by Google Veo
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-8 mt-4">
        
        {/* Left Column: Controls & Input */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* Upload Section */}
          <div className={`border-2 border-dashed rounded-2xl p-8 transition-colors ${state.originalFile ? 'border-indigo-500/50 bg-indigo-500/5' : 'border-slate-700 hover:border-slate-600 bg-slate-800'}`}>
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileChange} 
              accept="video/*" 
              className="hidden" 
            />
            
            {!state.originalFile ? (
              <div className="text-center cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                <div className="w-16 h-16 bg-slate-700 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8 text-slate-400">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                  </svg>
                </div>
                <h3 className="text-lg font-medium text-white mb-1">Upload Video</h3>
                <p className="text-slate-400 text-sm">MP4, MOV up to 50MB</p>
              </div>
            ) : (
              <div className="text-center">
                 <div className="relative w-full aspect-video rounded-lg overflow-hidden mb-4 border border-slate-600 shadow-md group">
                    {state.extractedFrame && (
                        <img 
                            src={`data:image/jpeg;base64,${state.extractedFrame}`} 
                            alt="Preview" 
                            className="w-full h-full object-cover"
                        />
                    )}
                    <button 
                        onClick={() => {
                            setState(prev => ({ ...prev, originalFile: null, extractedFrame: null, generatedPrompt: '' }));
                            setStatus(GenerationStatus.IDLE);
                        }}
                        className="absolute top-2 right-2 bg-black/60 hover:bg-red-500 text-white p-1 rounded-full transition-colors"
                    >
                         <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                 </div>
                 <p className="text-sm font-medium text-slate-300 truncate">{state.originalFile.name}</p>
                 <button 
                   onClick={() => fileInputRef.current?.click()}
                   className="text-xs text-indigo-400 hover:text-indigo-300 mt-2"
                 >
                   Change Video
                 </button>
              </div>
            )}
          </div>

          {/* Settings Section */}
          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
             <h3 className="text-white font-semibold mb-4 flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-indigo-400">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 6h9.75M10.5 6a1.5 1.5 0 11-3 0m3 0a1.5 1.5 0 10-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-9.75 0h9.75" />
                </svg>
                Generation Settings
             </h3>
             
             {/* Duration Slider */}
             <div className="mb-6">
                <div className="flex justify-between text-sm mb-2">
                    <span className="text-slate-400">Target Duration</span>
                    <span className="text-white font-medium">{state.targetDuration}s</span>
                </div>
                <input 
                    type="range" 
                    min="10" 
                    max="80" 
                    step="7"
                    value={state.targetDuration}
                    onChange={(e) => setState(prev => ({ ...prev, targetDuration: parseInt(e.target.value) }))}
                    className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                />
                <p className="text-xs text-slate-500 mt-2">
                    Approx. {Math.ceil((state.targetDuration - 5) / 7)} extension steps. 
                    <br/>Warning: Long videos take significantly longer to generate.
                </p>
             </div>

             {/* Prompt Preview */}
             <div className="mb-4">
                <label className="text-sm text-slate-400 block mb-2">Extracted Context Prompt</label>
                <textarea 
                    value={state.generatedPrompt}
                    readOnly
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-3 text-sm text-slate-300 focus:outline-none focus:border-indigo-500 resize-none h-24"
                />
             </div>

             <button
                disabled={!state.generatedPrompt || state.isGenerating || !keyReady}
                onClick={startGeneration}
                className={`w-full py-3 px-4 rounded-lg font-bold text-white shadow-lg transition-all
                    ${!state.generatedPrompt || state.isGenerating 
                        ? 'bg-slate-700 cursor-not-allowed text-slate-500' 
                        : 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 hover:scale-[1.02] shadow-indigo-500/25'
                    }`}
             >
                {state.isGenerating ? (
                    <span className="flex items-center justify-center gap-2">
                        <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        Generating...
                    </span>
                ) : "Generate Anime Video"}
             </button>
          </div>
        </div>

        {/* Right Column: Output & Status */}
        <div className="lg:col-span-8 space-y-6">
            
            {/* Main Preview Area */}
            <div className="bg-slate-800 rounded-2xl p-2 min-h-[400px] border border-slate-700 flex flex-col relative overflow-hidden">
                {state.steps.length > 0 && state.steps[state.steps.length - 1].videoUri ? (
                    <div className="relative w-full h-full flex-1">
                        <VideoPlayer 
                            uri={state.steps[state.steps.length - 1].videoUri!} 
                            className="w-full h-full object-contain bg-black rounded-xl max-h-[600px]"
                        />
                        <button 
                            onClick={() => handleDownload(state.steps[state.steps.length - 1].videoUri!)}
                            className="absolute bottom-4 right-4 bg-white/10 hover:bg-white/20 backdrop-blur-md text-white px-4 py-2 rounded-full text-sm font-medium flex items-center gap-2 transition-all"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                            </svg>
                            Download
                        </button>
                    </div>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-slate-500 p-12">
                        {status === GenerationStatus.ANALYZING ? (
                             <div className="animate-pulse flex flex-col items-center">
                                <div className="w-16 h-16 bg-slate-700/50 rounded-full mb-4"></div>
                                <p>Analyzing video frame...</p>
                             </div>
                        ) : (
                            <>
                                <div className="w-20 h-20 bg-slate-700/30 rounded-full flex items-center justify-center mb-6">
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor" className="w-10 h-10 text-slate-600">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.91 11.672a.375.375 0 010 .656l-5.603 3.113a.375.375 0 01-.557-.328V8.887c0-.286.307-.466.557-.327l5.603 3.112z" />
                                    </svg>
                                </div>
                                <h3 className="text-xl font-medium text-slate-300 mb-2">No Video Generated Yet</h3>
                                <p className="text-sm max-w-xs text-center">Upload a video and click generate to create an anime masterpiece.</p>
                            </>
                        )}
                    </div>
                )}
            </div>

            {/* Steps Timeline */}
            <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
                <h4 className="text-white font-medium mb-4">Generation Process</h4>
                <div className="space-y-4">
                    {state.steps.length === 0 && (
                        <p className="text-slate-500 text-sm italic">Waiting to start...</p>
                    )}
                    {state.steps.map((step, idx) => (
                        <div key={step.id} className="flex items-start gap-4 relative">
                            {/* Connector Line */}
                            {idx !== state.steps.length - 1 && (
                                <div className="absolute left-[11px] top-8 w-0.5 h-full bg-slate-700 -z-0" />
                            )}
                            
                            {/* Icon */}
                            <div className={`w-6 h-6 rounded-full flex-shrink-0 flex items-center justify-center z-10 border-2 
                                ${step.status === 'completed' ? 'bg-green-500 border-green-500' : 
                                  step.status === 'processing' ? 'bg-indigo-600 border-indigo-600 animate-pulse' : 
                                  step.status === 'failed' ? 'bg-red-500 border-red-500' : 'bg-slate-700 border-slate-600'}`}>
                                {step.status === 'completed' && (
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3 h-3 text-white">
                                        <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
                                    </svg>
                                )}
                                {step.status === 'failed' && (
                                     <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3 h-3 text-white">
                                        <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
                                    </svg>
                                )}
                            </div>
                            
                            {/* Content */}
                            <div className="flex-1 pt-0.5">
                                <p className={`text-sm font-medium ${step.status === 'processing' ? 'text-indigo-400' : 'text-slate-200'}`}>
                                    {step.message}
                                </p>
                                {step.status === 'completed' && step.videoUri && (
                                    <p className="text-xs text-green-400 mt-1">Video segment ready</p>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

        </div>
      </main>
    </div>
  );
}

export default App;