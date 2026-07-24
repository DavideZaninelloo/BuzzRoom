/** @type {import('next').NextConfig} */
const nextConfig = {
    // Allow connections from mobile devices on local network (LAN + hotspot)
    // Covers: standard LAN (192.168.x.x), corporate (10.x.x.x), Apple hotspot (172.20.x.x),
    // and any other RFC-1918 range that might be used
    allowedDevOrigins: [
        "192.168.0.*",
        "192.168.1.*",
        "192.168.2.*",
        "10.0.0.*",
        "10.0.1.*",
        "172.20.10.*",  // iPhone personal hotspot
        "172.16.*",
        "172.17.*",
        "172.18.*",
        "172.19.*",
        "172.20.*",
        "172.21.*",
        "172.22.*",
        "172.23.*",
        "172.24.*",
        "172.25.*",
        "172.26.*",
        "172.27.*",
        "172.28.*",
        "172.29.*",
        "172.30.*",
        "172.31.*",
        "localhost",
        "127.0.0.1",
    ],

    // Allow server actions from local network devices
    experimental: {
        serverActions: {
            allowedOrigins: ["*"],
        },
        // Turbopack's persistent cache gets corrupted on exFAT volumes
        // ("Loading persistence directory failed: invalid digit found in
        // string" on every restart) — keep it off, the project is small
        turbopackFileSystemCacheForDev: false,
        turbopackFileSystemCacheForBuild: false,
    },

    // Next 16 builds with Turbopack by default; an empty config keeps defaults
    // and silences the webpack+turbopack coexistence error
    turbopack: {},

    // Disable strict mode for Socket.io compatibility (prevents double-mount effects)
    reactStrictMode: false,

    // CORS headers for all routes (needed for cross-device API calls)
    async headers() {
        return [
            {
                source: "/:path*",
                headers: [
                    { key: "Access-Control-Allow-Credentials", value: "true" },
                    { key: "Access-Control-Allow-Origin", value: "*" },
                    { key: "Access-Control-Allow-Methods", value: "GET,DELETE,PATCH,POST,PUT" },
                    { key: "Access-Control-Allow-Headers", value: "Accept, Content-Type" },
                ],
            },
        ];
    },

    webpack: (config, { dev }) => {
        if (dev) {
            config.watchOptions = {
                ignored: ["**/node_modules", "**/.git", "**/data/**"],
            };
        }
        return config;
    },
};

module.exports = nextConfig;
