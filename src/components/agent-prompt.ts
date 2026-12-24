import { useNavigate } from "@tanstack/react-router";
import {
	createContext,
	useCallback,
	useContext,
	useSyncExternalStore,
} from "react";
import type { briefMessage } from "@/lib/brief-ask";
import { agentFor, type MochiAgent } from "@/lib/mochi-agents";

/** Words, or a button in the morning brief with what it is about. */
export type Prompt = string | ReturnType<typeof briefMessage>;

// The prompt typed on the home screen, waiting for the agent page to send it.
// It is kept in memory, not in the URL: it stays out of browser history and
// server logs, and a reload can't send it twice.
let pending: Prompt | null = null;
/** Goes up with each prompt, so an empty chat that is open already hears of it. */
let asked = 0;
const listeners = new Set<() => void>();

export const useAskedCount = () =>
	useSyncExternalStore(
		(listener) => {
			listeners.add(listener);
			return () => listeners.delete(listener);
		},
		() => asked,
		() => 0,
	);

export function hasPendingPrompt() {
	return pending !== null;
}

/** Who the waiting prompt is for, so the right Mochi is there from the start. */
export const pendingAgent = (): MochiAgent => agentFor(pending);

export function takePendingPrompt() {
	const prompt = pending;
	pending = null;
	return prompt;
}

/** Set on the components page, which has no chat to open. */
export const AskAgentContext = createContext<((prompt: Prompt) => void) | null>(
	null,
);

/** Opens a new chat with the agent and sends it this prompt. */
export function useAskAgent() {
	const navigate = useNavigate();
	const instead = useContext(AskAgentContext);
	const ask = useCallback(
		(prompt: Prompt) => {
			pending = prompt;
			asked++;
			void navigate({ to: "/agent" });
			for (const listener of listeners) listener();
		},
		[navigate],
	);
	return instead ?? ask;
}
