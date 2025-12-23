
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import React, { useState, useRef, useEffect } from 'react';
import { Loader2, Send, ImagePlus, Wand2, X, Sparkles, Copy, Check } from 'lucide-react';
import { ChatMessage } from '../types';
import { generateTextWithSearch, analyzeImageAndText, generateImage } from '../services/geminiService';
import ImageGenerator from './ImageGenerator';

const Explore: React.FC = () => {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState('');
    const [image, setImage] = useState<{ url: string; b64: string; mime: string } | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isImageGenOpen, setIsImageGenOpen] = useState(false);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const chatEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isLoading]);
    
    useEffect(() => {
      // Add initial greeting message
      setMessages([{
        id: 'initial-greeting',
        role: 'model',
        text: "Welcome to Explore! I'm your multi-modal AI assistant. Ask me anything, upload an image for analysis, or let's create a new image together.",
      }])
    }, []);

    const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                const base64String = reader.result as string;
                const b64 = base64String.split(',')[1];
                setImage({ url: base64String, b64, mime: file.type });
            };
            reader.readAsDataURL(file);
        }
    };

    const handleSendMessage = async () => {
        if (!input.trim() && !image) return;

        const userMessage: ChatMessage = {
            id: Date.now().toString(),
            role: 'user',
            text: input,
            image: image?.url,
        };
        setMessages(prev => [...prev, userMessage]);
        
        const currentInput = input;
        const currentImage = image;
        
        setInput('');
        setImage(null);
        setIsLoading(true);
        setError(null);

        try {
            if (currentImage) {
                const responseText = await analyzeImageAndText(currentInput, currentImage.b64, currentImage.mime);
                setMessages(prev => [...prev, { id: Date.now().toString() + '-res', role: 'model', text: responseText }]);
            } else {
                const { text, citations } = await generateTextWithSearch(currentInput);
                setMessages(prev => [...prev, { id: Date.now().toString() + '-res', role: 'model', text, citations }]);
            }
        } catch (e: any) {
            console.error(e);
            setError("Sorry, something went wrong. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };
    
    const handleGenerateImage = async (prompt: string, aspectRatio: string, imageSize: string) => {
        setIsImageGenOpen(false);
        const userMessage: ChatMessage = {
            id: Date.now().toString(),
            role: 'user',
            text: `Generate image: "${prompt}"`,
        };
        setMessages(prev => [...prev, userMessage]);
        setIsLoading(true);
        setError(null);
        try {
            const { b64, mime } = await generateImage(prompt, aspectRatio, imageSize);
            const imageUrl = `data:${mime};base64,${b64}`;
            setMessages(prev => [...prev, { id: Date.now().toString() + '-res', role: 'model', image: imageUrl, text: "Here is the image you requested:" }]);
        } catch (e: any) {
            console.error(e);
            setError("Sorry, I couldn't generate the image. Please try a different prompt.");
        } finally {
            setIsLoading(false);
        }
    };
    
    return (
        <div className="max-w-4xl mx-auto bg-white/80 backdrop-blur-lg rounded-[2rem] shadow-2xl shadow-stone-200/50 border border-white/50 h-[80vh] flex flex-col animate-fade-in">
            {/* Header */}
            <div className="flex items-center gap-3 p-4 border-b border-stone-100 shrink-0">
                <div className="p-2 bg-accent text-white rounded-full">
                    <Sparkles size={20} />
                </div>
                <div>
                    <h2 className="font-serif text-xl">Explore Mode</h2>
                    <p className="text-sm text-stone-500">Multi-modal AI Assistant</p>
                </div>
            </div>

            {/* Chat Messages */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 no-scrollbar">
                {messages.map((msg) => (
                    <div key={msg.id} className={`flex gap-3 items-start ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                        <div className={`p-2 rounded-full ${msg.role === 'user' ? 'bg-editorial-900 text-white' : 'bg-stone-100 text-editorial-900'}`}>
                            {msg.role === 'user' ? <div className="w-6 h-6 font-bold text-center leading-6">U</div> : <Sparkles size={24} />}
                        </div>
                        <div className={`max-w-lg p-4 ${msg.role === 'user' ? 'chat-bubble-user' : 'chat-bubble-model'}`}>
                            {msg.image && <img src={msg.image} alt="Chat content" className="rounded-lg mb-2 max-h-64" />}
                            {msg.text && <p className="whitespace-pre-wrap">{msg.text}</p>}
                            {msg.citations && msg.citations.length > 0 && (
                                <div className="mt-4 border-t border-stone-200 pt-2">
                                    <h4 className="text-xs font-bold text-stone-500 mb-1">Sources:</h4>
                                    <div className="flex flex-col gap-1">
                                        {msg.citations.map((c, i) => (
                                            <a href={c.uri} target="_blank" rel="noopener noreferrer" key={i} className="text-xs text-accent hover:underline truncate">
                                                {c.title || c.uri}
                                            </a>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                ))}
                {isLoading && (
                    <div className="flex gap-3 items-start">
                        <div className="p-2 rounded-full bg-stone-100 text-editorial-900">
                           <Sparkles size={24} className="animate-pulse" />
                        </div>
                        <div className="max-w-lg p-4 chat-bubble-model flex items-center gap-2">
                           <Loader2 size={16} className="animate-spin" />
                           <span className="text-stone-500">Thinking...</span>
                        </div>
                    </div>
                )}
                 {error && (
                    <p className="text-red-600 text-sm bg-red-50 p-3 rounded-lg font-medium animate-fade-in text-center">{error}</p>
                )}
                <div ref={chatEndRef} />
            </div>

            {/* Input Area */}
            <div className="p-4 border-t border-stone-100 shrink-0">
                {image && (
                    <div className="relative w-24 h-24 mb-2 p-1 border border-stone-200 rounded-lg">
                        <img src={image.url} className="w-full h-full object-cover rounded" />
                        <button onClick={() => setImage(null)} className="absolute -top-2 -right-2 bg-stone-500 text-white rounded-full p-0.5 hover:bg-red-500">
                            <X size={14} />
                        </button>
                    </div>
                )}
                <div className="relative">
                    <textarea
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendMessage(); } }}
                        placeholder={isLoading ? "Waiting for response..." : "Type your message or upload an image..."}
                        className={`w-full h-14 bg-stone-50 border-2 border-stone-100 rounded-xl p-4 pr-32 resize-none outline-none focus:border-accent focus:bg-white transition-all ${isLoading ? 'placeholder-pulse' : ''}`}
                        disabled={isLoading}
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
                        <input type="file" accept="image/*" ref={fileInputRef} onChange={handleFileUpload} className="hidden" />
                        <button onClick={() => fileInputRef.current?.click()} title="Upload Image" className="p-2 rounded-full text-stone-500 hover:text-accent hover:bg-stone-100 disabled:opacity-50" disabled={isLoading}>
                            <ImagePlus size={20} />
                        </button>
                        <button onClick={() => setIsImageGenOpen(true)} title="Generate Image" className="p-2 rounded-full text-stone-500 hover:text-accent hover:bg-stone-100 disabled:opacity-50" disabled={isLoading}>
                            <Wand2 size={20} />
                        </button>
                        <button onClick={handleSendMessage} className="p-3 bg-accent text-white rounded-full hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed" disabled={isLoading || (!input.trim() && !image)}>
                            {isLoading ? <Loader2 size={20} className="animate-spin" /> : <Send size={20} />}
                        </button>
                    </div>
                </div>
            </div>
            
            {isImageGenOpen && <ImageGenerator onGenerate={handleGenerateImage} onClose={() => setIsImageGenOpen(false)} />}
        </div>
    );
};

export default Explore;
