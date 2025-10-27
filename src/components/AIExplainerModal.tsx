// src/components/AIExplainerModal.tsx
import React, { useState, useRef } from 'react';
import axios from 'axios'; // Import axios
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Mic, Sparkles, StopCircle } from 'lucide-react';
import { toast } from 'sonner';

// API Server URL (from Bhanavi's code)
const API_URL = "https://finsync-54v8.onrender.com";

// Props interface
interface AIExplainerModalProps {
  open: boolean;
  onClose: () => void;
}

// Common Kannada financial terms (from Bhanavi's code)
const quickConcepts = [
  { label: 'SIP', concept: 'Systematic Investment Plan' },
  { label: 'F.D.', concept: 'Fixed Deposit' },
  { label: 'Inflation', concept: 'Inflation' },
  { label: 'Tax', concept: 'Income Tax' },
];

// Helper function to convert Blob to Base64 (from Bhanavi's code)
const blobToBase64 = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};


const AIExplainerModal: React.FC<AIExplainerModalProps> = ({ open, onClose }) => {
  const [textQuery, setTextQuery] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('kn'); // Default Kannada
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [analogyText, setAnalogyText] = useState('');
  const [isVoiceMode, setIsVoiceMode] = useState(false); // To know which title to show

  // Refs for voice recording (from Bhanavi's code)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // --- Text Input Handler (Adapted from Bhanavi's code) ---
  const handleExplainText = async (queryOverride: string | null = null) => {
    const finalQuery = queryOverride || textQuery;
    if (!finalQuery.trim()) {
      toast.error('Please enter a financial concept.');
      return;
    }

    setIsProcessing(true);
    setAnalogyText('🧠 Generating analogy...');
    setIsVoiceMode(false); // It's a text query
    
    try {
      const apiResponse = await axios.post(
        `${API_URL}/api/explain-vernacular`,
        {
          textQuery: finalQuery,
          userLanguage: preferredLanguage || 'kn',
        },
        { headers: { 'Content-Type': 'application/json' } }
      );

      const analogy = apiResponse.data?.analogy;
      if (!analogy) throw new Error('No analogy text returned from API.');
      
      setAnalogyText(analogy); 

    } catch (error: any) {
      console.error('Text workflow error:', error);
      const errorMsg = error.response?.data?.error || error.message || "Failed to get explanation";
      setAnalogyText(`Error: ${errorMsg}`);
      toast.error("Error generating explanation", { description: errorMsg });
    } finally {
      setIsProcessing(false); 
      if (!queryOverride) setTextQuery(''); // Clear input only if not a quick button
    }
  };

  // --- Voice Input Handler (Adapted from Bhanavi's code) ---
  const handleAskFinSync = async () => {
    if (!isRecording) {
      // Start recording
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaRecorderRef.current = new MediaRecorder(stream);
        audioChunksRef.current = [];

        mediaRecorderRef.current.ondataavailable = (event) => {
          audioChunksRef.current.push(event.data);
        };

        mediaRecorderRef.current.onstop = async () => {
          setIsProcessing(true); 
          setAnalogyText('🧠 Processing voice and generating analogy...');
          
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
           if (audioBlob.size === 0) {
             setAnalogyText('Error: Recorded audio is empty. Please speak for longer.');
             setIsProcessing(false);
             stream.getTracks().forEach(track => track.stop()); 
             return;
          }
          const base64Audio = await blobToBase64(audioBlob);

          try {
            const apiResponse = await axios.post(
              `${API_URL}/api/explain-voice`,
              {
                audioBase64: base64Audio,
                userLanguage: preferredLanguage || 'kn',
              },
              { headers: { 'Content-Type': 'application/json' } }
            );

            const explanation = apiResponse.data?.explanation;
            if (!explanation) throw new Error('No explanation text returned from API.');

            setAnalogyText(explanation); 

          } catch (error: any) {
            console.error('Voice workflow error:', error);
            const errorMsg = error.response?.data?.error || error.message || "Failed to process audio";
            setAnalogyText(`Error: ${errorMsg}`);
            toast.error("Error processing voice", { description: errorMsg });
          } finally {
            setIsProcessing(false); 
            stream.getTracks().forEach(track => track.stop()); 
          }
        };

        mediaRecorderRef.current.start();
        setIsRecording(true);
        setIsVoiceMode(true); // It's a voice query
        setAnalogyText('🎙️ Recording... Speak now.'); 
      } catch (err: any) {
        console.error('Error accessing microphone:', err);
        toast.error('Error: Could not access microphone. Please grant permission.');
         setIsRecording(false); 
      }
    } else {
      // Stop recording
      setIsRecording(false);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
         mediaRecorderRef.current.stop();
      }
    }
  };

  // Reset state when closing modal
  const handleClose = () => {
    // Stop recording if it's in progress
    if (isRecording && mediaRecorderRef.current) {
        mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
    setIsProcessing(false);
    setTextQuery('');
    setAnalogyText('');
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && handleClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-2xl flex items-center gap-2">
             <Sparkles className="h-6 w-6 text-primary" />
             ಹಣಕಾಸಿನ ಸಹಾಯಕ (Financial Helper)
          </DialogTitle>
          <DialogDescription className="text-lg pt-1">
             ಸರಳ ಪದಗಳಲ್ಲಿ ಹಣಕಾಸಿನ ಪದಗಳನ್ನು ತಿಳಿಯಿರಿ.
          </DialogDescription>
        </DialogHeader>

        <div className="py-4 space-y-6">
          {/* Language Selector */}
          <div className="flex items-center gap-3">
             <label className="font-semibold text-muted-foreground">Language:</label>
             <Select value={preferredLanguage} onValueChange={setPreferredLanguage} disabled={isProcessing || isRecording}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Select language" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="kn">Kannada (ಕನ್ನಡ)</SelectItem>
                  <SelectItem value="en">English</SelectItem>
                  <SelectItem value="hi">Hindi (हिन्दी)</SelectItem>
                  <SelectItem value="te">Telugu (తెలుగు)</SelectItem>
                  <SelectItem value="ta">Tamil (தமிழ்)</SelectItem>
                </SelectContent>
             </Select>
          </div>
        
          {/* Voice Query Button */}
          <Button
            className={`w-full h-16 text-lg ${isRecording ? 'bg-red-600 hover:bg-red-700' : 'bg-rose-500 hover:bg-rose-600'}`}
            onClick={handleAskFinSync}
            disabled={isProcessing}
          >
            {isProcessing && isVoiceMode ? (
              <Loader2 className="h-6 w-6 animate-spin" />
            ) : isRecording ? (
              <StopCircle className="h-6 w-6 mr-2" />
            ) : (
              <Mic className="h-6 w-6 mr-2" />
            )}
            {isProcessing && isVoiceMode ? 'Processing...' : (isRecording ? 'Stop Recording' : 'Ask with Voice')}
          </Button>

           <div className="relative text-center text-muted-foreground">
             <span className="px-2 bg-background relative z-10">— OR —</span>
             <div className="absolute left-0 top-1/2 w-full border-t"></div>
           </div>
        
           {/* Text Query Input */}
           <div className="space-y-2">
             <label htmlFor="text-query" className="font-semibold text-muted-foreground">Type your question:</label>
             <div className="flex gap-2">
                <Input
                  id="text-query"
                  placeholder="E.g., What is a Mutual Fund?"
                  value={textQuery}
                  onChange={(e) => setTextQuery(e.target.value)}
                  disabled={isProcessing || isRecording}
                  onKeyDown={(e) => e.key === 'Enter' && handleExplainText()}
                />
                <Button 
                  onClick={() => handleExplainText()}
                  disabled={isProcessing || isRecording || !textQuery.trim()}
                >
                  {isProcessing && !isVoiceMode ? <Loader2 className="h-5 w-5 animate-spin"/> : 'Ask'}
                </Button>
             </div>
           </div>

           {/* Quick Concepts Buttons */}
           <div className="space-y-2">
             <label className="font-semibold text-muted-foreground">Quick Explanations:</label>
             <div className="grid grid-cols-2 gap-2">
                {quickConcepts.map((item) => (
                  <Button
                    key={item.label}
                    variant="outline"
                    className="h-12 text-md"
                    onClick={() => handleExplainText(item.concept)}
                    disabled={isProcessing || isRecording}
                  >
                    {item.label} ({item.concept})
                  </Button>
                ))}
             </div>
           </div>
           
           {/* Explanation Area */}
           {(isProcessing || analogyText) && (
              <div className="mt-4 pt-4 border-t">
                 <h4 className="font-semibold text-lg mb-2">
                    {isProcessing ? 'Thinking...' : (isVoiceMode ? 'Voice Query Result:' : 'Text Query Result:')}
                 </h4>
                 <div className="bg-muted p-4 rounded-md text-base leading-relaxed whitespace-pre-wrap min-h-[100px]">
                    {isProcessing ? (
                       <span className="text-muted-foreground italic">{analogyText}</span>
                    ) : (
                       analogyText
                    )}
                 </div>
              </div>
           )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default AIExplainerModal;