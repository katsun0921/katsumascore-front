import type { SayoClient } from '@/types/sayo';
import { devToolsStore } from '@/libs/devtools';
import type { DevToolsStore } from '@/libs/devtools';
import { createSayoMockClient } from '@/components/features/sayo/mocks/sayoMockClient';
import {
  SAYO_AVAILABLE_DATA_SOURCES,
  SAYO_DEV_KEYS,
  SAYO_MOCK_SCENARIOS,
  SAYO_MOCK_SCENARIO_IDS,
} from '@/components/features/sayo/mocks/sayoMockScenarios';
import type { SayoMockScenario } from '@/components/features/sayo/mocks/sayoMockScenarios';

/**
 * 使う SayoClient を決める。
 * - 本番（開発者ツールが無効）：常に `apiClient`
 * - 開発サーバー：開発者ツールの設定に従う。既定は mock（通信せず料金がかからない）。
 *   `api` は、有効にした（`SAYO_API_MODE_ENABLED`。G10 で true にする）ときだけ。無効の間は mock に戻す
 * @param apiClient 本番の SayoClient（G4 の `src/libs/api/sayoChat.ts`）
 * @param store 設定ストア（テストで差し替える）
 */
export const resolveSayoClient = (apiClient: SayoClient, store: DevToolsStore = devToolsStore): SayoClient => {
  if (!store.enabled) return apiClient;
  const source = store.getChoice(SAYO_DEV_KEYS.dataSource, SAYO_AVAILABLE_DATA_SOURCES, 'mock');
  if (source === 'api') return apiClient;
  const scenario = store.getChoice(SAYO_DEV_KEYS.scenario, SAYO_MOCK_SCENARIO_IDS, 'normal');
  return createSayoMockClient(SAYO_MOCK_SCENARIOS[scenario].options);
};

/**
 * 会話を止めるかを決める。
 * - 本番（開発者ツールが無効）・API疎通確認：環境変数の値（`envPaused`）だけ
 * - 開発サーバーの mock：環境変数がオフでも、シナリオ「停止中」を選べば止める
 * @param envPaused 環境変数 NEXT_PUBLIC_SAYO_PAUSED の値（SayoRoot が読む）
 * @param store 設定ストア（テストで差し替える）
 */
export const resolveSayoPaused = (envPaused: boolean, store: DevToolsStore = devToolsStore): boolean => {
  if (envPaused || !store.enabled) return envPaused;
  const source = store.getChoice(SAYO_DEV_KEYS.dataSource, SAYO_AVAILABLE_DATA_SOURCES, 'mock');
  if (source === 'api') return false;
  const scenario: SayoMockScenario = SAYO_MOCK_SCENARIOS[store.getChoice(SAYO_DEV_KEYS.scenario, SAYO_MOCK_SCENARIO_IDS, 'normal')];
  return scenario.paused === true;
};
