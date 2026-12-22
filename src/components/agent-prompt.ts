import { useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";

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

/** Opens a new chat with the agent and sends it this prompt. */
export function useAskAgent() {
	const navigate = useNavigate();
	return useCallback(
		(prompt: string) => {
			pending = prompt;
			void navigate({ to: "/agent" });
		},
		[navigate],
	);
}
