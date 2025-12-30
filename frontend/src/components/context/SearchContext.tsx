import React, { useContext } from 'react';

export type SearchContextType = {
    searchText: string;
    setSearchText: (text: string) => void;
};

export const SearchContext = React.createContext<SearchContextType>({
    searchText: '',
    setSearchText: () => {}
});

export default SearchContext;

export const useSearchContext = (): SearchContextType => {
    const ctx = useContext(SearchContext);
    if (!ctx) {
        throw new Error('useSearchContext must be used within a SearchContext.Provider');
    }
    return ctx;
};
