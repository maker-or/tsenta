import { useAskAgent } from "@/components/agent-prompt";
import { Home } from "@/components/home";

/** Version B. It starts as the home screen the app has now. */
export function VersionB() {
	return <Home tab={null} onTab={() => {}} onAsk={useAskAgent()} />;
}
