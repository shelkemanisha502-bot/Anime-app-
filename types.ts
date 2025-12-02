export interface GenerationStep {
  id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  message: string;
  videoUri?: string;
  duration?: number; // accumulated duration in seconds
  error?: string;
}

export interface VideoState {
  originalFile: File | null;
  extractedFrame: string | null; // Base64
  generatedPrompt: string;
  steps: GenerationStep[];
  currentVideoObject: any; // Stores the Veo video object for extension
  isGenerating: boolean;
  targetDuration: number; // in seconds
}

export enum GenerationStatus {
  IDLE = 'IDLE',
  ANALYZING = 'ANALYZING',
  GENERATING = 'GENERATING',
  EXTENDING = 'EXTENDING',
  COMPLETED = 'COMPLETED',
  ERROR = 'ERROR'
}