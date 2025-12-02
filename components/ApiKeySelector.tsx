import React, { useState, useEffect } from 'react';

const ApiKeySelector: React.FC<{ onKeySelected: () => void }> = ({ onKeySelected }) => {
  const [hasKey, setHasKey] = useState(false);
  const [loading, setLoading] = useState(true);

  const checkKey = async () => {
    try {
      const win = window as any;
      if (win.aistudio && await win.aistudio.hasSelectedApiKey()) {
        setHasKey(true);
        onKeySelected();
      }
    } catch (e) {
      console.error("Error checking API key:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkKey();
  }, []);

  const handleSelectKey = async () => {
    try {
        const win = window as any;
        if (win.aistudio) {
            await win.aistudio.openSelectKey();
            // Optimistically assume success as per instructions
            setHasKey(true);
            onKeySelected();
        }
    } catch (e) {
        console.error("Error selecting key:", e);
        // If "Requested entity was not found" occurs, we might need to reset, 
        // but usually just letting them try again is enough.
        alert("Failed to select key. Please try again.");
    }
  };

  if (loading) return null;
  if (hasKey) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-8 max-w-md w-full text-center shadow-2xl">
        <div className="mb-6 bg-indigo-500/20 w-16 h-16 rounded-full flex items-center justify-center mx-auto text-indigo-400">
           <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" />
            </svg>
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">Unlock Veo Features</h2>
        <p className="text-slate-400 mb-6">
          To generate high-quality anime videos using the Veo model, you need to select a paid API key from a Google Cloud Project with billing enabled.
        </p>
        <button
          onClick={handleSelectKey}
          className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-3 px-6 rounded-lg transition-all transform hover:scale-[1.02]"
        >
          Select API Key
        </button>
        <p className="mt-4 text-xs text-slate-500">
          Read more about <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noopener noreferrer" className="text-indigo-400 hover:underline">Gemini API billing</a>.
        </p>
      </div>
    </div>
  );
};

export default ApiKeySelector;