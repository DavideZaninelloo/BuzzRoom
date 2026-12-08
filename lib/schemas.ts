// Every socket payload comes from a device we don't control: parse before use.
import { z } from "zod";

export const MAX_TEAM_NAME = 24;
export const MAX_TEAMS = 20;

const roomId = z.string().trim().min(1).max(12).transform((value) => value.toUpperCase());
const teamId = z.string().min(1).max(64);
const index = z.number().int().min(0).max(999);

const room = z.object({ roomId });

export const schemas = {
    room,
    createTeam: room.extend({
        teamName: z.string().trim().min(1).max(MAX_TEAM_NAME),
        color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    }),
    joinTeam: room.extend({ teamId }),
    reconnect: room.extend({ teamId, token: z.string().max(128).optional() }),
    submitAnswer: room.extend({ answer: z.string().max(200) }),
    revealAnswer: room.extend({ teamId, answerIndex: index }),
    revealClue: room.extend({ clueIndex: index }),
};
