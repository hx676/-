import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type ModelUsageState = {
    /** Map of model ID -> usage count */
    usageCounts: Record<string, number>;
    /** Record a usage of a model (increment its count by 1) */
    recordUsage: (modelId: string) => void;
};

export const useModelUsageStore = create<ModelUsageState>()(
    persist(
        (set) => ({
            usageCounts: {},
            recordUsage: (modelId: string) =>
                set((state) => ({
                    usageCounts: {
                        ...state.usageCounts,
                        [modelId]: (state.usageCounts[modelId] || 0) + 1,
                    },
                })),
        }),
        {
            name: 'paicanvas_model_usage',
        },
    ),
);

/**
 * Sort models: first by usage frequency (descending), then alphabetically by display name.
 * Models with usage > 0 are placed before models with no usage.
 */
export const sortModelsByUsage = <T extends { id: string; provider?: string }>(
    models: T[],
    usageCounts: Record<string, number>,
): T[] => {
    return [...models].sort((a, b) => {
        const usageA = usageCounts[a.id] || 0;
        const usageB = usageCounts[b.id] || 0;

        // First sort by usage (descending)
        if (usageA !== usageB) {
            return usageB - usageA;
        }

        // Then sort alphabetically by display name (provider || id)
        const nameA = (a.provider || a.id).toLowerCase();
        const nameB = (b.provider || b.id).toLowerCase();
        return nameA.localeCompare(nameB);
    });
};
