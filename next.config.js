/** @type {import('next').NextConfig} */
const nextConfig = {
    // Allow connections from mobile devices on local network
    experimental: {
        serverActions: {
            allowedOrigins: ["*"],
        },
    },

    // Allow dev requests from local network devices
    allowedDevOrigins: [
        "192.168.1.*",
        "192.168.0.*",
        "10.0.0.*",
        "localhost",
    ],

    // Disable strict mode for Socket.io compatibility
    reactStrictMode: false,

    // Handle dynamic routes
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
};

module.exports = nextConfig;
