import {
	TRAINING_IDS,
	type LearningTrainingName,
} from "@/shared/progress/exercises";
import type LearningProgress from "@/db/models/LearningProgress";

type Progress = Pick<LearningProgress, "wordId" | "training" | "score">[];

function coveredSlots(progress: Progress) {
	return new Set(
		progress
			.filter((record) => record.score > 0)
			.map((record) => `${record.wordId}:${record.training}`),
	);
}

export function unfinishedWordsFirst(wordIds: number[], progress: Progress) {
	const succeeded = coveredSlots(progress);
	const unfinished: number[] = [];
	const learned: number[] = [];
	for (const id of wordIds) {
		const complete = TRAINING_IDS.every((training) =>
			succeeded.has(`${id}:${training}`),
		);
		(complete ? learned : unfinished).push(id);
	}
	return [...unfinished, ...learned];
}

export function getIncompleteTrainings(
	wordIds: number[],
	trainingIds: LearningTrainingName[],
	progress: Progress,
): LearningTrainingName[] {
	const succeeded = coveredSlots(progress);
	return trainingIds.filter((trainingId) =>
		wordIds.some((wordId) => !succeeded.has(`${wordId}:${trainingId}`)),
	);
}
