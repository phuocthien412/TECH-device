import React from 'react';

export type SearchContextType = {
    searchText: string;
    setSearchText: (text: string) => void;
};

export const SearchContext = React.createContext<SearchContextType>({
    searchText: '',
    setSearchText: () => {}
});

export default SearchContext;
