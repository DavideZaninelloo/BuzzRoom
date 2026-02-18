// API Route for file uploads
import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import { requireAdmin } from "@/lib/adminAuth";

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");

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
        const allowedTypes = [
            "audio/mpeg",
            "audio/mp3",
            "audio/m4a",
            "audio/x-m4a",
            "video/mp4",
            "image/jpeg",
            "image/png",
            "image/gif",
            "image/webp",
        ];

        if (!allowedTypes.includes(file.type)) {
            return NextResponse.json(
                { error: "Invalid file type. Allowed: mp3, m4a, mp4, jpg, png, gif, webp" },
                { status: 400 }
            );
        }

        // Generate unique filename
        const extension = file.name.split(".").pop();
        const filename = `${uuidv4()}.${extension}`;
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
