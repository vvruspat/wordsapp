import { Redirect } from "expo-router";

// Keep old links working without starting the retired introduction flow.
export default function WordIntroRedirect() {
	return <Redirect href="/authorized/learning" />;
}
