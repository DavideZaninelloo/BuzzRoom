// Network utilities for local IP detection
import { networkInterfaces } from "os";

export function getLocalIP(): string {
    const nets = networkInterfaces();

    for (const name of Object.keys(nets)) {
        const netInterface = nets[name];
        if (!netInterface) continue;

        for (const net of netInterface) {
            // Skip internal and non-IPv4 addresses
            if (net.family === "IPv4" && !net.internal) {
                return net.address;
            }
        }
    }

    return "localhost";
}

export function getServerUrl(port: number = 3000): string {
    const ip = getLocalIP();
    return `http://${ip}:${port}`;
}
