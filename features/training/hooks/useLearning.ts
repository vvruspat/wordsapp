import { useContext, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { BackgroundContext } from "@/context/BackgroundContext";
import { Colors } from "@/mob-ui/brand/colors";

export function useLearning() {
	const { setColor, setOpacity } = useContext(BackgroundContext);

	useEffect(() => {
		setColor(Colors.backgrounds.green);
		setOpacity(1);
		return () => {
			setOpacity(0.3);
		};
	}, [setColor, setOpacity]);

	return useTranslation();
}
