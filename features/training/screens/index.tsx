import { useLearning } from "../hooks/useLearning";
import { router } from "expo-router";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LearningCatalog } from "@/features/training/components/LearningCatalog";
import { WButton, WText } from "@/mob-ui";
import { styles } from "@/general.styles";

export default function Learning() {
	const { t } = useLearning();

	return (
		<SafeAreaView mode="padding" edges={["top"]} style={styles.page}>
			<View
				style={{
					gap: 16,
					flex: 1,
					width: "100%",
					alignItems: "flex-start",
					justifyContent: "flex-start",
				}}
			>
				<WText mode="primary" size="2xl">
					{t("learning_title")}
				</WText>

				<LearningCatalog
					onTrainingPress={(trainingId) =>
						router.push({
							pathname: `/authorized/learning/${trainingId}`,
						})
					}
				/>

				<WButton
					mode="primary"
					fullWidth
					onPress={() => router.push("/authorized/learning/mix-training")}
				>
					<WText mode="inverted">{t("mix_training_button")}</WText>
				</WButton>
			</View>
		</SafeAreaView>
	);
}
