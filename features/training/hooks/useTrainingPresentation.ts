import { readNextTopic, type NextTopic } from "../services/topicCompletion";
import { useOperationScope } from "@/shared/lifecycle/useOperationScope";
import {
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { useTranslation } from "react-i18next";
import { router } from "expo-router";
import { BackgroundContext } from "@/context/BackgroundContext";
import { ExerciseContext } from "@/features/training/components/ExerciseProvider";
import { useAudioReadiness } from "@/shared/audio/useAudioReadiness";
import { useSelectionStore } from "@/shared/selection/selectionStore";
import { useSessionUser } from "@/shared/session/useSession";
import { Colors } from "@/mob-ui/brand/colors";
import { logger } from "@/utils/logger";
import { shuffleArray } from "@/utils";
import EXERCISES_APPS from "@/shared/training/presentation";
import type { LearningTrainingName } from "@/shared/progress/exercises";

export type MixSource = "topic" | "dialogue";

export function useTrainingPresentation(
	exercise: LearningTrainingName | undefined,
	excludedExercises: LearningTrainingName[],
	mixSource?: MixSource,
) {
	const { t } = useTranslation();

	const [currentExercise, setCurrentExercise] =
		useState<LearningTrainingName | null>(null);
	const [currentTitle, setCurrentTitle] = useState<string>("");
	const [isSelectingExercise, setIsSelectingExercise] = useState(false);
	const [mixComplete, setMixComplete] = useState(false);
	const [selectionError, setSelectionError] = useState(false);
	const selectionRequestId = useRef(0);
	const [progressFlashTrigger, setProgressFlashTrigger] = useState(0);
	const [finishedTask, setFinishedTask] = useState<string | null>(null);
	const [prompt, setPrompt] = useState<"exercise" | "mix" | NextTopic | null>(
		null,
	);
	const nextTopic = typeof prompt === "object" ? prompt : null;
	const {
		addCompleteListener,
		removeCompleteListener,
		setCurrentTrainingId,
		currentTrainingId,
		startReview,
		status: trainingStatus,
		retry: retryTraining,
		queueReady,
		getIncompleteTrainingIds,
		wordsPool: { currentPairs, taskKey },
		sessionStats: { totalCount, successEventCount },
	} = useContext(ExerciseContext);
	const isExerciseReady = queueReady && currentTrainingId === currentExercise;
	const { setColor, setOpacity } = useContext(BackgroundContext);
	const { user } = useSessionUser();
	const { currentCatalogs, currentTopics, setCurrentTopics } =
		useSelectionStore();
	const { isAudioReady, isAudioReadinessLoading } = useAudioReadiness();
	const begin = useOperationScope(
		JSON.stringify([
			user?.userId,
			user?.language_learn,
			user?.language_speak,
			currentCatalogs,
			currentTopics,
			currentExercise,
		]),
	);
	const selectedTopicId =
		mixSource !== "dialogue" && currentTopics.length === 1
			? currentTopics[0]
			: null;
	const isListeningAudioUnavailable =
		exercise === "listening_practice" &&
		!isAudioReadinessLoading &&
		!isAudioReady;

	const effectiveExcludedExercises = useMemo(() => {
		if (
			(!isAudioReadinessLoading && isAudioReady) ||
			excludedExercises.includes("listening_practice")
		) {
			return excludedExercises;
		}

		return [...excludedExercises, "listening_practice"];
	}, [excludedExercises, isAudioReady, isAudioReadinessLoading]);

	const orderedTrainingIds = useMemo(
		() =>
			(Object.keys(EXERCISES_APPS) as LearningTrainingName[]).filter(
				(trainingId) => !effectiveExcludedExercises.includes(trainingId),
			),
		[effectiveExcludedExercises],
	);
	const nextTrainingId = useMemo(() => {
		if (!currentExercise) {
			return null;
		}

		const currentIndex = orderedTrainingIds.indexOf(currentExercise);

		if (currentIndex === -1) {
			return null;
		}

		return (
			orderedTrainingIds[(currentIndex + 1) % orderedTrainingIds.length] ?? null
		);
	}, [currentExercise, orderedTrainingIds]);

	useEffect(() => {
		if (!currentExercise) return;
		setCurrentTrainingId(currentExercise);
	}, [currentExercise, setCurrentTrainingId]);

	useEffect(
		() => () => {
			setCurrentTrainingId(null);
		},
		[setCurrentTrainingId],
	);

	const setRandomExercise = useCallback(
		async (review = false) => {
			const requestId = ++selectionRequestId.current;
			setIsSelectingExercise(true);
			setSelectionError(false);
			try {
				const incompleteIds = await getIncompleteTrainingIds(
					orderedTrainingIds,
					review,
				);
				if (requestId !== selectionRequestId.current) return;
				const nextId = shuffleArray(incompleteIds)[0];
				setMixComplete(!nextId);
				if (nextId) setCurrentExercise(nextId);
			} catch (error) {
				if (requestId !== selectionRequestId.current) return;
				logger.error("Failed to select next mix exercise", error, "db");
				setSelectionError(true);
			} finally {
				if (requestId === selectionRequestId.current)
					setIsSelectingExercise(false);
			}
		},
		[getIncompleteTrainingIds, orderedTrainingIds],
	);

	useEffect(
		() => () => {
			selectionRequestId.current += 1;
		},
		[],
	);

	const onExerciseComplete = useCallback(() => {
		if (exercise) setFinishedTask(taskKey);
		else void setRandomExercise();
	}, [exercise, setRandomExercise, taskKey]);

	useEffect(() => {
		if (!taskKey) setFinishedTask(null);
	}, [taskKey]);

	useEffect(() => {
		if (!exercise && !currentExercise && queueReady) {
			void setRandomExercise(mixSource === "topic");
		}
	}, [currentExercise, exercise, queueReady, mixSource, setRandomExercise]);

	useEffect(() => {
		addCompleteListener(onExerciseComplete);
		return () => {
			removeCompleteListener(onExerciseComplete);
		};
	}, [addCompleteListener, removeCompleteListener, onExerciseComplete]);

	useEffect(() => {
		if (exercise) {
			setCurrentExercise(exercise);
		}
	}, [exercise]);

	useEffect(() => {
		if (!currentExercise) return;
		const exercise = EXERCISES_APPS[currentExercise];

		setColor(exercise?.backgroundColor ?? Colors.backgrounds.green);
		setOpacity(1);
		setCurrentTitle(t(exercise?.titleId ?? ""));

		return () => {
			setColor(Colors.backgrounds.green);
			setOpacity(0.3);
		};
	}, [currentExercise, setColor, setOpacity, t]);

	// Coverage can reach 100% on the first of four matches. Wait for the
	// exercise's own finish event as well as persistence of the last result.
	const answered = successEventCount > 0;
	const completed =
		isExerciseReady &&
		trainingStatus === "completed" &&
		(exercise
			? currentExercise === exercise &&
				(!answered || (taskKey != null && finishedTask === taskKey))
			: mixComplete && answered);
	useEffect(() => {
		setPrompt(null);
		if (!completed) return;
		const current = begin();
		let active = true;
		const resolvePrompt = async () => {
			let topic: NextTopic | null = null;
			if (
				selectedTopicId != null &&
				user?.userId &&
				user.language_learn &&
				currentCatalogs.length
			) {
				try {
					topic = await readNextTopic(
						user.userId,
						user.language_learn,
						currentCatalogs,
						selectedTopicId,
					);
				} catch (error) {
					logger.error("Unable to find the next topic", error, "db");
				}
			}
			if (active && current())
				setPrompt(topic ?? (exercise ? "exercise" : "mix"));
		};

		if (answered && exercise) setProgressFlashTrigger((value) => value + 1);
		const timer =
			answered && exercise ? setTimeout(resolvePrompt, 900) : undefined;
		if (!timer) void resolvePrompt();
		return () => {
			active = false;
			clearTimeout(timer);
		};
	}, [
		answered,
		begin,
		completed,
		currentCatalogs,
		exercise,
		selectedTopicId,
		user?.language_learn,
		user?.userId,
	]);

	const handleContinueCurrentTraining = useCallback(() => {
		setPrompt(null);
		if (exercise) startReview?.();
		else void setRandomExercise(true);
	}, [exercise, setRandomExercise, startReview]);

	const handleOpenNextTraining = useCallback(() => {
		if (!nextTrainingId) {
			return;
		}

		setPrompt(null);
		router.replace({
			pathname: `/authorized/learning/${nextTrainingId}`,
		});
	}, [nextTrainingId]);

	const handleOpenNextTopic = useCallback(() => {
		if (!nextTopic) return;

		setPrompt(null);
		setCurrentTopics([nextTopic.id]);
		if (exercise) {
			const first = orderedTrainingIds.find((id) =>
				nextTopic.unfinished.includes(id),
			);
			if (first && first !== exercise) {
				router.replace({ pathname: `/authorized/learning/${first}` });
			}
		} else if (mixSource !== "topic") {
			router.replace({
				pathname: "/authorized/learning/mix-training",
				params: { source: "topic" },
			});
		}
	}, [exercise, mixSource, nextTopic, orderedTrainingIds, setCurrentTopics]);

	return {
		trainingStatus,
		retryTraining,
		t,
		currentExercise,
		currentTitle,
		isSelectingExercise,
		mixComplete,
		showMixResult: mixComplete && (!completed || prompt === "mix"),
		selectionError,
		progressFlashTrigger,
		showMasteredPrompt: prompt === "exercise",
		nextTopic,
		isExerciseReady,
		isListeningAudioUnavailable,
		totalCount,
		currentPairs,
		setRandomExercise,
		handleOpenNextTopic,
		handleContinueCurrentTraining,
		handleOpenNextTraining,
	};
}
