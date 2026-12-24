import FontAwesome5 from "@expo/vector-icons/FontAwesome5";
import { Pressable, View } from "react-native";
import Topic from "@/db/models/Topic";
import { WButton, WCard, WText } from "@/mob-ui";
import { Colors } from "@/mob-ui/brand/colors";

type TopicItemProps = Pick<Topic, "title"> & {
	selected: boolean;
	onPress: () => void;
	onLongPress?: () => void;
	onTrain: () => void;
	trainLabel: string;
	learnedCount?: number;
	totalCount?: number;
	translatedTitle?: string;
	greenScore?: number;
	yellowScore?: number;
};

export const TopicItem = (props: TopicItemProps) => {
	const total = props.totalCount ?? 0;
	const green = props.greenScore ?? 0;
	const yellow = props.yellowScore ?? 0;
	const showChart = total > 0;

	return (
		<WCard
			style={{
				flex: 0,
				flexDirection: "row",
				alignItems: "center",
				gap: 12,
				padding: 0,
				paddingRight: 12,
				borderWidth: 2,
				borderColor: props.selected ? Colors.greys.white : Colors.transparent,
			}}
		>
			<Pressable
				onPress={props.onPress}
				onLongPress={props.onLongPress}
				accessibilityRole="checkbox"
				accessibilityState={{ checked: props.selected }}
				style={{
					flex: 1,
					paddingVertical: 12,
					paddingLeft: 16,
					gap: 3,
				}}
			>
				<WText mode="primary" size="xl" align="left">
					{props.title}
				</WText>
				{props.translatedTitle && (
					<WText mode="secondary" size="sm" align="left">
						{props.translatedTitle}
					</WText>
				)}
				<View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
					{props.totalCount !== undefined && (
						<WText mode="secondary" size="sm">
							{props.learnedCount ?? 0}/{props.totalCount}
						</WText>
					)}
					{showChart && (
						<View
							style={{
								flexDirection: "row",
								height: 4,
								borderRadius: 2,
								overflow: "hidden",
								flex: 1,
							}}
						>
							{green > 0 && (
								<View
									style={{
										flex: green,
										backgroundColor: Colors.accents.green,
									}}
								/>
							)}
							{yellow > 0 && (
								<View
									style={{
										flex: yellow,
										backgroundColor: Colors.backgrounds.yellow,
									}}
								/>
							)}
							<View
								style={{
									flex: Math.max(total - green - yellow, 0),
									backgroundColor: Colors.greys.grey4,
								}}
							/>
						</View>
					)}
				</View>
			</Pressable>
			<WButton
				mode="primary"
				fullWidth={false}
				accessibilityRole="button"
				accessibilityLabel={`${props.trainLabel} · ${props.title}`}
				onPress={props.onTrain}
				style={{
					width: 48,
					height: 48,
					paddingHorizontal: 0,
					paddingVertical: 0,
					borderRadius: 24,
				}}
			>
				<FontAwesome5
					name="play"
					size={18}
					color={Colors.dark.black}
					style={{ marginLeft: 2 }}
					accessible={false}
				/>
			</WButton>
		</WCard>
	);
};
