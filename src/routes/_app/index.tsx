import { createFileRoute } from "@tanstack/react-router";
import { useAskAgent } from "@/components/agent-prompt";
import { asHomeTab, type HomeTab } from "@/components/app-sidebar";
import { Home } from "@/components/home";

export const Route = createFileRoute("/_app/")({
	validateSearch: (search): { tab?: HomeTab } => {
		const tab = asHomeTab(search.tab);
		return tab ? { tab } : {};
	},
	component: HomePage,
});

function HomePage() {
	const navigate = Route.useNavigate();
	return (
		<Home
			tab={Route.useSearch().tab ?? null}
			onTab={(tab) => navigate({ search: tab ? { tab } : {} })}
			onAsk={useAskAgent()}
		/>
	);
}
