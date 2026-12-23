import { useNavigate } from "@tanstack/react-router";
import { createContext, useCallback, useContext } from "react";

// The prompt typed on the home screen, waiting for the agent page to send it.
// It is kept in memory, not in the URL: it stays out of browser history and
// server logs, and a reload can't send it twice.
let pending: string | null = null;

export function hasPendingPrompt() {
	return pending !== null;
}

export function takePendingPrompt() {
	const prompt = pending;
	pending = null;
	return prompt;
}

/** Set on the components page, which has no chat to open. */
export const AskAgentContext = createContext<((prompt: string) => void) | null>(
	null,
);

/** Opens a new chat with the agent and sends it this prompt. */
export function useAskAgent() {
	const navigate = useNavigate();
	const instead = useContext(AskAgentContext);
	const ask = useCallback(
		(prompt: string) => {
			pending = prompt;
			void navigate({ to: "/agent" });
		},
		[navigate],
	);
	return instead ?? ask;
}
