/**
 * Extracts the first frame of a video file as a base64 string.
 */
export const extractFirstFrame = async (videoFile: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    video.autoplay = false;
    video.muted = true;
    video.src = URL.createObjectURL(videoFile);

    video.onloadeddata = () => {
      // Set canvas dimensions to match video
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      
      // Seek to first frame (or very close to start to ensure data exists)
      video.currentTime = 0.1;
    };

    video.onseeked = () => {
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        // Convert to base64
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        URL.revokeObjectURL(video.src);
        // Remove prefix to get just the base64 data if needed elsewhere, 
        // but for Gemini we usually might need to strip the header manually or use the full string depending on context.
        // The API usually takes raw base64 without the `data:image/x;base64,` prefix in the `data` field.
        const base64Data = dataUrl.split(',')[1];
        resolve(base64Data);
      } else {
        reject(new Error('Could not get canvas context'));
      }
    };

    video.onerror = (e) => {
      reject(e);
    };
  });
};

export const downloadVideo = async (uri: string, filename: string) => {
    try {
        const apiKey = process.env.API_KEY;
        const response = await fetch(`${uri}&key=${apiKey}`);
        if (!response.ok) throw new Error('Download failed');
        
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
    } catch (e) {
        console.error("Error downloading video", e);
    }
};