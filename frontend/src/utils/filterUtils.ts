export const toUniqueSortedStrings = (values: Array<string | undefined | null>): string[] => {
    return Array.from(new Set(values.map((value) => (value ?? '').trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b));
};
