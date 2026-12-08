// API Route for file uploads
import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { requireAdmin } from "@/lib/adminAuth";

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");

// Whole file is buffered in memory before writing, so cap the size
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB

// The stored extension comes from this map, never from the client filename:
// a spoofed name like "x.html" must not end up served from /uploads as HTML
const MIME_EXTENSIONS: Record<string, string> = {
    "audio/mpeg": "mp3",
    "audio/mp3": "mp3",
    "audio/m4a": "m4a",
    "audio/x-m4a": "m4a",
    "video/mp4": "mp4",
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/gif": "gif",
    "image/webp": "webp",
};

// Ensure upload directory exists
async function ensureUploadDir() {
    try {
        await mkdir(UPLOAD_DIR, { recursive: true });
    } catch {
        // Directory already exists
    }
}

export async function POST(request: NextRequest) {
    try {
        const auth = requireAdmin(request);
        if (auth) return auth;

        await ensureUploadDir();

        const formData = await request.formData();
        const file = formData.get("file") as File;

        if (!file) {
            return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
        }

        // Validate file type
        const extension = MIME_EXTENSIONS[file.type];
        if (!extension) {
            return NextResponse.json(
                { error: "Invalid file type. Allowed: mp3, m4a, mp4, jpg, png, gif, webp" },
                { status: 400 }
            );
        }

        if (file.size > MAX_FILE_SIZE) {
            return NextResponse.json(
                { error: `File too large. Max ${MAX_FILE_SIZE / (1024 * 1024)} MB` },
                { status: 413 }
            );
        }

        // Generate unique filename (uuid + allowlisted extension)
        const filename = `${randomUUID()}.${extension}`;
        const filepath = path.join(UPLOAD_DIR, filename);

        // Write file to disk
        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);
        await writeFile(filepath, buffer);

        // Determine media type
        let mediaType: "audio" | "video" | "image" = "image";
        if (file.type.startsWith("audio/")) {
            mediaType = "audio";
        } else if (file.type.startsWith("video/")) {
            mediaType = "video";
        }

        // Return public URL
        const url = `/uploads/${filename}`;

        return NextResponse.json({
            url,
            filename,
            mediaType,
            originalName: file.name,
        }, { status: 201 });
    } catch (error) {
        console.error("Error uploading file:", error);
        return NextResponse.json({ error: "Failed to upload file" }, { status: 500 });
    }
}
