import { learningRepository } from "@/db/repositories/learning.repository";
import { topicsRepository } from "@/db/repositories/topics.repository";
import { wordsRepository } from "@/db/repositories/words.repository";
import {
	TRAINING_IDS,
	type LearningTrainingName,
} from "@/shared/progress/exercises";
import { getIncompleteTrainings } from "@/utils/mixTrainingProgress";
import { buildTopicProgressStats } from "@/utils/topicProgress";

export type NextTopic = {
	id: number;
	title: string;
	unfinished: LearningTrainingName[];
};

export async function readNextTopic(
	userId: number,
	learningLanguage: string,
	currentCatalogs: number[],
	selectedTopicId: number,
): Promise<NextTopic | null> {
	if (!currentCatalogs.length) return null;
	const [topics, words, progress] = await Promise.all([
		topicsRepository.getByLanguage(learningLanguage),
		wordsRepository.findCandidates(learningLanguage, [], currentCatalogs),
		learningRepository.getByUser(userId),
	]);

	const stats = buildTopicProgressStats(words, progress);
	const current = stats.get(selectedTopicId);
	if (!current?.total || current.learned < current.total) return null;

	const ordered = [...topics].sort((a, b) => a.title.localeCompare(b.title));
	const index = ordered.findIndex(
		(topic) => topic.remoteId === selectedTopicId,
	);
	if (index < 0) return null;

	// Walk the dictionary once, wrapping at the end and never revisiting this topic.
	for (let offset = 1; offset < ordered.length; offset++) {
		const topic = ordered[(index + offset) % ordered.length];
		const candidate = stats.get(topic.remoteId);
		if (!candidate || candidate.learned >= candidate.total) continue;

		const ids = words
			.filter((word) => word.topic === topic.remoteId)
			.map((word) => word.remoteId);
		return {
			id: topic.remoteId,
			title: topic.title,
			unfinished: getIncompleteTrainings(ids, [...TRAINING_IDS], progress),
		};
	}
	return null;
}
