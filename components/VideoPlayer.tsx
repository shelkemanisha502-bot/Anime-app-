import React from 'react';

interface VideoPlayerProps {
  uri: string;
  className?: string;
  controls?: boolean;
}

const VideoPlayer: React.FC<VideoPlayerProps> = ({ uri, className = "", controls = true }) => {
  // We need to append the API key to the URI for playback if it's from the API directly.
  // Although the provided instructions say "fetch" then blob, for <video src> we might need a signed URL or blob URL.
  // The instructions for generating video show: `fetch(${downloadLink}&key=${process.env.API_KEY})`
  // To play it in a video tag, we likely need to fetch it as a blob and create an object URL, 
  // because we can't easily append headers to a simple src attribute, but we CAN append the query param key.
  
  const [blobUrl, setBlobUrl] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    const fetchVideo = async () => {
        try {
            const apiKey = process.env.API_KEY;
            const response = await fetch(`${uri}&key=${apiKey}`);
            if (!response.ok) throw new Error("Failed to load video");
            const blob = await response.blob();
            if (active) {
                const url = URL.createObjectURL(blob);
                setBlobUrl(url);
            }
        } catch (e) {
            console.error("Video load error", e);
        }
    };
    fetchVideo();
    return () => {
        active = false;
        if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uri]);

  if (!blobUrl) {
    return (
        <div className={`flex items-center justify-center bg-black/50 rounded-lg animate-pulse ${className}`}>
            <span className="text-slate-400 text-sm">Loading video stream...</span>
        </div>
    );
  }

  return (
    <video 
        className={`rounded-lg shadow-lg ${className}`} 
        controls={controls} 
        autoPlay 
        loop
        playsInline
    >
      <source src={blobUrl} type="video/mp4" />
      Your browser does not support the video tag.
    </video>
  );
};

export default VideoPlayer;