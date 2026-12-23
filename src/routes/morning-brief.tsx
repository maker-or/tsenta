import { createFileRoute } from "@tanstack/react-router";
import { MorningBriefPreview } from "@/showcase/morning-brief";
export const Route = createFileRoute("/morning-brief")({
	head: () => ({
		meta: [
			{ title: "Morning brief · Tsenta" },
			{ name: "robots", content: "noindex" },
		],
	}),
	component: MorningBriefPreview,
});
