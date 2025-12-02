import { GoogleGenAI, Type } from "@google/genai";

// We create a new instance each time to ensure we pick up the latest API key if it changed
const getAIClient = () => {
    return new GoogleGenAI({ apiKey: process.env.API_KEY });
};

/**
 * Generates a descriptive prompt for the video based on the first frame.
 */
export const analyzeVideoFrame = async (base64Image: string): Promise<string> => {
    const ai = getAIClient();
    const prompt = `Describe this scene in detail. Focus on the characters, setting, lighting, and action. 
    This description will be used to generate an anime version of this video. 
    Keep it descriptive but concise (under 50 words).`;

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: {
            parts: [
                { inlineData: { mimeType: 'image/jpeg', data: base64Image } },
                { text: prompt }
            ]
        }
    });

    return response.text || "A cinematic shot in anime style.";
};

/**
 * Generates the initial video clip.
 */
export const generateInitialVideo = async (
    prompt: string, 
    base64Image: string
): Promise<{ videoUri: string; videoObject: any }> => {
    const ai = getAIClient();
    
    // Using 720p as it is required for extension later.
    // Model must be veo-3.1-generate-preview for high quality + extension support (checking constraints)
    // Constraint: "Generate a video with a starting image."
    // Constraint: "Extend a video ... The resolution must be '720p' ... must use the same aspect ratio"
    
    let operation = await ai.models.generateVideos({
        model: 'veo-3.1-generate-preview',
        prompt: `${prompt}, anime style, high quality, studio ghibli aesthetic, vibrant colors, 2d animation`,
        image: {
            imageBytes: base64Image,
            mimeType: 'image/jpeg'
        },
        config: {
            numberOfVideos: 1,
            resolution: '720p',
            aspectRatio: '16:9' // Forcing standard aspect ratio for best compatibility
        }
    });

    // Poll for completion
    while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 10000));
        operation = await ai.operations.getVideosOperation({ operation: operation });
    }

    const generatedVideo = operation.response?.generatedVideos?.[0];
    if (!generatedVideo?.video?.uri) {
        throw new Error("Failed to generate video URI");
    }

    return {
        videoUri: generatedVideo.video.uri,
        videoObject: generatedVideo.video
    };
};

/**
 * Extends an existing video clip by 7 seconds.
 */
export const extendVideo = async (
    previousVideo: any,
    prompt: string
): Promise<{ videoUri: string; videoObject: any }> => {
    const ai = getAIClient();

    let operation = await ai.models.generateVideos({
        model: 'veo-3.1-generate-preview',
        prompt: `${prompt}, continuing the action, anime style`,
        video: previousVideo,
        config: {
            numberOfVideos: 1,
            resolution: '720p',
            aspectRatio: previousVideo.aspectRatio // Must match previous
        }
    });

    while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 10000));
        operation = await ai.operations.getVideosOperation({ operation: operation });
    }

    const generatedVideo = operation.response?.generatedVideos?.[0];
    if (!generatedVideo?.video?.uri) {
        throw new Error("Failed to extend video URI");
    }

    return {
        videoUri: generatedVideo.video.uri,
        videoObject: generatedVideo.video
    };
};
