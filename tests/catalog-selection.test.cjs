const assert = require("node:assert/strict");
const { test } = require("node:test");
const { act, loadSource, mount, logger } = require("./helpers.cjs");
test("A1/A2 and My Words defaults preserve a manual deselection on future emissions", async () => {
	const { useSelectionStore: store } = loadSource(
		"shared/selection/selectionStore.ts",
	);
	store.getState().setHasHydrated(true);
	let emit;
	const { useDefaultCatalogSelection } = loadSource(
		"shared/selection/useDefaultCatalogSelection.ts",
		{
			"@/shared/selection/selectionStore": { useSelectionStore: store },
			"@/utils/logger": { logger },
			"@/db/repositories/userSettings.repository": {
				userSettingsRepository: { get: async () => null, set: async () => {} },
			},
			"@/db/repositories/vocabcatalog.repository": {
				vocabcatalogRepository: {
					observeByLanguage: () => ({
						subscribe: (callback) => {
							emit = callback;
							return { unsubscribe() {} };
						},
					}),
				},
			},
		},
	);
	function Probe() {
		useDefaultCatalogSelection(1, "nl");
		return null;
	}
	const tree = await mount(Probe);
	const rows = [
		{ remoteId: 1, title: "A1", owner: 0 },
		{ remoteId: 2, title: "A2", owner: 0 },
		{ remoteId: 3, title: "My Words", owner: 1 },
	];
	await act(async () => emit(rows));
	assert.deepEqual(store.getState().currentCatalogs, [1, 2, 3]);
	await act(async () => store.getState().setCurrentCatalogs([1, 2]));
	await act(async () => emit(rows));
	assert.deepEqual(store.getState().currentCatalogs, [1, 2]);
	await act(async () => tree.unmount());
});

test("late catalog rows from a previous language cannot replace the current catalog", async () => {
	const { React, deferred, translation } = require("./helpers.cjs");
	const gate = deferred();
	const { useSelectionStore: store } = loadSource(
		"shared/selection/selectionStore.ts",
	);
	let value;
	const user = { userId: 1, language_learn: "nl", language_speak: "en" };
	const { useCatalog } = loadSource("features/catalog/hooks/useCatalog.ts", {
		"@/shared/session/useSession": { useSessionUser: () => ({ user }) },
		"@/shared/selection/selectionStore": { useSelectionStore: store },
		"@/shared/vocabulary/vocabularyStore": {
			useVocabularyStore: Object.assign(
				() => ({ topicTranslations: [], lastSyncTime: null }),
				{ getState: () => ({ lastSyncTime: null }) },
			),
		},
		"expo-router": {
			useFocusEffect: (callback) => React.useEffect(callback, [callback]),
		},
		"react-i18next": translation,
		"@/utils/logger": { logger },
		"@/db/repositories/words.repository": {
			wordsRepository: { getTopicsByCatalogs: async () => new Set() },
		},
		"@/db/repositories/learning.repository": { learningRepository: {} },
		"@/db/repositories/userSettings.repository": {
			userSettingsRepository: { set: async () => {} },
		},
		"@/db/repositories/topics.repository": {
			topicsRepository: { getByLanguage: async () => [] },
		},
		"@/db/repositories/vocabcatalog.repository": {
			vocabcatalogRepository: {
				getByLanguage: async (language) =>
					language === "nl" ? gate.promise : [{ title: "New", remoteId: 2 }],
			},
		},
	});
	function Probe() {
		value = useCatalog();
		return null;
	}
	const tree = await mount(Probe);
	user.language_learn = "de";
	await act(async () => tree.update(React.createElement(Probe)));
	assert.equal(value.catalogs[0].remoteId, 2);
	await act(async () => gate.resolve([{ title: "Old", remoteId: 1 }]));
	assert.equal(value.catalogs[0].remoteId, 2);
	await act(async () => tree.unmount());
});

test("the train button selects only its topic without changing levels or triggering the row toggles", async () => {
	const { React, native, ui, translation, Colors } = require("./helpers.cjs");
	const { useSelectionStore: store } = loadSource(
		"shared/selection/selectionStore.ts",
	);
	const { useVocabularyStore } = loadSource(
		"shared/vocabulary/vocabularyStore.ts",
	);
	store.setState({
		_hasHydrated: true,
		topicsInitialized: true,
		currentCatalogs: [1, 3],
		currentTopics: [4, 5],
	});
	const topics = [4, 5, 6].map((remoteId) => ({
		remoteId,
		title: `Topic ${remoteId}`,
	}));
	const routes = [];
	const { default: Catalog } = loadSource(
		"features/catalog/screens/CatalogScreen.tsx",
		{
			"@expo/vector-icons/FontAwesome5": "Icon",
			"@/shared/selection/selectionStore": { useSelectionStore: store },
			"@/shared/session/useSession": {
				useSessionUser: () => ({
					user: { userId: 1, language_learn: "nl", language_speak: "ru" },
				}),
			},
			"@/shared/vocabulary/vocabularyStore": { useVocabularyStore },
			"@/db/repositories/topics.repository": {
				topicsRepository: { getByLanguage: async () => topics },
			},
			"@/db/repositories/vocabcatalog.repository": {
				vocabcatalogRepository: { getByLanguage: async () => [] },
			},
			"@/db/repositories/words.repository": {
				wordsRepository: {
					getTopicsByCatalogs: async () => new Set([4, 5, 6]),
					getByTopicIds: async () => [],
				},
			},
			"@/db/repositories/learning.repository": { learningRepository: {} },
			"@/db/repositories/userSettings.repository": {
				userSettingsRepository: { set: async () => {} },
			},
			"expo-router": {
				useFocusEffect: (callback) => React.useEffect(callback, [callback]),
				router: { push: (route) => routes.push(route) },
			},
			"react-native": {
				...native,
				FlatList: ({ data, renderItem, keyExtractor }) =>
					data.map((item) =>
						React.cloneElement(renderItem({ item }), {
							key: keyExtractor(item),
						}),
					),
			},
			"react-native-safe-area-context": { SafeAreaView: "SafeAreaView" },
			"react-i18next": translation,
			"@/mob-ui": ui,
			"@/mob-ui/brand/colors": { Colors },
			"@/utils/logger": { logger },
		},
	);
	const tree = await mount(Catalog);
	const buttons = tree.root.findAllByType("Button");
	assert.equal(buttons.length, 3);
	for (const button of buttons) {
		assert.equal(button.findByType("Icon").props.name, "play");
		assert.equal(button.findAllByType("Text").length, 0);
	}
	assert.equal(buttons[2].props.accessibilityLabel, "train_topic · Topic 6");
	await act(async () => buttons[2].props.onPress());
	assert.deepEqual(store.getState().currentTopics, [6]);
	assert.deepEqual(store.getState().currentCatalogs, [1, 3]);
	assert.deepEqual(routes, [
		{
			pathname: "/authorized/learning/mix-training",
			params: { source: "topic" },
		},
	]);
	const rows = tree.root
		.findAllByType("Pressable")
		.filter((row) => row.props.accessibilityRole === "checkbox");
	await act(async () => rows[0].props.onPress());
	assert.deepEqual(store.getState().currentTopics, [6, 4]);
	await act(async () => rows[1].props.onLongPress());
	assert.deepEqual(store.getState().currentTopics, [5]);
	assert.equal(routes.length, 1);
	await act(async () => tree.unmount());
});
