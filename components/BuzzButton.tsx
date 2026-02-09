"use client";

import { useState, useCallback } from "react";

interface BuzzButtonProps {
    isActive: boolean;
    isBuzzed: boolean;
    onBuzz: () => void;
    winnerName?: string;
    disabled?: boolean;
}

export default function BuzzButton({
    isActive,
    isBuzzed,
    onBuzz,
    winnerName,
    disabled = false,
}: BuzzButtonProps) {
    const [isPressed, setIsPressed] = useState(false);

    // Safe wrapper for vibration
    const vibrate = useCallback(() => {
        if (typeof navigator !== "undefined" && navigator.vibrate) {
            try {
                navigator.vibrate(200);
            } catch (e) {
                // Ignore vibration errors
            }
        }
    }, []);

    const handleClick = () => {
        if (isActive && !disabled && !isBuzzed) {
            setIsPressed(true);
            onBuzz();
            vibrate();

            // Visual feedback reset
            setTimeout(() => setIsPressed(false), 300);
        }
    };

    // Determine button state class and content
    let buttonStateClass = "";
    if (isBuzzed) {
        buttonStateClass = "buzzed cursor-default";
    } else if (isActive && !disabled) {
        buttonStateClass = "active active:scale-95";
    } else {
        buttonStateClass = "disabled opacity-50 cursor-not-allowed";
    }

    return (
        <div className="w-full h-full p-4 flex items-center justify-center">
            <button
                className={`buzz-button ${buttonStateClass} transition-all duration-200`}
                onClick={handleClick}
                disabled={!isActive || disabled || isBuzzed}
                style={{
                    transform: isPressed ? "translateY(10px)" : undefined,
                    boxShadow: isPressed ? "none" : undefined
                }}
            >
                <div className="relative z-10 flex flex-col items-center gap-2 pointer-events-none">
                    {isBuzzed ? (
                        <>
                            <span className="text-6xl mb-2 animate-bounce">🔒</span>
                            <span className="text-2xl font-bold tracking-widest text-shadow">PRESO!</span>
                            {winnerName && (
                                <div className="mt-4 px-4 py-1 bg-black/20 rounded-full">
                                    <span className="text-lg font-medium text-white/90">{winnerName}</span>
                                </div>
                            )}
                        </>
                    ) : isActive && !disabled ? (
                        <>
                            <div className="text-7xl mb-4 drop-shadow-md">🚨</div>
                            <span className="text-4xl font-black tracking-widest drop-shadow-md">PREMI</span>
                            <span className="text-sm font-medium opacity-80 mt-2 uppercase tracking-wide">Tocca per rispondere</span>
                        </>
                    ) : (
                        <>
                            <span className="text-5xl mb-4 grayscale opacity-50">⏳</span>
                            <span className="text-2xl font-bold tracking-widest opacity-70">ATTENDI...</span>
                        </>
                    )}
                </div>

                {/* Shine effect overlay */}
                <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/10 to-transparent opacity-0 hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
            </button>
        </div>
    );
}
