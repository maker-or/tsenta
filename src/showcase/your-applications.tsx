import { useRef, useState } from "react";
import {
	type Application,
	useApplications,
} from "@/components/use-applications";
import { YourApplicationsSection } from "@/components/your-applications-section";
import { defineEntry, type Named } from "@/showcase/entry";
import { pretendApplying } from "@/showcase/pretend-applying";
import { failure, never, PretendBackend } from "@/showcase/pretend-backend";
import { olderApplication, olderApplications } from "@/showcase/samples";

const STATES: Record<"some" | "ended" | "none" | "loading" | "error", Named> = {
	some: ["Some applications", "The jobs you have applied to, newest first."],
	ended: [
		"Can’t be sent",
		"Applications that can never go out, because the job closed or Tsenta can’t use its site.",
	],
	none: ["None yet", "You haven’t applied to anything."],
	loading: ["Loading", "Your applications are on their way."],
	error: [
		"Didn’t load",
		"We couldn’t get your applications, so you can try again.",
	],
};

type ApplicationValues = {
	state: keyof typeof STATES;
	longText: boolean;
};

const ENDED = [
	olderApplication("Mobile Engineer", "Tidewell", "failed", "closed"),
	olderApplication("Web Developer", "Copper Lane", "failed", "unsupported"),
];

const longNames = (application: Application): Application => ({
	...application,
	title:
		"Senior Staff Software Engineer, Developer Experience and Internal Platform Tools",
	companyName: "The International Consortium for Sustainable Ocean Logistics",
});

const List = () => <YourApplicationsSection applications={useApplications()} />;

export const yourApplications = defineEntry<ApplicationValues>({
	id: "your-applications",
	name: "Your applications",
	widths: { desktop: 640, phone: 342 },
	topics: [{ name: "The list", states: STATES }],
	start: {
		state: "some",
		longText: false,
	},
	longText: ({ state }) => state === "some",
	Demo({ values }) {
		const { state } = values;
		// It loads once the person presses Try again, never by itself.
		const pressed = useRef(false);
		const [answers] = useState(() => {
			const applying = pretendApplying({
				already:
					state === "ended"
						? ENDED
						: state === "none"
							? []
							: values.longText
								? olderApplications.map((row, index) =>
										index ? row : longNames(row),
									)
								: olderApplications,
			});
			return {
				...applying,
				...(state === "loading" && { list: () => never() }),
				...(state === "error" && {
					list: async () => {
						if (!pressed.current) {
							throw failure(
								"unavailable",
								"Tsenta isn’t answering. Try again.",
							);
						}
						return await applying.list?.({ sessionToken: "" });
					},
				}),
			} as typeof applying;
		});
		return (
			<PretendBackend answers={answers}>
				<div
					onClickCapture={() => {
						pressed.current = true;
					}}
				>
					<List />
				</div>
			</PretendBackend>
		);
	},
});
