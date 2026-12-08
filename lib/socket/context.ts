// Shared plumbing for the event handlers of one connected socket
import { Server, Socket } from "socket.io";
import { z } from "zod";

export function createContext(io: Server, socket: Socket) {
    // Wrap every game handler: validate the payload, normalize the room id
    // and turn any thrown error into an ERROR event instead of a crash.
    const on = <S extends z.ZodType>(
        event: string,
        schema: S,
        handler: (payload: z.output<S>) => void,
        invalid: { event: string; message: string } = { event: "ERROR", message: `Invalid payload for ${event}` }
    ) => {
        socket.on(event, (raw: unknown) => {
            try {
                const parsed = schema.safeParse(raw);
                if (!parsed.success) {
                    socket.emit(invalid.event, { message: invalid.message });
                    return;
                }
                handler(parsed.data);
            } catch (err) {
                console.error(`[Socket] Error in ${event} handler:`, err);
                socket.emit("ERROR", { message: "Internal server error" });
            }
        });
    };

    return { io, socket, on };
}

export type SocketContext = ReturnType<typeof createContext>;
