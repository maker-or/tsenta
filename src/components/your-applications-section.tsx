import { OpenFolioIllustration } from "@/components/empty-state-illustrations";
import { fontWeights } from "@/lib/font-weight";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { cn } from "@/lib/utils";

export function YourApplicationsSection() {
	const { size } = useSizeContext();

	return (
		<section
			aria-labelledby="your-applications-heading"
			className="flex flex-col gap-3"
		>
			<h2
				id="your-applications-heading"
				className={cn(typeClass("title", size), "text-foreground")}
				style={{ fontVariationSettings: fontWeights.semibold }}
			>
				Your applications
			</h2>

			<div className="flex flex-col items-center justify-center gap-1.5 px-6 py-8 text-center">
				<OpenFolioIllustration className="h-[116px] w-[155px] text-foreground" />
				<p
					className={cn(typeClass("subtitle", size), "text-foreground")}
					style={{ fontVariationSettings: fontWeights.semibold }}
				>
					No applications yet
				</p>
				<p className={cn(typeClass("body", size), "text-muted-foreground")}>
					Applications you submit or track will appear here.
				</p>
			</div>
		</section>
	);
}
