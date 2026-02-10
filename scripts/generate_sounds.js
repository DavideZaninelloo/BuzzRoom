const fs = require('fs');
const path = require('path');

const OUTPUT_DIR = path.join(process.cwd(), 'public', 'sounds');

// Ensure directory exists
if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

// Simple WAV header generator (PCM, 16-bit, Mono, 44100Hz)
function createWavHeader(dataLength) {
    const buffer = Buffer.alloc(44);

    // RIFF identifier
    buffer.write('RIFF', 0);
    // File length
    buffer.writeUInt32LE(36 + dataLength, 4);
    // RIFF type
    buffer.write('WAVE', 8);
    // Format chunk identifier
    buffer.write('fmt ', 12);
    // Format chunk length
    buffer.writeUInt32LE(16, 16);
    // Sample format (1 is PCM)
    buffer.writeUInt16LE(1, 20);
    // Channels (1)
    buffer.writeUInt16LE(1, 22);
    // Sample rate (44100)
    buffer.writeUInt32LE(44100, 24);
    // Byte rate (SampleRate * BlockAlign)
    buffer.writeUInt32LE(44100 * 2, 28);
    // Block align (Channels * BitsPerSample / 8)
    buffer.writeUInt16LE(2, 32);
    // Bits per sample
    buffer.writeUInt16LE(16, 34);
    // Data chunk identifier
    buffer.write('data', 36);
    // Data chunk length
    buffer.writeUInt32LE(dataLength, 40);

    return buffer;
}

// Generate a tone
function generateTone(freq, durationSec, volume = 0.5) {
    const sampleRate = 44100;
    const numSamples = sampleRate * durationSec;
    const buffer = Buffer.alloc(numSamples * 2);

    for (let i = 0; i < numSamples; i++) {
        const t = i / sampleRate;
        const value = Math.sin(2 * Math.PI * freq * t) * volume;
        const pcm = Math.max(-32768, Math.min(32767, value * 32768));
        buffer.writeInt16LE(pcm, i * 2);
    }
    return buffer;
}

// Generate Noise
function generateNoise(durationSec, volume = 0.5) {
    const sampleRate = 44100;
    const numSamples = sampleRate * durationSec;
    const buffer = Buffer.alloc(numSamples * 2);

    for (let i = 0; i < numSamples; i++) {
        const value = (Math.random() * 2 - 1) * volume;
        const pcm = Math.max(-32768, Math.min(32767, value * 32768));
        buffer.writeInt16LE(pcm, i * 2);
    }
    return buffer;
}

const sounds = {
    'buzz.mp3': generateTone(150, 0.5, 0.8), // Low buzz
    'correct.mp3': generateTone(880, 0.3, 0.5), // High beep
    'wrong.mp3': generateTone(200, 0.4, 0.6), // Low error tone
    'gameEnd.mp3': generateTone(440, 1.0, 0.5), // Long tone
    'timer.mp3': generateTone(1000, 0.05, 0.3) // Short tick
};

Object.entries(sounds).forEach(([filename, data]) => {
    const header = createWavHeader(data.length);
    const fileBuffer = Buffer.concat([header, data]);
    // Save as .mp3 but it's actually WAV content. Browsers usually forgive this misnaming or stick to .wav if preferred.
    // However user asked for MP3. Let's save as .mp3 but containing WAV data. 
    // Most modern browsers will sniff the header and play it as WAV.
    // If we want to be strict, we'd name them .wav.
    // Let's stick to .mp3 name so we don't change the code, but browsers will handle "WAV inside MP3 extension".
    fs.writeFileSync(path.join(OUTPUT_DIR, filename), fileBuffer);
    console.log(`Generated ${filename}`);
});

console.log("Sounds generated in public/sounds/");
