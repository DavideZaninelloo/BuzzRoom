import type { CSSProperties } from "react";

// The colours a team can pick, and the text colour that stays readable on each one

export const TEAM_PALETTE = [
    { value: "#ff5436", name: "Rosso" },
    { value: "#4c8dff", name: "Blu" },
    { value: "#3ecf6e", name: "Verde" },
    { value: "#ffc531", name: "Giallo" },
    { value: "#a783ff", name: "Viola" },
    { value: "#ff6fb5", name: "Rosa" },
    { value: "#2fd0d0", name: "Turchese" },
    { value: "#ff9430", name: "Arancio" },
] as const;

export const TEAM_COLORS: string[] = TEAM_PALETTE.map((color) => color.value);

const DARK_INK = "#120c09";
const LIGHT_INK = "#ffffff";

function luminance(hex: string): number {
    const [r, g, b] = [1, 3, 5].map((start) => {
        const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
        return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
    const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (light + 0.05) / (dark + 0.05);
}

export function inkFor(color: string): string {
    return contrastRatio(color, DARK_INK) >= contrastRatio(color, LIGHT_INK) ? DARK_INK : LIGHT_INK;
}

// CSS variables that paint an element with a team's colour
export function teamStyle(color: string): CSSProperties {
    return { "--team": color, "--ink": inkFor(color) } as CSSProperties;
}
