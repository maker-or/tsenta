import { useDashboard } from "@/components/dashboard-data";
import { OpenFolioIllustration } from "@/components/empty-state-illustrations";
import { LoadError } from "@/components/load-error";
import { Badge } from "@/components/ui/badge";
import {
	Card,
	CardDescription,
	CardFooter,
	CardGroup,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { fontWeights } from "@/lib/font-weight";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { cn } from "@/lib/utils";

export function YourApplicationsSection() {
	const { size } = useSizeContext();
	const { applications, reload } = useDashboard();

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

			{applications.status === "loading" && (
				<div aria-busy="true" className="flex flex-col gap-2 py-3">
					<span className="sr-only">Loading applications</span>
					<Skeleton className="h-4 w-1/2" />
					<Skeleton className="h-3.5 w-1/3" />
				</div>
			)}
			{applications.status === "error" && (
				<LoadError message={applications.message} onRetry={reload} />
			)}
			{applications.status === "ready" && applications.data.length > 0 && (
				<CardGroup orientation="inline">
					{applications.data.map((application) => (
						<Card key={application.id} className="px-2.5">
							<CardHeader>
								<CardTitle>{application.title ?? "Untitled role"}</CardTitle>
								<CardDescription className={typeClass("body", size)}>
									{application.companyName}
								</CardDescription>
							</CardHeader>
							{application.status && (
								<CardFooter>
									<Badge variant="solid" color="gray">
										{application.status}
									</Badge>
								</CardFooter>
							)}
						</Card>
					))}
				</CardGroup>
			)}
			{applications.status === "ready" && !applications.data.length && (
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
			)}
		</section>
	);
}
